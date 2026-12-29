import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { motion, AnimatePresence } from "framer-motion";
import { Lightbulb, RotateCcw, X } from "lucide-react";
import "./ThreeBirthdayStage.css";

// -----------------------------------------------------------------------------
// Procedural Texture & Emissive Map Generators (offscreen Canvas -> CanvasTexture)
// -----------------------------------------------------------------------------
function createWoodTextures() {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  cCtx.fillStyle = "#b87333";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.08) * 14 + Math.cos(y * 0.21) * 6;
    const tone = Math.floor(155 + wave);
    cCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.62)}, ${Math.floor(tone * 0.29)})`;
    cCtx.fillRect(0, y, size, 1);

    const bVal = Math.floor(128 + wave * 2.5);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 40 + Math.random() * 140;
    cCtx.fillStyle = "rgba(70, 34, 12, 0.14)";
    cCtx.fillRect(x, y, w, 1.5);
    bCtx.fillStyle = "rgba(40,40,40,0.22)";
    bCtx.fillRect(x, y, w, 1.5);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

function createBrushedMetalTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#b89652";
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const alpha = 0.05 + Math.random() * 0.1;
    const bright = Math.random() > 0.5 ? 255 : 40;
    ctx.fillStyle = `rgba(${bright},${bright},${bright},${alpha})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createEmissiveStripeMap() {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, w, h);

  // Diagonal glowing neon bands + dotted sparkles
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "#ff5ca8");
  grad.addColorStop(0.33, "#ffd166");
  grad.addColorStop(0.66, "#4ef2e8");
  grad.addColorStop(1, "#b56bff");
  ctx.fillStyle = grad;

  for (let i = 0; i < 4; i++) {
    ctx.fillRect(0, 28 + i * 56, w, 12);
  }

  for (let i = 0; i < 42; i++) {
    ctx.beginPath();
    ctx.arc(i * 12.5, 16 + (i % 4) * 56, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCakeFrostingTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, "#ffd6ec");
  grad.addColorStop(0.55, "#ff7eb8");
  grad.addColorStop(1, "#b56bff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const colors = ["#ffd166", "#4ef2e8", "#ffffff", "#ff3b8d", "#d5aaff"];
  for (let i = 0; i < 240; i++) {
    ctx.save();
    ctx.translate(Math.random() * size, Math.random() * size);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(-7, -2.2, 14, 4.4);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// -----------------------------------------------------------------------------
// Volumetric Light Cone (Custom GLSL Shader with Fresnel + Vertical Falloff)
// -----------------------------------------------------------------------------
function createVolumetricCone(radiusTop, radiusBottom, height, colorHex, opacity = 0.24) {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 64, 1, true);
  geo.translate(0, -height / 2, 0);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float verticalFade = smoothstep(0.0, 0.88, vUv.y);
        float topSoft = smoothstep(1.0, 0.86, vUv.y);
        float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.7);
        float shimmer = 0.86 + 0.14 * sin(vUv.y * 18.0 - uTime * 2.2 + vUv.x * 12.0);
        float alpha = verticalFade * topSoft * fresnel * uOpacity * shimmer;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  return new THREE.Mesh(geo, mat);
}

export default function ThreeBirthdayStage() {
  const containerRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const lightsOnRef = useRef(true);
  const [lightsOn, setLightsOn] = useState(true);
  const [activePhoto, setActivePhoto] = useState(null);

  useEffect(() => {
    lightsOnRef.current = lightsOn;
  }, [lightsOn]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") setActivePhoto(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Responsive camera framing & photo layout check for desktop vs portrait mobile
  const isPortraitViewport = (w, h) => w / Math.max(1, h) < 0.78;

  const getIdealCamera = (w, h) => {
    const aspect = w / Math.max(1, h);
    if (aspect < 0.78) {
      // Portrait phones: frame the vertical curved gallery cleanly with side margins
      const dist = Math.max(11.6, Math.min(15.2, 5.4 / Math.max(0.36, aspect)));
      return { fov: 50, pos: [0, 3.25, dist], target: [0, 3.15, -1.6] };
    }
    if (aspect < 1.05) {
      // Narrow tablets / square viewports
      return { fov: 46, pos: [0, 3.6, 14.5], target: [0, 2.0, -0.6] };
    }
    return { fov: 42, pos: [0, 3.55, 11.2], target: [0, 1.95, -0.6] };
  };

  const handleResetView = () => {
    const el = containerRef.current;
    if (cameraRef.current && controlsRef.current && el) {
      const ideal = getIdealCamera(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
      cameraRef.current.fov = ideal.fov;
      cameraRef.current.updateProjectionMatrix();
      cameraRef.current.position.set(...ideal.pos);
      controlsRef.current.target.set(...ideal.target);
      controlsRef.current.update();
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Scene + Fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#090414");
    scene.fog = new THREE.FogExp2("#090414", 0.036);

    // Procedural PBR Environment Map
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;

    // Camera + Orbit Controls (auto-framed for desktop & portrait mobile)
    const ideal = getIdealCamera(width, height);
    const camera = new THREE.PerspectiveCamera(ideal.fov, width / height, 0.1, 80);
    camera.position.set(...ideal.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...ideal.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.6;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.update();
    controlsRef.current = controls;

    // Textures
    const wood = createWoodTextures();
    const brushedMetal = createBrushedMetalTexture();
    const emissiveStripes = createEmissiveStripeMap();
    const frostingTex = createCakeFrostingTexture();
    const texLoader = new THREE.TextureLoader();

    // -------------------------------------------------------------------------
    // 1. PLANAR REFLECTION FLOOR (Three.js Reflector + tinted glossy overlay)
    // -------------------------------------------------------------------------
    const reflectorGeo = new THREE.CircleGeometry(14, 64);
    const reflectorSize = width < 640 ? 256 : 512;
    const floorReflector = new Reflector(reflectorGeo, {
      clipBias: 0.003,
      textureWidth: reflectorSize,
      textureHeight: reflectorSize,
      color: 0x5c4b7a,
    });
    floorReflector.rotation.x = -Math.PI / 2;
    floorReflector.position.y = 0;
    scene.add(floorReflector);

    // Subtle translucent PBR glass glaze over the planar mirror for realistic sheen
    const glazeGeo = new THREE.CircleGeometry(14, 64);
    const glazeMat = new THREE.MeshPhysicalMaterial({
      color: "#120a24",
      transparent: true,
      opacity: 0.34,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const glazeMesh = new THREE.Mesh(glazeGeo, glazeMat);
    glazeMesh.rotation.x = -Math.PI / 2;
    glazeMesh.position.y = 0.006;
    glazeMesh.receiveShadow = true;
    scene.add(glazeMesh);

    // Emissive floor neon rings
    const ringMatPink = new THREE.MeshStandardMaterial({
      color: "#ff5ca8",
      emissive: "#ff5ca8",
      emissiveMap: emissiveStripes,
      emissiveIntensity: 2.0,
      roughness: 0.25,
      metalness: 0.6,
    });
    const floorRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.04, 32, 128), ringMatPink);
    floorRing1.rotation.x = Math.PI / 2;
    floorRing1.position.y = 0.03;
    scene.add(floorRing1);

    const floorRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.8, 0.025, 24, 128),
      new THREE.MeshStandardMaterial({
        color: "#4ef2e8",
        emissive: "#4ef2e8",
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
    );
    floorRing2.rotation.x = Math.PI / 2;
    floorRing2.position.y = 0.025;
    scene.add(floorRing2);

    // -------------------------------------------------------------------------
    // 2. HIGH-POLY SCULPTED WOODEN STEP STOOL (PBR + Wood Grain Bump/Albedo)
    // -------------------------------------------------------------------------
    const stoolGroup = new THREE.Group();
    const stoolMat = new THREE.MeshPhysicalMaterial({
      map: wood.map,
      bumpMap: wood.bumpMap,
      bumpScale: 0.04,
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.68,
      clearcoatRoughness: 0.18,
    });

    const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.18, 64, 4), stoolMat);
    stoolSeat.position.y = 0.92;
    stoolSeat.castShadow = true;
    stoolSeat.receiveShadow = true;
    stoolGroup.add(stoolSeat);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.96, 32), stoolMat);
      leg.position.set(Math.cos(ang) * 0.62, 0.45, Math.sin(ang) * 0.62);
      leg.rotation.z = Math.cos(ang) * 0.14;
      leg.rotation.x = -Math.sin(ang) * 0.14;
      leg.castShadow = true;
      stoolGroup.add(leg);
    }

    const stoolRung = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.045, 24, 64), stoolMat);
    stoolRung.rotation.x = Math.PI / 2;
    stoolRung.position.y = 0.36;
    stoolGroup.add(stoolRung);
    stoolGroup.position.set(0, 0, 0);
    scene.add(stoolGroup);

    // -------------------------------------------------------------------------
    // 3. HIGH-POLY SCULPTED BIRTHDAY CAKE & PROPER CANDLES ON STOOL (y=1.01)
    // -------------------------------------------------------------------------
    const cakeGroup = new THREE.Group();

    // Porcelain cake stand/plate resting squarely on stool seat (y = 1.01)
    const plateProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.72, 0.0),
      new THREE.Vector2(0.84, 0.045),
      new THREE.Vector2(0.88, 0.075),
      new THREE.Vector2(0.84, 0.09),
      new THREE.Vector2(0.7, 0.05),
      new THREE.Vector2(0.0, 0.05),
    ];
    const plateMesh = new THREE.Mesh(
      new THREE.LatheGeometry(plateProfile, 64),
      new THREE.MeshPhysicalMaterial({
        color: "#f7f3ff",
        roughness: 0.14,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    plateMesh.position.y = 1.01;
    plateMesh.receiveShadow = true;
    cakeGroup.add(plateMesh);

    const frostingMat = new THREE.MeshPhysicalMaterial({
      map: frostingTex,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    });

    const creamMat = new THREE.MeshPhysicalMaterial({
      color: "#fff5fb",
      roughness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });

    // Bottom cake tier (sits flush on plate at y = 1.06)
    const tierBottom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.68, 0.48, 64, 4),
      frostingMat
    );
    tierBottom.position.y = 1.3;
    tierBottom.castShadow = true;
    tierBottom.receiveShadow = true;
    cakeGroup.add(tierBottom);

    // Cream icing cap & rounded drips on bottom tier
    const bottomCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.668, 0.668, 0.06, 64),
      creamMat
    );
    bottomCap.position.y = 1.53;
    cakeGroup.add(bottomCap);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dripLen = i % 2 === 0 ? 0.16 : 0.1;
      const drip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.036, dripLen, 8, 16),
        creamMat
      );
      drip.position.set(Math.cos(a) * 0.658, 1.51 - dripLen * 0.5, Math.sin(a) * 0.658);
      cakeGroup.add(drip);
    }

    // Emissive ribbon around bottom base
    const cakeRibbon = new THREE.Mesh(
      new THREE.TorusGeometry(0.685, 0.028, 24, 96),
      new THREE.MeshStandardMaterial({
        color: "#ffd166",
        emissive: "#ffd166",
        emissiveMap: emissiveStripes,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      })
    );
    cakeRibbon.rotation.x = Math.PI / 2;
    cakeRibbon.position.y = 1.09;
    cakeGroup.add(cakeRibbon);

    // Top cake tier (sits flush at y = 1.56)
    const tierTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.47, 0.38, 64, 4),
      new THREE.MeshPhysicalMaterial({
        color: "#ff5ca8",
        roughness: 0.22,
        clearcoat: 0.92,
        clearcoatRoughness: 0.12,
      })
    );
    tierTop.position.y = 1.75;
    tierTop.castShadow = true;
    cakeGroup.add(tierTop);

    // Cream icing cap & drips on top tier
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.456, 0.456, 0.055, 64),
      creamMat
    );
    topCap.position.y = 1.93;
    cakeGroup.add(topCap);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dripLen = i % 2 === 0 ? 0.12 : 0.075;
      const drip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.028, dripLen, 8, 16),
        creamMat
      );
      drip.position.set(Math.cos(a) * 0.448, 1.91 - dripLen * 0.5, Math.sin(a) * 0.448);
      cakeGroup.add(drip);
    }

    // Golden pearl border between tiers
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const pearl = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 16, 16),
        new THREE.MeshPhysicalMaterial({
          color: "#ffd166",
          metalness: 0.65,
          roughness: 0.2,
          clearcoat: 1.0,
        })
      );
      pearl.position.set(Math.cos(a) * 0.475, 1.565, Math.sin(a) * 0.475);
      cakeGroup.add(pearl);
    }

    // Procedural diagonal candy-stripe candle texture
    const createCandleStripeTex = (c1, c2) => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const ctx = c.getContext("2d");
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = c2;
      for (let i = -128; i < 256; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 14, 0);
        ctx.lineTo(i + 142, 128);
        ctx.lineTo(i + 128, 128);
        ctx.closePath();
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // Sculpted teardrop flame geometry
    const flameProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.032, 0.025),
      new THREE.Vector2(0.042, 0.065),
      new THREE.Vector2(0.028, 0.115),
      new THREE.Vector2(0.008, 0.155),
      new THREE.Vector2(0.0, 0.175),
    ];
    const flameGeo = new THREE.LatheGeometry(flameProfile, 24);
    const wickGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.055, 12);
    const wickMat = new THREE.MeshStandardMaterial({ color: "#1c1622", roughness: 0.9 });

    const candleThemes = [
      ["#ff5ca8", "#fff0f7"],
      ["#4ef2e8", "#e6fffe"],
      ["#ffd166", "#fff8e1"],
      ["#b56bff", "#f2e6ff"],
      ["#ff5ca8", "#fff0f7"],
    ];

    // 5 proper striped candles with wicks & teardrop glowing flames
    const flameMeshes = [];
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const cx = Math.cos(ang) * 0.23;
      const cz = Math.sin(ang) * 0.23;

      const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.031, 0.34, 24),
        new THREE.MeshPhysicalMaterial({
          map: createCandleStripeTex(candleThemes[i][0], candleThemes[i][1]),
          roughness: 0.28,
          clearcoat: 0.5,
        })
      );
      candle.position.set(cx, 2.12, cz);
      candle.castShadow = true;
      cakeGroup.add(candle);

      // Tiny wax holder collar
      const holder = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.044, 0.025, 20),
        creamMat
      );
      holder.position.set(cx, 1.96, cz);
      cakeGroup.add(holder);

      // Dark wick
      const wick = new THREE.Mesh(wickGeo, wickMat);
      wick.position.set(cx, 2.31, cz);
      cakeGroup.add(wick);

      // Outer glowing teardrop flame
      const flame = new THREE.Mesh(
        flameGeo,
        new THREE.MeshStandardMaterial({
          color: "#ffbe0b",
          emissive: "#ff8c00",
          emissiveIntensity: 3.6,
          roughness: 0.1,
          transparent: true,
          opacity: 0.94,
        })
      );
      flame.position.set(cx, 2.32, cz);

      // Bright white inner core
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 12, 12),
        new THREE.MeshBasicMaterial({ color: "#ffffff" })
      );
      core.scale.set(0.8, 1.5, 0.8);
      core.position.set(0, 0.045, 0);
      flame.add(core);

      cakeGroup.add(flame);
      flameMeshes.push(flame);
    }
    scene.add(cakeGroup);

    // -------------------------------------------------------------------------
    // 4. HIGH-POLY BRASS PENDANT LAMP (raised high above the center hero frame!)
    // -------------------------------------------------------------------------
    const lampCord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 3.6, 16),
      new THREE.MeshStandardMaterial({ color: "#2b2142", roughness: 0.6 })
    );
    lampCord.position.set(0, 6.95, 0);
    scene.add(lampCord);

    const shadeProfile = [
      new THREE.Vector2(0.08, 0.45),
      new THREE.Vector2(0.26, 0.35),
      new THREE.Vector2(0.62, 0.08),
      new THREE.Vector2(0.78, -0.05),
      new THREE.Vector2(0.72, -0.08),
      new THREE.Vector2(0.2, 0.32),
    ];
    const lampShadeGeo = new THREE.LatheGeometry(shadeProfile, 64);
    const lampShadeMat = new THREE.MeshPhysicalMaterial({
      color: "#d4a64a",
      map: brushedMetal,
      bumpMap: brushedMetal,
      bumpScale: 0.015,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.4,
      side: THREE.DoubleSide,
    });
    const lampShade = new THREE.Mesh(lampShadeGeo, lampShadeMat);
    lampShade.position.set(0, 5.2, 0);
    scene.add(lampShade);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: "#fff8d6",
      emissive: "#ffd166",
      emissiveIntensity: 4.2,
      roughness: 0.1,
    });
    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 48, 32), bulbMat);
    lampBulb.position.set(0, 5.07, 0);
    scene.add(lampBulb);

    // -------------------------------------------------------------------------
    // 5. VOLUMETRIC LIGHT CONES (Warm main beam + Pink & Cyan accent beams)
    // -------------------------------------------------------------------------
    const mainVolumetric = createVolumetricCone(0.45, 3.8, 5.5, "#ffd166", 0.2);
    mainVolumetric.position.set(0, 5.2, 0);
    scene.add(mainVolumetric);

    const pinkVolumetric = createVolumetricCone(0.25, 2.2, 4.5, "#ff5ca8", 0.14);
    pinkVolumetric.position.set(-3.4, 4.1, -1.2);
    pinkVolumetric.rotation.z = -0.35;
    scene.add(pinkVolumetric);

    const cyanVolumetric = createVolumetricCone(0.25, 2.2, 4.5, "#4ef2e8", 0.14);
    cyanVolumetric.position.set(3.4, 4.1, -1.2);
    cyanVolumetric.rotation.z = 0.35;
    scene.add(cyanVolumetric);

    // -------------------------------------------------------------------------
    // 6. FLOATING 3D PHOTO FRAMES — Responsive desktop arc & portrait mobile gallery
    // -------------------------------------------------------------------------
    const desktopPhotoLayout = [
      // Outer pair (smallest)
      { url: "./photos/barki-selfie-real.jpg", x: -4.1, y: 1.82, z: -0.95, w: 0.88, h: 1.04, color: "#ff5ca8" },
      // Mid pair (medium-small)
      { url: "./photos/barki-5-real.jpg", x: -3.08, y: 2.3, z: -1.78, w: 1.02, h: 1.2, color: "#ff99c8" },
      // Inner pair (medium-large)
      { url: "./photos/barki-forest-real.jpg", x: -1.76, y: 2.75, z: -2.45, w: 1.18, h: 1.38, color: "#4ef2e8" },
      // CENTER HERO (biggest & lifted cleanly above the cake candles!)
      { url: "./photos/barki-center-real.jpg", x: 0, y: 3.3, z: -2.95, w: 1.56, h: 1.66, color: "#ffd166" },
      // Inner pair (medium-large)
      { url: "./photos/barki-6-real.jpg", x: 1.76, y: 2.75, z: -2.45, w: 1.18, h: 1.38, color: "#ffd166" },
      // Mid pair (medium-small)
      { url: "./photos/barki-4-real.jpg", x: 3.08, y: 2.3, z: -1.78, w: 1.02, h: 1.2, color: "#b56bff" },
      // Outer pair (smallest)
      { url: "./photos/barki-office-real.jpg", x: 4.1, y: 1.82, z: -0.95, w: 0.88, h: 1.04, color: "#4ef2e8" },
    ];

    // Symmetric portrait mobile gallery so all 7 photos fit comfortably with zero clipping & big tap targets
    const mobilePhotoLayout = [
      // Lower flanking pair
      { url: "./photos/barki-selfie-real.jpg", x: -1.68, y: 1.25, z: -1.5, w: 1.04, h: 1.2, color: "#ff5ca8" },
      // Middle flanking pair
      { url: "./photos/barki-5-real.jpg", x: -1.72, y: 2.82, z: -1.95, w: 1.08, h: 1.24, color: "#ff99c8" },
      // Upper left pair
      { url: "./photos/barki-forest-real.jpg", x: -1.16, y: 5.75, z: -2.35, w: 1.14, h: 1.32, color: "#4ef2e8" },
      // Center hero (big & clear above the cake)
      { url: "./photos/barki-center-real.jpg", x: 0, y: 3.92, z: -2.6, w: 1.54, h: 1.66, color: "#ffd166" },
      // Upper right pair
      { url: "./photos/barki-6-real.jpg", x: 1.16, y: 5.75, z: -2.35, w: 1.14, h: 1.32, color: "#ffd166" },
      // Middle flanking pair
      { url: "./photos/barki-4-real.jpg", x: 1.72, y: 2.82, z: -1.95, w: 1.08, h: 1.24, color: "#b56bff" },
      // Lower flanking pair
      { url: "./photos/barki-office-real.jpg", x: 1.68, y: 1.25, z: -1.5, w: 1.04, h: 1.2, color: "#4ef2e8" },
    ];

    const applyPhotoLayout = (portrait) => {
      const layout = portrait ? mobilePhotoLayout : desktopPhotoLayout;
      const lookZ = portrait ? 12.5 : 8.2;
      frameGroups.forEach((entry, idx) => {
        const p = layout[idx];
        const base = desktopPhotoLayout[idx];
        entry.baseY = p.y;
        entry.grp.position.set(p.x, p.y, p.z);
        entry.grp.scale.set(p.w / base.w, p.h / base.h, 1);
        entry.grp.lookAt(0, p.y, lookZ);
      });

      // Lift pendant lamp slightly on portrait phones so it stays clear of the upper photos
      lampCord.position.set(0, portrait ? 8.3 : 6.95, 0);
      lampShade.position.set(0, portrait ? 6.55 : 5.2, 0);
      lampBulb.position.set(0, portrait ? 6.42 : 5.07, 0);
      mainVolumetric.position.set(0, portrait ? 6.55 : 5.2, 0);
    };

    const frameGroups = [];
    const clickablePhotoMeshes = [];
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    desktopPhotoLayout.forEach((p, idx) => {
      const grp = new THREE.Group();
      const border = p.x === 0 ? 0.16 : 0.12;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(p.w + border, p.h + border, 0.08),
        new THREE.MeshPhysicalMaterial({
          color: p.color,
          emissive: p.color,
          emissiveIntensity: p.x === 0 ? 0.65 : 0.42,
          roughness: 0.25,
          metalness: 0.55,
          clearcoat: 1.0,
        })
      );
      frame.userData = { photoUrl: p.url, accent: p.color };
      grp.add(frame);
      clickablePhotoMeshes.push(frame);

      // Generous invisible touch/click collider around each frame for easy mobile tapping
      const hitMesh = new THREE.Mesh(
        new THREE.PlaneGeometry((p.w + border) * 1.24, (p.h + border) * 1.2),
        hitMat
      );
      hitMesh.position.z = 0.07;
      hitMesh.userData = { photoUrl: p.url, accent: p.color };
      grp.add(hitMesh);
      clickablePhotoMeshes.push(hitMesh);

      // Load photo and preserve natural aspect ratio (object-fit: cover style)
      const planeW = p.w;
      const planeH = p.h;
      const targetAspect = planeW / planeH;
      const photoTex = texLoader.load(p.url, (tex) => {
        const imgAspect = tex.image.width / tex.image.height;
        if (imgAspect > targetAspect) {
          const rx = targetAspect / imgAspect;
          tex.repeat.set(rx, 1);
          tex.offset.set((1 - rx) / 2, 0);
        } else {
          const ry = imgAspect / targetAspect;
          tex.repeat.set(1, ry);
          tex.offset.set(0, (1 - ry) / 2);
        }
        tex.needsUpdate = true;
      });
      photoTex.colorSpace = THREE.SRGBColorSpace;

      const photoPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(planeW, planeH),
        new THREE.MeshBasicMaterial({
          map: photoTex,
          toneMapped: false,
        })
      );
      photoPlane.position.z = 0.046;
      photoPlane.userData = { photoUrl: p.url, accent: p.color };
      grp.add(photoPlane);
      clickablePhotoMeshes.push(photoPlane);

      const photoBack = photoPlane.clone();
      photoBack.rotation.y = Math.PI;
      photoBack.position.z = -0.046;
      photoBack.userData = { photoUrl: p.url, accent: p.color };
      grp.add(photoBack);
      clickablePhotoMeshes.push(photoBack);

      scene.add(grp);
      frameGroups.push({ grp, baseY: p.y, idx });
    });

    let lastPortrait = isPortraitViewport(width, height);
    applyPhotoLayout(lastPortrait);

    // Raycaster for click/tap-to-enlarge on any 3D photo frame
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    let activePointerId = null;
    let isDragging = false;

    const getHitPhoto = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickablePhotoMeshes, false);
      return hits.length > 0 ? hits[0].object.userData : null;
    };

    const onPointerDown = (e) => {
      if (activePointerId !== null) return; // Ignore second finger during pinch-zoom
      activePointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
      isDragging = true;
    };

    const onPointerUp = (e) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = null;
      isDragging = false;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      const elapsed = performance.now() - downTime;
      const maxMove = e.pointerType === "touch" ? 20 : 8;
      if (moved > maxMove || elapsed > 500) return; // Ignore camera orbit drags
      const hit = getHitPhoto(e);
      if (hit && hit.photoUrl) {
        setActivePhoto(hit);
      }
    };

    const onPointerMove = (e) => {
      if (isDragging || e.pointerType === "touch") return;
      const hit = getHitPhoto(e);
      renderer.domElement.style.cursor = hit ? "pointer" : "grab";
    };

    const onPointerCancel = () => {
      activePointerId = null;
      isDragging = false;
    };

    const onWindowPointerUp = (e) => {
      if (activePointerId !== null && e.pointerId === activePointerId) {
        activePointerId = null;
      }
      isDragging = false;
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("pointerup", onWindowPointerUp);

    // -------------------------------------------------------------------------
    // 7. GPU INSTANCING (160 sleek confetti crystals kept clear of photos!)
    // -------------------------------------------------------------------------
    const INSTANCE_COUNT = 160;
    const confettiGeo = new THREE.OctahedronGeometry(0.055, 0);
    const confettiMat = new THREE.MeshPhysicalMaterial({
      roughness: 0.2,
      metalness: 0.82,
      clearcoat: 0.9,
      emissive: "#220a33",
      emissiveIntensity: 0.4,
    });
    const instancedConfetti = new THREE.InstancedMesh(confettiGeo, confettiMat, INSTANCE_COUNT);
    const palette = [
      new THREE.Color("#ff5ca8"),
      new THREE.Color("#b56bff"),
      new THREE.Color("#ffd166"),
      new THREE.Color("#4ef2e8"),
      new THREE.Color("#ffffff"),
    ];
    const seeds = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < INSTANCE_COUNT; i++) {
      // Push confetti cleanly into the OUTER halo so it NEVER blocks Barki's photos or cake!
      const isUpper = i % 3 === 0;
      const radius = isUpper ? 2.2 + Math.random() * 4.5 : 4.5 + Math.random() * 2.8;
      const angle = Math.random() * Math.PI * 2;
      const y = isUpper ? 3.55 + Math.random() * 1.65 : 0.25 + Math.random() * 3.1;
      const speed = 0.14 + Math.random() * 0.26;
      const scale = 0.55 + Math.random() * 0.65;
      seeds.push({ radius, angle, y, speed, scale, phase: Math.random() * Math.PI * 2 });
      instancedConfetti.setColorAt(i, palette[i % palette.length]);
    }
    instancedConfetti.instanceColor.needsUpdate = true;
    scene.add(instancedConfetti);

    // Lights
    const ambient = new THREE.AmbientLight("#4c3270", 0.55);
    scene.add(ambient);

    const keyLight = new THREE.SpotLight("#ffdca8", 48, 18, Math.PI / 4, 0.55, 1.3);
    keyLight.position.set(0, 4.2, 0.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    scene.add(keyLight);

    const pinkSpot = new THREE.PointLight("#ff5ca8", 16, 12);
    pinkSpot.position.set(-3.2, 2.8, 1.8);
    scene.add(pinkSpot);

    const cyanSpot = new THREE.PointLight("#4ef2e8", 16, 12);
    cyanSpot.position.set(3.2, 2.8, 1.8);
    scene.add(cyanSpot);

    // Resize observer (updates FOV, camera & photo layout cleanly on mobile rotation!)
    const onResize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 500;
      const nextPortrait = isPortraitViewport(w, h);
      const nextIdeal = getIdealCamera(w, h);
      camera.fov = nextIdeal.fov;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (nextPortrait !== lastPortrait) {
        lastPortrait = nextPortrait;
        applyPhotoLayout(nextPortrait);
        camera.position.set(...nextIdeal.pos);
        controls.target.set(...nextIdeal.target);
        controls.update();
      }
    };
    window.addEventListener("resize", onResize);

    // Animation loop
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const lit = lightsOnRef.current;

      // Update light states smoothly
      keyLight.intensity += ((lit ? 48 : 3) - keyLight.intensity) * 0.08;
      bulbMat.emissiveIntensity += ((lit ? 4.2 : 0.08) - bulbMat.emissiveIntensity) * 0.08;
      mainVolumetric.material.uniforms.uOpacity.value +=
        ((lit ? 0.22 : 0.0) - mainVolumetric.material.uniforms.uOpacity.value) * 0.08;
      pinkVolumetric.material.uniforms.uOpacity.value +=
        ((lit ? 0.14 : 0.02) - pinkVolumetric.material.uniforms.uOpacity.value) * 0.08;
      cyanVolumetric.material.uniforms.uOpacity.value +=
        ((lit ? 0.14 : 0.02) - cyanVolumetric.material.uniforms.uOpacity.value) * 0.08;

      mainVolumetric.material.uniforms.uTime.value = t;
      pinkVolumetric.material.uniforms.uTime.value = t;
      cyanVolumetric.material.uniforms.uTime.value = t;

      // Gentle organic flicker on teardrop candle flames
      flameMeshes.forEach((flame, idx) => {
        const s = 1 + Math.sin(t * 11 + idx * 1.7) * 0.14;
        flame.scale.set(1, s, 1);
        flame.rotation.z = Math.sin(t * 7 + idx * 2.1) * 0.08;
      });

      // Scroll emissive neon stripe texture
      emissiveStripes.offset.x = t * 0.12;

      // Gentle float on 3D photo frames
      frameGroups.forEach(({ grp, baseY, idx }) => {
        grp.position.y = baseY + Math.sin(t * 1.2 + idx * 1.8) * 0.12;
      });

      // Update 160 GPU-instanced confetti crystals
      for (let i = 0; i < INSTANCE_COUNT; i++) {
        const s = seeds[i];
        const a = s.angle + t * s.speed * 0.35;
        dummy.position.set(
          Math.cos(a) * s.radius,
          s.y + Math.sin(t * 1.4 + s.phase) * 0.24,
          Math.sin(a) * s.radius
        );
        dummy.rotation.set(t * 0.8 + s.phase, t * 1.2 + s.phase, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        instancedConfetti.setMatrixAt(i, dummy.matrix);
      }
      instancedConfetti.instanceMatrix.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerup", onWindowPointerUp);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointercancel", onPointerCancel);
      controls.dispose();
      if (typeof floorReflector.dispose === "function") {
        floorReflector.dispose();
      } else if (floorReflector.getRenderTarget) {
        floorReflector.getRenderTarget().dispose();
      }
      scene.traverse((obj) => {
        if (obj.geometry && typeof obj.geometry.dispose === "function") {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map && typeof m.map.dispose === "function") m.map.dispose();
            if (m.bumpMap && typeof m.bumpMap.dispose === "function") m.bumpMap.dispose();
            if (m.emissiveMap && typeof m.emissiveMap.dispose === "function") m.emissiveMap.dispose();
            if (typeof m.dispose === "function") m.dispose();
          });
        }
      });
      envRT.dispose();
      if (typeof envScene.dispose === "function") envScene.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <section className="three-fullscreen" id="stage-3d-section">
      <div className="three-canvas-wrap" ref={containerRef} />

      {/* Minimal icon-only controls (no text!) */}
      <div className="three-hud-bottom">
        <button
          className={`three-icon-btn ${lightsOn ? "is-on" : ""}`}
          onClick={() => setLightsOn((prev) => !prev)}
          aria-label="Toggle lights"
        >
          <Lightbulb size={18} />
        </button>

        <button
          className="three-icon-btn"
          onClick={handleResetView}
          aria-label="Reset camera"
        >
          <RotateCcw size={18} />
        </button>
      </div>

      {/* Enlarged Photo Lightbox on click (no text!) */}
      <AnimatePresence>
        {activePhoto && (
          <motion.div
            className="three-lightbox-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActivePhoto(null)}
          >
            <motion.div
              className="three-lightbox-frame"
              style={{ "--frame-accent": activePhoto.accent || "#ff5ca8" }}
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="three-lightbox-close"
                onClick={() => setActivePhoto(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
              <img
                src={activePhoto.photoUrl}
                alt=""
                className="three-lightbox-img"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
