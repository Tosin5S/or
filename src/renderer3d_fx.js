/**
 * Next-Gen Three.js Visual FX, GLSL Shaders, GPU Instanced Grass & Post-Processing
 * for One Ring's Real-Time 3D WebGL Mode.
 *
 * All components degrade gracefully in headless / minimal mock THREE test runtimes.
 */

import { WORLD_W, WORLD_H, RIVER_Y, wrapX, wrapDX, getEarthTerrainAt } from './constants.js';

const WORLD_SCALE = 0.08;

/**
 * Procedural GLSL Atmospheric Sky Dome:
 * Zenith-to-horizon gradient, glowing sun/moon Mie halo, and twinkling night starfield.
 */
export function createAtmosphericSkyDome(THREE) {
  if (!THREE || typeof THREE.ShaderMaterial !== 'function' || typeof THREE.SphereGeometry !== 'function') {
    return null;
  }

  const uniforms = {
    uTopColor: { value: new THREE.Color(0x2866b8) },
    uHorizonColor: { value: new THREE.Color(0x9ed2f2) },
    uBottomColor: { value: new THREE.Color(0x527a66) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.36).normalize() },
    uSunColor: { value: new THREE.Color(0xfff4d6) },
    uStarIntensity: { value: 0.0 },
    uBloodFactor: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const geo = new THREE.SphereGeometry(260, 28, 18);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide !== undefined ? THREE.BackSide : 1,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uStarIntensity;
      uniform float uBloodFactor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -1.0, 1.0);
        vec3 sky = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(h, 0.52))
          : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));

        // Sun / Moon disc + Mie scattering glow
        float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
        float halo = pow(sunDot, 12.0) * 0.38 + pow(sunDot, 128.0) * 0.72;
        float disc = smoothstep(0.9965, 0.9988, sunDot);
        sky += uSunColor * (halo + disc * 1.65);

        // Blood Moon crimson atmospheric band
        if (uBloodFactor > 0.01) {
          float band = exp(-abs(h - 0.14) * 6.5) * uBloodFactor;
          sky += vec3(0.55, 0.07, 0.11) * band;
        }

        // Procedural twinkling night stars above horizon
        if (uStarIntensity > 0.01 && h > 0.04) {
          vec3 starCell = floor(dir * 165.0);
          float rnd = hash31(starCell);
          if (rnd > 0.991) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + rnd * 900.0);
            float elevFade = smoothstep(0.04, 0.24, h);
            sky += vec3(0.88, 0.94, 1.0) * twinkle * elevFade * uStarIntensity * 1.25;
          }
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms, material: mat };
}

/**
 * Custom GLSL Reflective 3D Water Shader:
 * Animated multi-octave waves, Fresnel reflections, sunlight specular glints,
 * shore bank foam, and live War Galley wake ripples.
 */
export function createReflectiveWaterMaterial(THREE) {
  if (!THREE || typeof THREE.ShaderMaterial !== 'function') {
    return null;
  }

  const uniforms = {
    uTime: { value: 0.0 },
    uDeepColor: { value: new THREE.Color(0x06426d) },
    uShallowColor: { value: new THREE.Color(0x0e8bc4) },
    uSkyColor: { value: new THREE.Color(0x9bd2f5) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.36).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1d0) },
    uRiverCenterZ: { value: 0.0 },
    uRiverHalfW: { value: 4.5 },
    uFogColor: { value: new THREE.Color(0x87b8de) },
    uFogDensity: { value: 0.0046 },
    uWake0: { value: new THREE.Vector3(9999, 0, 9999) },
    uWake1: { value: new THREE.Vector3(9999, 0, 9999) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWaveH;
      void main() {
        vec3 pos = position;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        float w1 = sin(wp.x * 0.65 + uTime * 2.1 + wp.z * 0.28) * 0.09;
        float w2 = cos(wp.z * 0.92 - uTime * 1.7 + wp.x * 0.22) * 0.07;
        float w3 = sin((wp.x - wp.z) * 1.35 + uTime * 3.1) * 0.035;
        float wave = w1 + w2 + w3;
        pos.y += wave;
        vWaveH = wave;
        vec4 finalWp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = finalWp.xyz;
        gl_Position = projectionMatrix * viewMatrix * finalWp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uRiverCenterZ;
      uniform float uRiverHalfW;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uWake0;
      uniform vec3 uWake1;
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        // Multi-octave animated wave normal perturbation
        float nx = cos(vWorldPos.x * 1.4 + uTime * 2.6 + vWorldPos.z * 0.6) * 0.16
                 + sin(vWorldPos.x * 3.1 - uTime * 3.4) * 0.07;
        float nz = sin(vWorldPos.z * 1.6 - uTime * 2.2 + vWorldPos.x * 0.5) * 0.16
                 + cos(vWorldPos.z * 2.8 + uTime * 2.9) * 0.07;
        vec3 N = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Fresnel sky reflection + depth color blend
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);
        vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(0.45 + vWaveH * 3.2, 0.0, 1.0));
        vec3 col = mix(baseWater, uSkyColor, clamp(fresnel * 0.72, 0.05, 0.78));

        // Crisp sun/moonlight specular shimmer
        vec3 H = normalize(L + V);
        float spec = pow(max(0.0, dot(N, H)), 96.0);
        col += uSunColor * spec * 1.35;

        // Animated shoreline bank foam near river edges
        float distBank = abs(abs(vWorldPos.z - uRiverCenterZ) - uRiverHalfW);
        float foamNoise = 0.5 + 0.5 * sin(vWorldPos.x * 2.3 + uTime * 3.2 + cos(vWorldPos.z * 2.1));
        float bankFoam = smoothstep(1.35, 0.05, distBank) * smoothstep(0.32, 0.78, foamNoise);

        // War Galley Kelvin wake glow rings
        float dW0 = length(vWorldPos.xz - uWake0.xz);
        float dW1 = length(vWorldPos.xz - uWake1.xz);
        float wake0 = smoothstep(5.5, 0.8, dW0) * (0.5 + 0.5 * sin(dW0 * 4.5 - uTime * 8.0));
        float wake1 = smoothstep(5.5, 0.8, dW1) * (0.5 + 0.5 * sin(dW1 * 4.5 - uTime * 8.0));
        float foam = clamp(bankFoam * 0.78 + max(wake0, wake1) * 0.65, 0.0, 0.92);
        col = mix(col, vec3(0.92, 0.97, 1.0), foam);

        // Exponential distance fog matching Three.js FogExp2
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, clamp(0.84 + foam * 0.14, 0.0, 0.96));
      }
    `,
  });

  return { material, uniforms };
}

/**
 * GPU InstancedMesh 3D Grass & Golden Crop Field:
 * Renders up to 520 swaying, unit-parting 3D grass tufts in a SINGLE draw call!
 */
export function createInstancedGrassSystem(THREE, maxInstances = 520) {
  if (
    !THREE ||
    typeof THREE.InstancedMesh !== 'function' ||
    typeof THREE.Matrix4 !== 'function' ||
    typeof THREE.Quaternion !== 'function' ||
    typeof THREE.Euler !== 'function' ||
    typeof THREE.ConeGeometry !== 'function'
  ) {
    return null;
  }

  const geo = new THREE.ConeGeometry(0.24, 1.15, 4);
  geo.translate(0, 0.55, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.02,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, maxInstances);
  mesh.count = 0;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyEuler = new THREE.Euler();
  const dummyScale = new THREE.Vector3();
  const dummyMat = new THREE.Matrix4();
  const colGreen = new THREE.Color(0x4ea83b);
  const colDeep = new THREE.Color(0x367d2a);
  const colCrop = new THREE.Color(0xdcb43e);

  function update(game, sampleGroundHeight, tSec) {
    if (!game || !game.cam) return;
    const cell = 64;
    const cxCell = Math.floor(game.cam.x / cell);
    const cyCell = Math.floor(game.cam.y / cell);
    const windBase = (game._worldOrder?.windVx ?? 12) * 0.015;
    let count = 0;

    for (let dx = -9; dx <= 9 && count < maxInstances; dx++) {
      for (let dy = -7; dy <= 7 && count < maxInstances; dy++) {
        const gx = ((cxCell + dx) * cell + WORLD_W) % WORLD_W;
        const gy = (cyCell + dy) * cell;
        if (gy < 1730 || gy > WORLD_H - 220 || Math.abs(gy - RIVER_Y) < 74) continue;
        const terr = getEarthTerrainAt(gx, gy);
        if (!terr || terr.isOcean || terr.type === 'desert') continue;

        const h1 = Math.sin(gx * 0.13 + gy * 0.29);
        const h2 = Math.cos(gx * 0.17 - gy * 0.11);
        const wx = wrapX(gx + h1 * 24);
        const wy = gy + h2 * 18;
        const groundY = sampleGroundHeight(wx, wy);
        if (groundY < -0.15 || groundY > 2.6) continue;

        let bendX = Math.sin(tSec * 2.6 + wx * 0.028 + wy * 0.015) * (0.14 + Math.abs(windBase));
        let bendZ = Math.cos(tSec * 2.1 + wy * 0.03) * 0.09;

        // Radially part grass blades away from nearby marching armies
        if (game.spatialGrid) {
          const near = game.spatialGrid.query(wx, wy, 36);
          for (let j = 0; j < near.length; j++) {
            const u = near[j];
            if (!u || u._isBuilding || u.skySoar || (u.z || 0) > 12) continue;
            const ddx = wrapDX(u.x, wx);
            const ddy = wy - u.y;
            const dist = Math.hypot(ddx, ddy);
            if (dist > 0.5 && dist < 34) {
              const push = (1 - dist / 34) * 0.72;
              bendX += (ddx / dist) * push;
              bendZ += (ddy / dist) * push;
            }
          }
        }

        const isCrop = terr.type === 'agriUrban' || (Math.abs(wy - RIVER_Y) < 380 && (wx % 96000) < 2600 && h1 > 0.2);
        const sc = (isCrop ? 1.15 : 0.85) + (Math.abs(h2) * 0.35);
        dummyPos.set(wrapDX(game.cam.x, wx) * WORLD_SCALE, groundY - 0.05, (wy - game.cam.y) * WORLD_SCALE);
        dummyEuler.set(Math.max(-0.85, Math.min(0.85, bendZ)), h1 * 3.14, Math.max(-0.85, Math.min(0.85, -bendX)));
        dummyQuat.setFromEuler(dummyEuler);
        dummyScale.set(sc, sc * (isCrop ? 1.35 : 0.95), sc);
        dummyMat.compose(dummyPos, dummyQuat, dummyScale);
        mesh.setMatrixAt(count, dummyMat);
        if (typeof mesh.setColorAt === 'function') {
          mesh.setColorAt(count, isCrop ? colCrop : (h2 > 0 ? colGreen : colDeep));
        }
        count++;
      }
    }

    mesh.count = count;
    if (mesh.instanceMatrix) mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  return { mesh, update };
}

/**
 * 3D GPU Weather Storm + Live Combat Sparks/Embers Particle Systems (`THREE.Points`).
 */
export function createWeatherAndSparksSystem(THREE) {
  if (
    !THREE ||
    typeof THREE.BufferGeometry !== 'function' ||
    typeof THREE.Points !== 'function' ||
    typeof THREE.PointsMaterial !== 'function'
  ) {
    return null;
  }

  // 1. Dynamic 3D Weather Storm (Rain / Embers / Snow / Eclipse Ring Motes)
  const W_COUNT = 540;
  const wPos = new Float32Array(W_COUNT * 3);
  const wSeeds = new Float32Array(W_COUNT * 3);
  for (let i = 0; i < W_COUNT; i++) {
    wSeeds[i * 3] = (Math.random() - 0.5) * 95;
    wSeeds[i * 3 + 1] = Math.random() * 44;
    wSeeds[i * 3 + 2] = (Math.random() - 0.5) * 95;
    wPos[i * 3] = wSeeds[i * 3];
    wPos[i * 3 + 1] = wSeeds[i * 3 + 1];
    wPos[i * 3 + 2] = wSeeds[i * 3 + 2];
  }
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  const wMat = new THREE.PointsMaterial({
    color: 0xbae6fd,
    size: 0.45,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const weatherPoints = new THREE.Points(wGeo, wMat);
  weatherPoints.visible = false;
  weatherPoints.frustumCulled = false;

  // 2. Live 3D Combat Sparks, Ice Shards, Leaves & Dust Puffs
  const S_COUNT = 320;
  const sPos = new Float32Array(S_COUNT * 3);
  const sCol = new Float32Array(S_COUNT * 3);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const sMat = new THREE.PointsMaterial({
    size: 0.52,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const sparkPoints = new THREE.Points(sGeo, sMat);
  sparkPoints.frustumCulled = false;

  const tmpCol = new THREE.Color();

  function update(game, sampleGroundHeight, tSec) {
    if (!game || !game.cam) return;

    // Step 3D Weather
    const woW = game._worldOrder?.weatherMode;
    const wm = game.weatherMode || (woW === 'rain' ? 1 : woW === 'frost' ? 3 : 0);
    weatherPoints.visible = wm > 0;
    if (wm > 0) {
      const pAttr = wGeo.attributes.position;
      const arr = pAttr.array;
      const isRain = wm === 1;
      const isEmber = wm === 2;
      const isSnow = wm === 3;
      wMat.color.setHex(isRain ? 0xbae6fd : isEmber ? 0xfb923c : isSnow ? 0xf8fafc : 0xfacc15);
      wMat.size = isRain ? 0.42 : isEmber ? 0.62 : isSnow ? 0.58 : 0.68;
      wMat.opacity = isRain ? 0.68 : 0.85;

      const fallSpd = isRain ? 42 : isEmber ? -9 : isSnow ? 7.5 : -4.5;
      const driftX = isRain ? -12 : isEmber ? 8 : isSnow ? 4 : 2;
      for (let i = 0; i < W_COUNT; i++) {
        const bx = wSeeds[i * 3];
        const by = wSeeds[i * 3 + 1];
        const bz = wSeeds[i * 3 + 2];
        const yRaw = (by - tSec * fallSpd) % 44;
        const yWrap = yRaw < 0 ? yRaw + 44 : yRaw;
        const xWrap = ((((bx + tSec * driftX + Math.sin(tSec * 1.8 + i) * (isSnow ? 2.8 : 0.4)) + 47.5) % 95) + 95) % 95 - 47.5;
        const zWrap = ((((bz + Math.cos(tSec * 1.4 + i) * (isSnow ? 2.4 : 0.3)) + 47.5) % 95) + 95) % 95 - 47.5;
        arr[i * 3] = xWrap;
        arr[i * 3 + 1] = yWrap;
        arr[i * 3 + 2] = zWrap;
      }
      pAttr.needsUpdate = true;
    }

    // Sync Live Combat Sparks, Ice Shards & Leaves
    let used = 0;
    const camX = game.cam.x;
    const camY = game.cam.y;
    const pushPt = (wx, wy, wz, colorStr) => {
      if (used >= S_COUNT) return;
      const dxW = wrapDX(camX, wx);
      const dyW = wy - camY;
      if (Math.abs(dxW) > 1050 || Math.abs(dyW) > 1050) return;
      sPos[used * 3] = dxW * WORLD_SCALE;
      sPos[used * 3 + 1] = sampleGroundHeight(wx, wy) + Math.max(0.25, wz * WORLD_SCALE);
      sPos[used * 3 + 2] = dyW * WORLD_SCALE;
      if (tmpCol.set) {
        try { tmpCol.set(colorStr || '#fde047'); } catch (_e) { tmpCol.setHex(0xfde047); }
      }
      sCol[used * 3] = tmpCol.r ?? 1;
      sCol[used * 3 + 1] = tmpCol.g ?? 0.85;
      sCol[used * 3 + 2] = tmpCol.b ?? 0.3;
      used++;
    };

    if (Array.isArray(game.clashSparks)) {
      for (const sp of game.clashSparks) pushPt(sp.x, sp.y, 16, sp.color || '#fde047');
    }
    const pe = game._physicsEngine;
    if (pe) {
      for (const ic of pe.iceShards || []) pushPt(ic.x, ic.y, ic.z || 12, '#bae6fd');
      for (const lf of pe.leafParticles || []) pushPt(lf.x, lf.y, lf.z || 18, lf.color || '#4ade80');
      for (const fp of pe.footstepPuffs || []) pushPt(fp.x, fp.y, (fp.z || 2) + 4, '#d6c3a5');
    }

    // Hide unused slots beneath terrain
    for (let i = used; i < S_COUNT; i++) {
      sPos[i * 3] = 0;
      sPos[i * 3 + 1] = -999;
      sPos[i * 3 + 2] = 0;
    }
    sGeo.attributes.position.needsUpdate = true;
    sGeo.attributes.color.needsUpdate = true;
    if (typeof sGeo.setDrawRange === 'function') sGeo.setDrawRange(0, used);
  }

  return { weatherPoints, sparkPoints, update };
}

/**
 * Lazily initialize HDR Post-Processing (EffectComposer + UnrealBloomPass + OutputPass)
 * and metallic IBL Environment Map (PMREMGenerator + RoomEnvironment).
 */
export async function initPostProcessingAndIBL(renderer, scene, camera, THREE, w, h, opts = {}) {
  const result = { composer: null, bloomPass: null, envTexture: null };

  // 1. Metallic IBL Environment Reflections (gold crowns, steel armor, blades)
  try {
    if (typeof THREE.PMREMGenerator === 'function') {
      const RoomEnvClass = opts.RoomEnvironment || (await import('three/addons/environments/RoomEnvironment.js')).RoomEnvironment;
      if (RoomEnvClass) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envRT = pmrem.fromScene(new RoomEnvClass(), 0.04);
        scene.environment = envRT.texture;
        if ('environmentIntensity' in scene) scene.environmentIntensity = 0.68;
        result.envTexture = envRT.texture;
        pmrem.dispose();
      }
    }
  } catch (_err) {
    // Graceful no-op in offline / mock runtimes
  }

  // 2. HDR Bloom Post-Processing Pipeline
  try {
    const EffectComposer = opts.EffectComposer || (await import('three/addons/postprocessing/EffectComposer.js')).EffectComposer;
    const RenderPass = opts.RenderPass || (await import('three/addons/postprocessing/RenderPass.js')).RenderPass;
    const UnrealBloomPass = opts.UnrealBloomPass || (await import('three/addons/postprocessing/UnrealBloomPass.js')).UnrealBloomPass;
    const OutputPass = opts.OutputPass || (await import('three/addons/postprocessing/OutputPass.js')).OutputPass;

    if (EffectComposer && RenderPass && UnrealBloomPass) {
      const composer = new EffectComposer(renderer);
      composer.setSize(w, h);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.45, 0.78);
      composer.addPass(bloomPass);
      if (OutputPass) composer.addPass(new OutputPass());
      result.composer = composer;
      result.bloomPass = bloomPass;
    }
  } catch (_err) {
    // Graceful fallback to direct renderer.render(scene, camera)
  }

  return result;
}
