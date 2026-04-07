import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import bgUrl from './bg.jpg'

const TEX_W = 256
const TEX_H = 256

/* ══════════════════════════════════════════
   GLSL Shaders
   ══════════════════════════════════════════ */

const QUAD_VS = /* glsl */ `
void main() {
  gl_Position = vec4(position, 1.0);
}
`

const COPY_FS = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 res;
void main() {
  gl_FragColor = texture2D(tSrc, gl_FragCoord.xy / res);
}
`

// ── Simplex noise 4D derivatives + curl noise + position simulation ──

const POSITION_FS = /* glsl */ `
uniform vec2 res;
uniform sampler2D tPos;
uniform sampler2D tDefault;
uniform float uTime;
uniform float uSpeed;
uniform float uDie;
uniform float uCurl;
uniform float uRadius;
uniform float uAttract;
uniform vec3 uMouse;

vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
float mod289(float x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
float permute(float x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float taylorInvSqrt(float r) { return 1.79284291400159 - 0.85373472095314 * r; }

vec4 grad4(float j, vec4 ip) {
  const vec4 ones = vec4(1.0, 1.0, 1.0, -1.0);
  vec4 p, s;
  p.xyz = floor(fract(vec3(j) * ip.xyz) * 7.0) * ip.z - 1.0;
  p.w = 1.5 - dot(abs(p.xyz), ones.xyz);
  s = vec4(lessThan(p, vec4(0.0)));
  p.xyz = p.xyz + (s.xyz * 2.0 - 1.0) * s.www;
  return p;
}

vec4 snoise4(vec4 v) {
  const vec4 C = vec4(0.138196601125011, 0.276393202250021, 0.414589803375032, -0.447213595499958);
  vec4 i = floor(v + dot(v, vec4(0.309016994374947451)));
  vec4 x0 = v - i + dot(i, C.xxxx);
  vec4 i0;
  vec3 isX = step(x0.yzw, x0.xxx);
  vec3 isYZ = step(x0.zww, x0.yyz);
  i0.x = isX.x + isX.y + isX.z;
  i0.yzw = 1.0 - isX;
  i0.y += isYZ.x + isYZ.y;
  i0.zw += 1.0 - isYZ.xy;
  i0.z += isYZ.z;
  i0.w += 1.0 - isYZ.z;
  vec4 i3 = clamp(i0, 0.0, 1.0);
  vec4 i2 = clamp(i0 - 1.0, 0.0, 1.0);
  vec4 i1 = clamp(i0 - 2.0, 0.0, 1.0);
  vec4 x1 = x0 - i1 + C.xxxx;
  vec4 x2 = x0 - i2 + C.yyyy;
  vec4 x3 = x0 - i3 + C.zzzz;
  vec4 x4 = x0 + C.wwww;
  i = mod289(i);
  float j0 = permute(permute(permute(permute(i.w) + i.z) + i.y) + i.x);
  vec4 j1 = permute(permute(permute(permute(
      i.w + vec4(i1.w, i2.w, i3.w, 1.0))
    + i.z + vec4(i1.z, i2.z, i3.z, 1.0))
    + i.y + vec4(i1.y, i2.y, i3.y, 1.0))
    + i.x + vec4(i1.x, i2.x, i3.x, 1.0));
  vec4 ip = vec4(1.0 / 294.0, 1.0 / 49.0, 1.0 / 7.0, 0.0);
  vec4 p0 = grad4(j0, ip);
  vec4 p1 = grad4(j1.x, ip);
  vec4 p2 = grad4(j1.y, ip);
  vec4 p3 = grad4(j1.z, ip);
  vec4 p4 = grad4(j1.w, ip);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  p4 *= taylorInvSqrt(dot(p4, p4));
  vec3 v0 = vec3(dot(p0, x0), dot(p1, x1), dot(p2, x2));
  vec2 v1 = vec2(dot(p3, x3), dot(p4, x4));
  vec3 m0 = max(0.5 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.0);
  vec2 m1 = max(0.5 - vec2(dot(x3, x3), dot(x4, x4)), 0.0);
  vec3 t0 = -6.0 * m0 * m0 * v0;
  vec2 t1 = -6.0 * m1 * m1 * v1;
  vec3 mm0 = m0 * m0 * m0;
  vec2 mm1 = m1 * m1 * m1;
  float dx = t0[0]*x0.x + t0[1]*x1.x + t0[2]*x2.x + t1[0]*x3.x + t1[1]*x4.x
    + mm0[0]*p0.x + mm0[1]*p1.x + mm0[2]*p2.x + mm1[0]*p3.x + mm1[1]*p4.x;
  float dy = t0[0]*x0.y + t0[1]*x1.y + t0[2]*x2.y + t1[0]*x3.y + t1[1]*x4.y
    + mm0[0]*p0.y + mm0[1]*p1.y + mm0[2]*p2.y + mm1[0]*p3.y + mm1[1]*p4.y;
  float dz = t0[0]*x0.z + t0[1]*x1.z + t0[2]*x2.z + t1[0]*x3.z + t1[1]*x4.z
    + mm0[0]*p0.z + mm0[1]*p1.z + mm0[2]*p2.z + mm1[0]*p3.z + mm1[1]*p4.z;
  float dw = t0[0]*x0.w + t0[1]*x1.w + t0[2]*x2.w + t1[0]*x3.w + t1[1]*x4.w
    + mm0[0]*p0.w + mm0[1]*p1.w + mm0[2]*p2.w + mm1[0]*p3.w + mm1[1]*p4.w;
  return vec4(dx, dy, dz, dw) * 49.0;
}

vec3 curl(vec3 p, float t, float per) {
  vec4 xn = vec4(0.0), yn = vec4(0.0), zn = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    float s2 = pow(2.0, float(i));
    float sc = 0.5 * s2 * pow(per, float(i));
    xn += snoise4(vec4(p * s2, t)) * sc;
    yn += snoise4(vec4((p + vec3(123.4, 129845.6, -1239.1)) * s2, t)) * sc;
    zn += snoise4(vec4((p + vec3(-9519.0, 9051.0, -123.0)) * s2, t)) * sc;
  }
  return vec3(zn[1] - yn[2], xn[2] - zn[0], yn[0] - xn[1]);
}

void main() {
  vec2 uv = gl_FragCoord.xy / res;
  vec4 d = texture2D(tPos, uv);
  vec3 p = d.xyz;
  float life = d.w - uDie;

  if (life < 0.0) {
    vec4 dp = texture2D(tDefault, uv);
    p = dp.xyz * (1.0 + sin(uTime * 15.0) * 0.2) * 0.4 * uRadius;
    p += uMouse;
    life = 0.5 + fract(dp.w * 21.4131 + uTime);
  } else {
    vec3 delta = uMouse - p;
    float dist = length(delta);

    p += delta * (0.004 + life * 0.008) * uAttract
      * (1.0 - smoothstep(50.0, 350.0, dist)) * uSpeed;

    p += curl(p * uCurl, uTime, 0.1 + (1.0 - life) * 0.15) * uSpeed * 1.6;
    p += curl(p * uCurl * 2.8, uTime * 1.4, 0.06) * uSpeed * 0.7;
    p += curl(p * uCurl * 6.5, uTime * 2.2, 0.03) * uSpeed * 0.25;
  }

  gl_FragColor = vec4(p, life);
}
`

const PARTICLE_VS = /* glsl */ `
uniform sampler2D tPos;
uniform vec3 uMouse;
varying float vLife;
varying float vCenterDist;
void main() {
  vec4 d = texture2D(tPos, position.xy);
  vec4 mv = modelViewMatrix * vec4(d.xyz, 1.0);
  vLife = d.w;
  vCenterDist = length(d.xyz - uMouse);
  gl_PointSize = 4500.0 / length(mv.xyz) * smoothstep(0.0, 0.2, d.w);
  gl_Position = projectionMatrix * mv;
}
`

const PARTICLE_FS = /* glsl */ `
uniform vec3 c1;
uniform vec3 c2;
varying float vLife;
varying float vCenterDist;
void main() {
  float r = length(gl_PointCoord - vec2(0.5));
  if (r > 0.48) discard;

  vec3 baseCol = mix(c2, c1, smoothstep(0.0, 0.7, vLife));

  vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;
  float z = sqrt(max(1.0 - dot(uv, uv), 0.0));
  vec3 normal = normalize(vec3(uv, z));

  vec3 light = normalize(vec3(-0.4, 0.6, 0.8));
  float diffuse = max(dot(normal, light), 0.0);
  float ambient = 0.005;
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 halfDir = normalize(light + viewDir);
  float specular = pow(max(dot(normal, halfDir), 0.0), 80.0) * 1.8;
  float rim = pow(1.0 - z, 2.0) * 0.65;

  float centerGlow = smoothstep(60.0, 0.0, vCenterDist) * 0.25;

  float concentration = pow(smoothstep(0.18, 0.0, r), 2.0) * 0.5;
  vec3 col = baseCol * (ambient + diffuse * 1.8 + centerGlow) + vec3(specular) + rim * baseCol + concentration * baseCol;
  float edge = smoothstep(0.48, 0.42, r);
  float a = edge * smoothstep(0.0, 0.15, vLife) * (0.35 + centerGlow * 0.08);
  gl_FragColor = vec4(col * a, a);
}
`

/* ══════════════════════════════════════════
   Color presets per weather
   ══════════════════════════════════════════ */

const PRESETS = {
  default: { bg: 0x08080c, c1: '#ffffff', c2: '#8899bb' },
  sunny:   { bg: 0x100c06, c1: '#ffeedd', c2: '#cc8844' },
  rain:    { bg: 0x080a10, c1: '#99bbff', c2: '#445588' },
  snow:    { bg: 0x0c0e14, c1: '#ddeeff', c2: '#778899' },
}

/* ══════════════════════════════════════════
   React Component
   ══════════════════════════════════════════ */

export function SpiritBg({ className, weather }) {
  const containerRef = useRef(null)
  const weatherRef = useRef(weather)
  weatherRef.current = weather

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let w = el.clientWidth
    let h = el.clientHeight
    let raf

    // ── Renderer ──
    const renderer = new THREE.WebGLRenderer({ antialias: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w, h)
    renderer.setClearColor(0x000000)
    el.appendChild(renderer.domElement)

    // ── Main scene & camera ──
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, w / h, 10, 3000)
    camera.position.set(300, 60, 300).normalize().multiplyScalar(800)
    camera.lookAt(0, 50, 0)

    // ── Background image ──
    const loader = new THREE.TextureLoader()
    loader.load(bgUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      scene.background = tex
    })

    // ── FBO render targets (ping-pong) ──
    const rtOpts = {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.FloatType,
      depthBuffer: false,
      stencilBuffer: false,
    }
    let rtA = new THREE.WebGLRenderTarget(TEX_W, TEX_H, rtOpts)
    let rtB = new THREE.WebGLRenderTarget(TEX_W, TEX_H, rtOpts)

    // ── Default position data ──
    const defaultData = new Float32Array(TEX_W * TEX_H * 4)
    for (let i = 0; i < TEX_W * TEX_H; i++) {
      const i4 = i * 4
      const r = (0.5 + Math.random() * 0.5) * 50
      const phi = (Math.random() - 0.5) * Math.PI
      const theta = Math.random() * Math.PI * 2
      defaultData[i4 + 0] = r * Math.cos(theta) * Math.cos(phi)
      defaultData[i4 + 1] = r * Math.sin(phi)
      defaultData[i4 + 2] = r * Math.sin(theta) * Math.cos(phi)
      defaultData[i4 + 3] = Math.random()
    }
    const defaultTex = new THREE.DataTexture(
      defaultData, TEX_W, TEX_H, THREE.RGBAFormat, THREE.FloatType
    )
    defaultTex.needsUpdate = true

    // ── Simulation scene (fullscreen quad) ──
    const simScene = new THREE.Scene()
    const simCamera = new THREE.Camera()

    const copyMat = new THREE.ShaderMaterial({
      uniforms: {
        tSrc: { value: null },
        res: { value: new THREE.Vector2(TEX_W, TEX_H) },
      },
      vertexShader: QUAD_VS,
      fragmentShader: COPY_FS,
      depthWrite: false,
      depthTest: false,
    })

    const posMat = new THREE.ShaderMaterial({
      uniforms: {
        res: { value: new THREE.Vector2(TEX_W, TEX_H) },
        tPos: { value: null },
        tDefault: { value: defaultTex },
        uTime: { value: 0 },
        uSpeed: { value: 1 },
        uDie: { value: 0.015 },
        uCurl: { value: 0.025 },
        uRadius: { value: 1.0 },
        uAttract: { value: 0.6 },
        uMouse: { value: new THREE.Vector3(0, 0, 0) },
      },
      vertexShader: QUAD_VS,
      fragmentShader: POSITION_FS,
      depthWrite: false,
      depthTest: false,
    })

    const simQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMat)
    simScene.add(simQuad)

    // Copy initial data → both render targets
    function copyTo(src, dst) {
      simQuad.material = copyMat
      copyMat.uniforms.tSrc.value = src
      renderer.setRenderTarget(dst)
      renderer.render(simScene, simCamera)
      renderer.setRenderTarget(null)
    }
    copyTo(defaultTex, rtA)
    copyTo(defaultTex, rtB)

    // ── Particles ──
    const uvData = new Float32Array(TEX_W * TEX_H * 3)
    for (let i = 0; i < TEX_W * TEX_H; i++) {
      uvData[i * 3 + 0] = (i % TEX_W) / TEX_W
      uvData[i * 3 + 1] = Math.floor(i / TEX_W) / TEX_H
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(uvData, 3))

    const pMat = new THREE.ShaderMaterial({
      uniforms: {
        tPos: { value: null },
        uMouse: { value: new THREE.Vector3(0, 0, 0) },
        c1: { value: new THREE.Color('#ffffff') },
        c2: { value: new THREE.Color('#8899bb') },
      },
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })

    scene.add(new THREE.Points(pGeo, pMat))

    // ── Bloom post-processing ──
    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h), 0.1, 0.3, 0.5
    )
    composer.addPass(bloomPass)

    // ── Mouse tracking ──
    const mouse = new THREE.Vector2(0, 0)
    const mouse3d = new THREE.Vector3(0, 80, 0)
    const target3d = new THREE.Vector3(0, 80, 0)
    const raycaster = new THREE.Raycaster()
    let lastMoveTime = 0
    let followT = 0

    const onMouseMove = (e) => {
      mouse.x = (e.clientX / w) * 2 - 1
      mouse.y = -(e.clientY / h) * 2 + 1
      lastMoveTime = performance.now()
    }
    window.addEventListener('mousemove', onMouseMove)

    // ── Color transition targets ──
    const currentBg = new THREE.Color(0x08080c)
    const targetBg = new THREE.Color()
    const targetC1 = new THREE.Color()
    const targetC2 = new THREE.Color()

    // ── Animation loop ──
    let prev = performance.now()

    const loop = () => {
      raf = requestAnimationFrame(loop)
      const now = performance.now()
      const dt = Math.min(now - prev, 50)
      prev = now
      const dr = dt / 16.667

      // Color transitions based on weather
      const preset = PRESETS[weatherRef.current] || PRESETS.default
      targetBg.set(preset.bg)
      targetC1.set(preset.c1)
      targetC2.set(preset.c2)
      pMat.uniforms.c1.value.lerp(targetC1, 0.04)
      pMat.uniforms.c2.value.lerp(targetC2, 0.04)

      // Mouse → 3D projection
      if (now - lastMoveTime > 3000) {
        followT += dt * 0.0008
        target3d.set(
          Math.cos(followT) * 120,
          80 + Math.cos(followT * 3) * 30,
          Math.sin(followT * 2) * 120
        )
      } else {
        raycaster.setFromCamera(mouse, camera)
        const o = raycaster.ray.origin
        const d = raycaster.ray.direction
        const cosA = Math.cos(Math.PI - d.angleTo(o))
        const dist = Math.abs(cosA) > 0.001 ? o.length() / cosA : 0
        target3d.copy(o).addScaledVector(d, dist)
      }
      mouse3d.lerp(target3d, 0.045)

      // GPGPU simulation step (ping-pong)
      const tmp = rtA; rtA = rtB; rtB = tmp
      simQuad.material = posMat
      posMat.uniforms.tPos.value = rtB.texture
      posMat.uniforms.uSpeed.value = 1 * dr
      posMat.uniforms.uDie.value = 0.015 * dr
      posMat.uniforms.uMouse.value.copy(mouse3d)
      posMat.uniforms.uTime.value += dt * 0.001
      renderer.setRenderTarget(rtA)
      renderer.render(simScene, simCamera)
      renderer.setRenderTarget(null)

      // Render particles with bloom
      pMat.uniforms.tPos.value = rtA.texture
      pMat.uniforms.uMouse.value.copy(mouse3d)
      composer.render()
    }

    loop()

    // ── Resize handler ──
    const onResize = () => {
      w = el.clientWidth
      h = el.clientHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      composer.setSize(w, h)
    }
    window.addEventListener('resize', onResize)

    // ── Cleanup ──
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('resize', onResize)
      el.removeChild(renderer.domElement)
      renderer.dispose()
      rtA.dispose()
      rtB.dispose()
      defaultTex.dispose()
      copyMat.dispose()
      posMat.dispose()
      pGeo.dispose()
      pMat.dispose()
      composer.dispose()
    }
  }, [])

  return <div ref={containerRef} className={className} />
}
