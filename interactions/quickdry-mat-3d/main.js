// 식기매트 실시간 3D 배너 시제품. three.js 실시간 렌더 + 스크롤 연출.
// 끝까지 본 뒤엔 접어서 다시 돌지 않음. 셰이더는 미리 컴파일.
// 비가 그치면 오른쪽 위 화면 밖 해에서 맑은 햇살이 확 들어옴, 빛은 바탕 위주·노출로 번쩍·그림자 부드럽게·해 중성 그늘 하늘빛 + 따뜻한 오후 햇살 + 꽃밭을 들꽃 무리처럼(덜 빽빽, 가장자리 성기게, 종류별 무리, 키 들쭉날쭉)
// 위에서 본 꽃 사진을 꽃잎 단위로 휜 입체 꽃으로(사진에서 읽은 꽃잎 수·방향대로 홈, 컵, 암술 볼록, 끝 말림)
// Lenis(부드러운 스크롤) + N8AO(접촉 그림자) + pmndrs/postprocessing(렌즈 흐림·톤·색·빛번짐 한 줄)
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, Effect, EffectAttribute, BloomEffect, BlendFunction } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import Lenis from 'lenis';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAT_W = 0.75, MAT_D = 0.5, MAT_T = 0.0018;
const WET_HOLD = 3.2, WET_FADE = 1.5, MOSS_HOLD = 2.7, MOSS_FADE = 1.1;
const DBG = location.search.includes('dbg');
const CAP = location.search.includes('cap');
if (CAP) Math.random = mulberry(1234567); // 캡처 비교용: 판끼리 같은 꽃 배치
const isPhone = Math.min(innerWidth, innerHeight) < 600;

// ---------- 렌더러·장면 ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' }); // 안티에일리어싱은 후처리 쪽 MSAA가 맡음
renderer.setPixelRatio(Math.min(devicePixelRatio, isPhone ? 1.75 : 1.5)); // PC 1.5·폰 1.75
renderer.toneMapping = THREE.NoToneMapping; // 톤은 마지막 합성 효과에서(배경색을 보정에서 빼기 위해)
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft는 radius가 무시돼 그림자가 딱딱함

const scene = new THREE.Scene();
scene.background = null; // 바탕은 마지막 합성에서 몰 바탕색 그대로 깐다
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

const camera = new THREE.PerspectiveCamera(23, 1, 0.12, 12); // 가까운·먼 경계를 좁혀 깊이 정밀도 확보
const EL = THREE.MathUtils.degToRad(50);
// ---------- 후처리(pmndrs/postprocessing) ----------
// 장면(투명 바탕) → N8AO 접촉 그림자 → 렌즈 흐림(접사 구간만) → 톤·색 정리 + 몰 바탕색 합성 + 젖은 반사광 빛번짐
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 2 }); 
composer.addPass(new RenderPass(scene, camera));
const AO = new N8AOPostPass(scene, camera, 512, 512);
AO.setQualityMode(isPhone ? 'Performance' : 'Medium');
Object.assign(AO.configuration, { aoRadius: 0.06, distanceFalloff: 0.8, intensity: 3.6, halfRes: true, gammaCorrection: false }); // 반경은 m 단위(매트 75cm 기준)
AO.configuration.color.setRGB(0.16, 0.13, 0.10); // 그늘에 살짝 흙빛(검정 그림자보다 덜 합성 티)
composer.addPass(AO);
// 렌즈 흐림: 깊이로 원판 크기를 정해 14점 황금각으로 모음. 색은 투명 바탕 기준(미리 곱한 알파)
class LensBlur extends Effect {
  constructor() {
    super('LensBlur', `
      uniform float uFocus, uAp, uMaxR;
      float cocAt(vec2 uv) { float z = -getViewZ(readDepth(uv)); return clamp(abs(z - uFocus) / z * uAp, 0.0, 1.0) * uMaxR; }
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        float c0 = cocAt(uv); vec4 acc = inputColor; float ws = 1.0;
        if (c0 > 0.6) {
          for (int i = 0; i < 10; i++) { // 10점
            float fi = float(i) + 0.5, r = sqrt(fi / 10.0), a = fi * 2.39996;
            vec2 o = vec2(cos(a), sin(a)) * r * c0 * texelSize;
            float cs = cocAt(uv + o), d = r * c0;
            float w = clamp(min(cs, c0 + 2.0) - d + 1.0, 0.0, 1.0);
            acc += texture2D(inputBuffer, uv + o) * w; ws += w;
          }
        }
        outputColor = acc / ws;
      }`, { attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      uniforms: new Map([['uFocus', new THREE.Uniform(1)], ['uAp', new THREE.Uniform(2)], ['uMaxR', new THREE.Uniform(10)]]) });
  }
}
const LENS = new LensBlur();
const lensPass = new EffectPass(camera, LENS);
composer.addPass(lensPass);
// 마감: 톤(Neutral, 노출 0.95) → 채도 과한 꽃만 살짝 눌러 사진 같은 색 → 그늘만 아주 조금 서늘하게(흰 매트는 그대로 흰색) → 몰 바탕색 위에 얹음
class Finish extends Effect {
  constructor() {
    super('Finish', `
      uniform vec3 uBg; uniform float uExposure; uniform float uHaze; uniform vec2 uAspect; uniform float uT; uniform float uShade; uniform sampler2D uGobo; uniform mat4 uSunM; uniform mat4 uInvPV; uniform float uPool;
      float hash1(float n) { return fract(sin(n) * 43758.5453); }
      float vnoise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash1(i), hash1(i + 1.0), f); }
      vec3 neutralTM(vec3 color) {
        const float StartCompression = 0.8 - 0.04; const float Desaturation = 0.15;
        color *= uExposure;
        float x = min(color.r, min(color.g, color.b)); float offset = x < 0.08 ? x - 6.25 * x * x : 0.04; color -= offset;
        float peak = max(color.r, max(color.g, color.b)); if (peak < StartCompression) return color;
        float d = 1. - StartCompression; float newPeak = 1. - d * d / (peak + d - StartCompression); color *= newPeak / peak;
        float g = 1. - 1. / (Desaturation * (peak - newPeak) + 1.); return mix(color, vec3(newPeak), g);
      }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        float a = clamp(inputColor.a, 0.0, 1.0);
        vec3 c = a > 0.001 ? inputColor.rgb / a : vec3(0.0);
        c = neutralTM(c);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
        c = mix(vec3(l), c, 1.0 - 0.09 * smoothstep(0.35, 0.8, sat));             // 형광 같은 꽃색만 눌러 줌
        c += vec3(-0.006, 0.0, 0.010) * (1.0 - smoothstep(0.02, 0.35, l));        // 그늘만 살짝 서늘하게
        // 바닥(매트가 놓인 테이블)에 떨어진 창 모양 햇빛: 화면 픽셀에서 바닥 위 점을 되짚어 창빛과 같은 무늬로 비춤
        vec4 p0 = uInvPV * vec4(uv * 2.0 - 1.0, -1.0, 1.0), p1 = uInvPV * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
        p0 /= p0.w; p1 /= p1.w;
        float tF = (-0.015 - p0.y) / (p1.y - p0.y);
        vec4 sp = uSunM * vec4(mix(p0.xyz, p1.xyz, tF), 1.0);
        vec2 suv = sp.xy / sp.w;
        float pool = (sp.w > 0.0 && suv.x > 0.0 && suv.x < 1.0 && suv.y > 0.0 && suv.y < 1.0) ? texture2D(uGobo, suv).r : 0.0;
        pool *= 1.0 - clamp(a / 0.06, 0.0, 1.0);                             // 매트 그림자 안에는 햇빛 없음
        vec3 bgL = uBg * mix(1.0 - 0.11 * uPool, 1.0 + 0.16 * uPool, pool) * mix(vec3(1.0), vec3(1.0, 0.985, 0.95), pool * uPool); // 창빛 든 곳은 밝고 살짝 따뜻, 밖은 조금 그늘
        c = mix(bgL, c, a);
        // 햇빛이 들어오는 느낌: 화면 오른쪽 위 바로 바깥의 해 + 거기서 왼쪽 아래로 퍼지는 빛줄기(비 갠 뒤 젖은 공기에 비친 빛)
        vec2 q = (uv - vec2(1.06, 1.10)) * uAspect;
        float d = length(q), ang = atan(q.y, q.x);
        float core = exp(-d * d * 3.2);                                      // 해 바로 옆의 밝은 빛
        float halo = exp(-d * 2.2);                                          // 넓게 번지는 빛
        float rays = vnoise(ang * 4.0 + uT * 0.03) * 0.6 + vnoise(ang * 9.0 - uT * 0.04) * 0.4; // 넓고 흐린 2-3갈래 빛 번짐(직선 줄무늬는 인공적)
        rays = smoothstep(0.45, 0.9, rays) * exp(-d * 1.8) * smoothstep(0.1, 0.5, d);
        float fl = clamp((uHaze - 1.0) / 0.2, 0.0, 1.0); // 번쩍일 때만 빛줄기가 조금 더
        c *= 1.0 - uShade * 0.08 * smoothstep(0.25, 1.5, d); // 해에서 먼 쪽만 아주 살짝 그늘
        float L = (core * 0.9 + halo * 0.3 + rays * (0.14 + 0.16 * fl)) * uHaze; // 매트 위는 0.3배
        L *= mix(1.0, 0.3, a); // 공기 빛은 바탕 위주, 매트·꽃은 3D 창빛이 비춤(바램 방지)
        vec3 warm = vec3(1.0, 0.95, 0.87);
        c = 1.0 - (1.0 - c) * (1.0 - clamp(L, 0.0, 1.0) * warm);          // 빛 더하기(화면 겹침): 어두워지지 않음
        outputColor = vec4(c, 1.0);
      }`, { uniforms: new Map([['uBg', new THREE.Uniform(new THREE.Vector3())], ['uExposure', new THREE.Uniform(0.95)], ['uHaze', new THREE.Uniform(1)], ['uT', new THREE.Uniform(0)], ['uShade', new THREE.Uniform(0)], ['uGobo', new THREE.Uniform(null)], ['uSunM', new THREE.Uniform(new THREE.Matrix4())], ['uInvPV', new THREE.Uniform(new THREE.Matrix4())], ['uPool', new THREE.Uniform(0)], ['uAspect', new THREE.Uniform(new THREE.Vector2(1, 1))]]) });
  }
}
const FIN = new Finish();
const BLOOM = new BloomEffect({ intensity: 0.22, luminanceThreshold: 2.2, luminanceSmoothing: 0.6, mipmapBlur: true, radius: 0.55, blendFunction: BlendFunction.ADD }); // 젖은 반사광만
const Q = new URLSearchParams(location.search); // 비교용: ?noao ?nobloom
if (Q.has('noao')) AO.enabled = false;
composer.addPass(Q.has('nobloom') ? new EffectPass(camera, FIN) : new EffectPass(camera, FIN, BLOOM));
const _bgLin = new THREE.Color();

// 창빛: 창틀 그림자 무늬(고보)를 얹은 스포트라이트. 매트가 돌면 창 그림자가 매트 위를 지나간다
const GOBO = new THREE.TextureLoader().load('assets/gobo_window.png'); // 창 모양 햇빛(창 밖은 직사광 없음, 가장자리 반그림자·창살 십자 흐리게)
GOBO.colorSpace = THREE.SRGBColorSpace;
FIN.uniforms.get('uGobo').value = GOBO; // 바닥 햇빛도 같은 창 무늬
const SUN_COL = new THREE.Color('#fff4e6'); // 약 5200K 거의 중성(비 갠 맑은 해). 그늘은 하늘빛이라 흰 매트는 그늘에서 흰색 유지
const sun = new THREE.SpotLight(SUN_COL, 3.1, 0, 0.36, 0.3, 0);
sun.position.set(1.55, 1.3, -1.45); // 해를 낮춰(약 31°) 창빛이 바닥에 길게 눕게. 화면 오른쪽 위에서 비스듬히 → 그림자는 왼쪽 아래로
sun.map = GOBO;
sun.castShadow = true;
sun.shadow.mapSize.set(isPhone ? 1024 : 1536, isPhone ? 1024 : 1536); 
sun.shadow.camera.near = 1.2; sun.shadow.camera.far = 4.5;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.0015;
sun.shadow.radius = 4; sun.shadow.blurSamples = 10;
sun.shadow.intensity = 0.62;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#e6ecff', 0.3); fill.position.set(0.8, 0.9, -0.6); scene.add(fill);
const hemi = new THREE.HemisphereLight('#e8efff', '#e6e2da', 0.42); scene.add(hemi); // 그늘만 살짝 하늘빛(맑은 날 색온도 대비)
const HEMI_PRE = new THREE.Color('#f7f5f1'); // 비 전 중성 흰빛
const HEMI_DRY = new THREE.Color('#e8efff'), HEMI_RAIN = new THREE.Color('#c9d3e2');
// 비: 화면 기준으로 떨어지는 가는 빗줄기(매트와 같이 돌지 않음)
const RAIN = (() => {
  const N = isPhone ? 520 : 1100;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const sd = new Float32Array(N * 4); for (let i = 0; i < sd.length; i++) sd[i] = Math.random();
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(sd, 4)); g.instanceCount = N;
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uAmt: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aS; uniform float uT; uniform float uAmt; varying float vA; varying float vY;
      void main() {
        float H = 1.3, sp = 2.4 + aS.w * 1.4;
        float y = mod(aS.y * H - uT * sp, H) - 0.01;
        vec3 c = vec3((aS.x - 0.5) * 1.4, y, (aS.z - 0.5) * 1.1);
        float L = 0.045 + aS.w * 0.05, W = 0.0011 + aS.z * 0.0008;
        vec4 a = viewMatrix * vec4(c, 1.0), b = viewMatrix * vec4(c + vec3(0.0, L, 0.0), 1.0);
        vec4 q = mix(a, b, position.y); q.x += position.x * W;
        gl_Position = projectionMatrix * q;
        vA = uAmt * (0.22 + 0.33 * aS.w) * smoothstep(-0.01, 0.05, y); vY = position.y;
      }`,
    fragmentShader: 'varying float vA; varying float vY; void main() { gl_FragColor = vec4(0.93, 0.96, 1.0, vA * vY); }',
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh);
  return { m, mesh };
})();
let rainSpots = 0;

const U = { focus: { value: 1 }, aperture: { value: 4 }, time: { value: 0 }, tt: { value: 0 }, p: { value: 0 }, bloom: { value: 0 }, scrollWet: { value: 0 }, scrollMoss: { value: 0 }, touchW: { value: 1 }, touchM: { value: 1 } };
// 얕은 심도: 초점 거리에서 멀수록 텍스처를 더 흐린 단계(밉맵)로 읽음. 화면을 다시 그리지 않아 폰 부담이 거의 없음
const DOF_MAP = `
#ifdef USE_MAP
  float dofB = clamp(abs(vViewPosition.z - uFocus) / max(uFocus, 0.05) * uAperture - 0.10, 0.0, 5.0);
  vec4 sampledDiffuseColor = texture2D( map, vMapUv, dofB );
  diffuseColor *= sampledDiffuseColor;
#endif`;
function addDOF(s) {
  if (!s.fragmentShader.includes('vViewPosition')) return; // 그림자용 재질은 제외
  s.uniforms.uFocus = U.focus; s.uniforms.uAperture = U.aperture;
  s.fragmentShader = 'uniform float uFocus; uniform float uAperture;\n' + s.fragmentShader.replace('#include <map_fragment>', DOF_MAP);
}
const matG = new THREE.Group();
scene.add(matG);

// 흐린 접지 그림자(매트와 같이 돎)
{
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  gr.addColorStop(0, 'rgba(70,52,34,0.6)'); gr.addColorStop(0.6, 'rgba(70,52,34,0.22)'); gr.addColorStop(1, 'rgba(70,52,34,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(MAT_W * 1.3, MAT_D * 1.45),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.45 }));
  blob.rotation.x = -Math.PI / 2; blob.position.set(-0.03, -0.016, 0.03); // 그림자 쪽(왼쪽 아래)으로
  blob.scale.set(0.85, 1.05, 1); blob.material.opacity = 0.22;
  scene.add(blob); // 빛이 고정이니 매트 밑 그늘도 고정(매트와 같이 돌지 않음)
  // 바닥: 보이지 않고 매트가 드리우는 그림자만 받음 → 매트가 돌면 그림자 모양만 바뀌고 빛 방향은 그대로
  const floorSh = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.09 }));
  floorSh.rotation.x = -Math.PI / 2; floorSh.position.y = -0.015; floorSh.material.opacity = 0.06; // 바닥을 매트 가까이: 그림자가 어긋난 사각형으로 안 찍히게 floorSh.receiveShadow = true;
  scene.add(floorSh);
}

// ---------- 잡음 텍스처(웅덩이 가장자리·이끼 결) ----------
function makeNoise(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const lattice = (seed, n) => { const a = new Float32Array(n * n); let s = seed; for (let i = 0; i < a.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; a[i] = s / 4294967296; } return a; };
  const oct = [[4, 0.5], [8, 0.25], [16, 0.13], [32, 0.07], [64, 0.05]];
  const L = [1, 2, 3, 4].map((k) => oct.map(([n], j) => lattice(k * 97 + j * 13, n)));
  const sm = (t) => t * t * (3 - 2 * t);
  const val = (lat, n, x, y) => {
    const fx = x * n, fy = y * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
    const g = (i, j) => lat[((j % n + n) % n) * n + ((i % n + n) % n)];
    return (g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx) * (1 - ty) + (g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx) * ty;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    for (let ch = 0; ch < 4; ch++) {
      let s = 0, w = 0;
      oct.forEach(([n, a], j) => { if (ch === 2 && j < 2) return; s += val(L[ch][j], n, u, v) * a; w += a; });
      data[(y * size + x) * 4 + ch] = Math.round((s / w) * 255);
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const noiseTex = makeNoise();

// ---------- 젖음(R)·이끼(G) 지도 ----------
const WC = 512, HC = Math.round(512 * MAT_D / MAT_W);
function makeWetCanvas() {
  const c = document.createElement('canvas'); c.width = WC; c.height = HC;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, WC, HC);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  return { c, ctx, t };
}
const touchWet = makeWetCanvas(), scrollWet = makeWetCanvas();
function drawBlobs(ctx, blobs, a, ch, rs = 1) {
  const col = ch === 0 ? '255,0,0' : '0,255,0';
  for (const [u, v, r] of blobs) {
    const x = u * WC, y = (1 - v) * HC, rr = r * WC * rs;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.5, `rgba(${col},${a * 0.85})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
}
function puddleBlobs(u, v, r, rnd) {
  const b = [], n = 6 + Math.floor(rnd() * 6);
  let cu = u, cv = v;
  for (let i = 0; i < n; i++) { // 흐르듯 이어 붙여 길쭉하고 불규칙하게
    b.push([cu, cv, r * (0.3 + rnd() * 0.5)]);
    const a = rnd() * Math.PI * 2, d = r * (0.25 + rnd() * 0.45);
    cu = u + (cu - u) * 0.6 + Math.cos(a) * d; cv = v + (cv - v) * 0.6 + Math.sin(a) * d * (MAT_W / MAT_D);
  }
  return b;
}
function wetAt(blobs, u, v) {
  let s = 0;
  for (const [bu, bv, r] of blobs) {
    const dx = u - bu, dy = (v - bv) * (MAT_D / MAT_W);
    s += Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / r) * 1.6;
  }
  return s;
}

// ---------- 매트 ----------
const tex = new THREE.TextureLoader().load('assets/mat_tex.jpg');
tex.colorSpace = THREE.SRGBColorSpace;
tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
const matMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.88, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.6 });
matMat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { uWet: { value: touchWet.t }, uWet2: { value: scrollWet.t }, uNoise: { value: noiseTex }, uScrollWet: U.scrollWet, uScrollMoss: U.scrollMoss, uTouchW: U.touchW, uTouchM: U.touchM });
  s.fragmentShader = 'uniform sampler2D uWet; uniform sampler2D uWet2; uniform sampler2D uNoise; uniform float uScrollWet; uniform float uScrollMoss; uniform float uTouchW; uniform float uTouchM;\nfloat gWet; float gMoss;\n' + s.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      vec4 nz = texture2D(uNoise, vMapUv * vec2(2.4, 1.6));
      vec4 nz2 = texture2D(uNoise, vMapUv * vec2(11.0, 7.3));
      vec2 tw = texture2D(uWet, vMapUv).rg * vec2(uTouchW, uTouchM);
      vec2 sw = texture2D(uWet2, vMapUv).rg * vec2(uScrollWet, uScrollMoss);
      float wetR = max(tw.r, sw.x), mossR = max(tw.g, sw.y);
      gWet = smoothstep(0.30, 0.46, wetR + (nz.r - 0.5) * 0.55 + (nz2.b - 0.5) * 0.14);
      float nz3 = texture2D(uNoise, vMapUv * vec2(43.0, 29.0)).b;
      gMoss = smoothstep(0.36, 0.68, mossR + (nz.g - 0.5) * 0.6 + (nz2.r - 0.5) * 0.3 + (nz3 - 0.5) * 0.45);
      float edge = gWet * (1.0 - gWet) * 4.0;
      diffuseColor.rgb *= mix(1.0, 0.86, gWet) * (1.0 - 0.16 * edge);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.97, 0.985, 1.0), gWet);
      diffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(1.15)), gWet); // 젖으면 살짝 짙고 채도 오름
      vec3 mossCol = mix(vec3(0.05, 0.11, 0.022), vec3(0.15, 0.25, 0.05), nz2.g) * (0.8 + 0.4 * nz3);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.60, 0.70, 0.52), gMoss); // 잎 밑 그늘(초록 기운만)`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.42, gWet);
      roughnessFactor = mix(roughnessFactor, 0.95, gMoss);`)
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        material.clearcoat = gWet * (1.0 - gMoss) * 0.7;
        material.clearcoatRoughness = 0.05;
      #endif`);
  addDOF(s);
};
const top = new THREE.Mesh(new THREE.PlaneGeometry(MAT_W, MAT_D).rotateX(-Math.PI / 2).translate(0, MAT_T, 0), matMat);
top.receiveShadow = true; top.castShadow = false; // 무늬 면은 그림자만 받음(자기 그림자 줄무늬 방지), 그림자는 몸통이 드리움
// 몸통은 옆면·밑면만(윗면 없음): 윗면이 매트 무늬 면과 겹치면 폰에서 줄무늬·베이지 띠가 생김
const bodyMat = new THREE.MeshStandardMaterial({ color: '#E2D6C2', roughness: 0.9 });
const noTop = new THREE.MeshBasicMaterial({ visible: false });
const body = new THREE.Mesh(new THREE.BoxGeometry(MAT_W, MAT_T, MAT_D).translate(0, MAT_T * 0.5 - 0.0002, 0),
  [bodyMat, bodyMat, noTop, bodyMat, bodyMat, bodyMat]);
body.castShadow = true;
matG.add(top, body);

// ---------- 꽃잎 아틀라스 (3줄: 가는 꽃잎 / 둥근 꽃잎 / 하트 꽃잎, 오른쪽 아래 흰 칸) ----------
const ATLAS = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384;
  const g = c.getContext('2d');
  const cell = (row, wid, notch, heart) => {
    const y0 = row * 128 + 64, L = 496;
    g.save(); g.translate(8, y0);
    const path = new Path2D();
    path.moveTo(0, 0);
    path.bezierCurveTo(L * 0.15, -wid * 0.9, L * 0.75, -wid * 1.05, L * 0.97, -wid * (heart ? 0.55 : 0.32));
    if (heart) { path.quadraticCurveTo(L * 0.99, -wid * 0.1, L * 0.9, 0); path.quadraticCurveTo(L * 0.99, wid * 0.1, L * 0.97, wid * 0.55); }
    else if (notch) { path.lineTo(L * 0.985, -wid * 0.16); path.lineTo(L * 0.95, -wid * 0.05); path.lineTo(L * 0.99, wid * 0.06); path.lineTo(L * 0.95, wid * 0.16); path.lineTo(L * 0.97, wid * 0.32); }
    else path.quadraticCurveTo(L * 1.01, 0, L * 0.97, wid * 0.32);
    path.bezierCurveTo(L * 0.75, wid * 1.05, L * 0.15, wid * 0.9, 0, 0);
    const gr = g.createLinearGradient(0, 0, L, 0);
    gr.addColorStop(0, 'rgb(205,200,190)'); gr.addColorStop(0.25, 'rgb(246,244,240)'); gr.addColorStop(1, 'rgb(255,255,255)');
    g.fillStyle = gr; g.fill(path);
    g.clip(path);
    g.strokeStyle = 'rgba(150,140,130,0.22)'; g.lineWidth = 2;
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(10, 0); g.quadraticCurveTo(L * 0.5, k * wid * 0.22, L, k * wid * 0.36); g.stroke(); }
    const ed = g.createRadialGradient(L * 0.5, 0, wid * 0.4, L * 0.5, 0, L * 0.6);
    ed.addColorStop(0, 'rgba(0,0,0,0)'); ed.addColorStop(1, 'rgba(120,110,100,0.18)');
    g.fillStyle = ed; g.fillRect(0, -64, L, 128);
    g.restore();
  };
  cell(0, 34, true, false); cell(1, 58, false, false); cell(2, 54, false, true);
  g.fillStyle = '#fff'; g.fillRect(488, 360, 24, 24);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
})();
const SOLID_UV = [0.976, 0.03];

// ---------- 꽃·풀 모양 ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function finish(g, part, colorFn, keepIndex = false) {
  g = g.index && !keepIndex ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  const pos = g.attributes.position;
  for (let i = 0; i < n; i++) { const c = colorFn ? colorFn(pos.getX(i), pos.getY(i), pos.getZ(i)) : 1; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c; }
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (part !== 0 || !g.attributes.uv) {
    const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = SOLID_UV[0]; uv[i * 2 + 1] = SOLID_UV[1]; }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  }
  if (g.attributes.normal === undefined) g.computeVertexNormals();
  return g;
}
const HEAD_Y = 2.2;
const ROW_SPAN = [0.62, 0.98, 0.94];
function petal(len, wid, row, cup, lift) {
  const g = new THREE.PlaneGeometry(len, wid, 4, 1).translate(len / 2, 0, 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, ((2 - row) + 0.5 + (uv.getY(i) - 0.5) * ROW_SPAN[row]) / 3);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, lift * x + cup * x * x / len + 0.6 * z * z); }
  g.computeVertexNormals();
  return g;
}
function flowerGeo(kind) {
  const parts = [];
  const shade = (x, y, z) => 0.82 + 0.18 * Math.min(1, Math.hypot(x, z) / 1.0);
  if (kind === 'daisy') {
    for (let i = 0; i < 14; i++) parts.push(finish(petal(1.0, 0.24, 0, 0.12, 0.05 + (i % 2) * 0.05).rotateY(i * Math.PI * 2 / 14 + (i % 3) * 0.04).translate(0, HEAD_Y, 0), 0, (x, y, z) => shade(x, y - HEAD_Y, z)));
    parts.push(finish(new THREE.SphereGeometry(0.27, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, HEAD_Y + 0.02, 0), 1));
  } else if (kind === 'five') {
    for (let i = 0; i < 5; i++) parts.push(finish(petal(0.72, 0.5, i % 2 ? 1 : 2, 0.22, 0.18).rotateY(i * Math.PI * 2 / 5).translate(0, HEAD_Y, 0), 0, (x, y, z) => shade(x * 1.3, y - HEAD_Y, z * 1.3)));
    parts.push(finish(new THREE.SphereGeometry(0.14, 8, 4).scale(1, 0.6, 1).translate(0, HEAD_Y + 0.06, 0), 1));
  } else { // 안개꽃처럼 작은 송이
    const r = mulberry(7);
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, d = 0.15 + r() * 0.45, y = HEAD_Y - 0.5 + r() * 0.7;
      parts.push(finish(new THREE.IcosahedronGeometry(0.17 + r() * 0.08, 0).translate(Math.cos(a) * d, y, Math.sin(a) * d), 0));
      parts.push(finish(new THREE.CylinderGeometry(0.018, 0.025, y, 3, 1).translate(0, y / 2, 0).rotateZ((Math.cos(a) * d) / y * -0.9).rotateX((Math.sin(a) * d) / y * 0.9), 2));
    }
    return mergeGeometries(parts);
  }
  parts.push(finish(new THREE.CylinderGeometry(0.03, 0.045, HEAD_Y, 4, 2).translate(0, HEAD_Y / 2, 0), 2));
  parts.push(finish(petal(0.8, 0.28, 1, 0.3, 0.5).rotateY(Math.PI * 0.3).translate(0, 0.5, 0), 3)); // 잎 한 장
  return mergeGeometries(parts);
}
function bladeGeo() {
  const pos = [], col = [], seg = 5;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, w = 0.05 * Math.pow(1 - t, 0.8) + 0.002, z = 0.22 * t * t, y = t, tw = t * 0.5;
    pos.push(-w * Math.cos(tw), y, z - w * Math.sin(tw), w * Math.cos(tw), y, z + w * Math.sin(tw));
    const c = 0.35 + 0.65 * Math.pow(t, 0.7); col.push(c, c, c, c, c, c);
  }
  const idx = [];
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const PHOTO_H = 0.75;
function photoGeo() { // 꽃 사진을 붙일 둥근 그물. 모양(컵·꽃잎 홈)은 셰이더에서 꽃 종류별로 휨
  const RINGS = [0, 0.06, 0.13, 0.21, 0.3, 0.4, 0.5, 0.58], SEG = 28; 
  const pos = [0, PHOTO_H, 0], uv = [0.5, 0.5], idx = [];
  for (let ri = 1; ri < RINGS.length; ri++) for (let si = 0; si < SEG; si++) {
    const a = si / SEG * Math.PI * 2, r = RINGS[ri], x = Math.cos(a) * r, z = -Math.sin(a) * r;
    pos.push(x, PHOTO_H, z); uv.push(x + 0.5, 0.5 - z);
  }
  const at = (ri, si) => (ri === 0 ? 0 : 1 + (ri - 1) * SEG + (si % SEG));
  for (let si = 0; si < SEG; si++) idx.push(0, at(1, si), at(1, si + 1));
  for (let ri = 1; ri < RINGS.length - 1; ri++) for (let si = 0; si < SEG; si++) {
    const a = at(ri, si), b = at(ri, si + 1), c = at(ri + 1, si), d = at(ri + 1, si + 1);
    idx.push(a, c, b, b, c, d);
  }
  const card = new THREE.BufferGeometry();
  card.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  card.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  card.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  card.setIndex(idx);
  return mergeGeometries([
    finish(card, 0, null, true),
    finish(new THREE.CylinderGeometry(0.013, 0.022, PHOTO_H, 4, 3).translate(0, PHOTO_H / 2, 0), 2, (x, y) => 0.5 + 0.5 * (y / PHOTO_H), true),
  ]);
}
// 꽃 종류별 입체 모양(칸 번호 순): 꽃잎 수 N, 꽃잎 방향(사진에서 읽음), 컵 깊이(음수면 볼록), 암술 볼록
// N=0은 꽃잎이 겹쳐 방향을 못 읽었거나 너무 가는 꽃(잔물결만)
const PETAL = [
  [0, 0, 0.45, 0.05],    // 데이지
  [0, 0, -0.25, 0.12],   // 캐모마일(꽃잎이 뒤로 젖고 가운데가 솟음)
  [5, -1.52, 0.2, 0.0],  // 물망초 송이
  [5, -1.75, 0.9, 0.02], // 미나리아재비(깊은 컵)
  [8, 0.01, 0.35, 0.03], // 코스모스
  [0, 0, 0.3, 0.06],     // 수레국화
  [0, 0, 0.35, 0.02],    // 개양귀비(얕은 컵, 0.6 이상은 옆에서 고추처럼 보임)
  [0, 0, -0.9, 0.0],     // 붉은토끼풀(공 모양)
  [0, 0, -0.4, 0.0],     // 톱풀(볼록한 우산꽃)
  [5, 1.59, 0.25, 0.0],  // 제비꽃
  [0, 0, 0.35, 0.05],    // 잉글리시데이지
  [0, 0, 0.5, 0.04],     // 금잔화
  [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0],
].map((a) => new THREE.Vector4(...a));
const PETAL_GLSL = `
uniform vec4 uPetal[16];
float petH(vec2 p) { // p = 사진 좌표(가운데 0, 한 변 1)
  vec4 P = uPetal[int(aCell + 0.5)];
  float r = length(p), th = atan(p.y, p.x);
  float h = P.z * r * r + P.w * (1.0 - smoothstep(0.0, 0.17, r)) + 0.9 * pow(max(r - 0.3, 0.0), 2.0); // 컵 + 암술 + 끝 말림
  if (P.x > 0.5) h += 0.10 * r * smoothstep(0.08, 0.25, r) * (0.5 - 0.5 * cos(P.x * th + P.y));      // 꽃잎마다 가운데 골(가장자리가 살짝 섬)
  h += 0.025 * r * sin(3.0 * th + aSeed.w * 6.283);                                                   // 송이마다 다른 잔물결
  return h * (0.75 + 0.5 * aSeed.z);
}
`;
function tuftGeo() { // 옆에서 찍은 풀 한 줌 사진 카드 두 장을 엇갈려 세움
  const parts = [];
  for (const ry of [0, Math.PI * 2 / 3, Math.PI * 4 / 3]) { // 바깥으로 비스듬히 펼친 세 장(위에서 봐도 X자가 안 보이게)
    const g = new THREE.PlaneGeometry(1, 1, 2, 3).translate(0, 0.5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, 0.12 * y * y); }
    g.computeVertexNormals(); g.rotateX(0.55).translate(0, 0, 0.08).rotateY(ry);
    parts.push(finish(g, 0, (x, y) => 0.55 + 0.45 * Math.min(1, y * 1.6)));
  }
  return mergeGeometries(parts);
}
function groundGeo() { // 위에서 찍은 바닥 잎 사진 카드(살짝 볼록)
  const g = new THREE.PlaneGeometry(1, 1, 3, 3).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.04 + 0.05 * (1 - (x * x + z * z) * 2)); }
  g.computeVertexNormals();
  return finish(g, 0);
}
function cardGeo() { // 비스듬·옆모습 꽃 사진 카드: 아래 끝(줄기)이 원점
  const g = new THREE.PlaneGeometry(1, 1, 2, 3).translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.12 * x * x + 0.05 * y * y); }
  g.computeVertexNormals();
  return finish(g, 0, (x, y) => 0.7 + 0.3 * Math.min(1, y * 2));
}
const FLOWER2_TEX = new THREE.TextureLoader().load('assets/flower2_atlas.webp');
FLOWER2_TEX.colorSpace = THREE.SRGBColorSpace; FLOWER2_TEX.anisotropy = 8;
const LEAF_TEX = new THREE.TextureLoader().load('assets/leaf_atlas.webp');
LEAF_TEX.colorSpace = THREE.SRGBColorSpace; LEAF_TEX.anisotropy = 8;
const loadN = (f) => { const t = new THREE.TextureLoader().load(f); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; };
const FLOWER_N = loadN('assets/flower_normal.webp'), FLOWER2_N = loadN('assets/flower2_normal.webp'), LEAF_N = loadN('assets/leaf_normal.webp');
const FLOWER_TEX = new THREE.TextureLoader().load('assets/flower_atlas.webp');
FLOWER_TEX.colorSpace = THREE.SRGBColorSpace; FLOWER_TEX.anisotropy = 8;
const GEO = { daisy: flowerGeo('daisy'), five: flowerGeo('five'), baby: flowerGeo('baby'), photo: photoGeo(), photo2: cardGeo(), tuft: tuftGeo(), ground: groundGeo(), blade: bladeGeo() };
const GROUND_CELLS = [[2, 24], [3, 16], [4, 16], [5, 20], [6, 9], [7, 15]]; // 클로버·데이지 밑동잎·톱풀잎·별꽃·잔디·이끼풀
// 아틀라스 칸: 0 daisy 1 chamomile 2 forgetmenot 3 buttercup 4 cosmos 5 cornflower 6 poppy 7 clover 8 yarrow 9 viola 10 bellis 11 calendula
const CELLS = [[0, 18, 1.0], [1, 16, 0.8], [2, 12, 0.9], [3, 10, 0.85], [4, 5, 1.2], [5, 8, 1.0], [6, 5, 1.1], [7, 5, 0.9], [8, 8, 1.15], [9, 5, 0.8], [10, 6, 0.75], [11, 3, 1.0]]; // 흰 꽃(데이지·캐모마일·톱풀) 비중 높게

// ---------- 셰이더 패치 (자라기·피기·시들기·떠오르기·바람) ----------
const HEAD = /* glsl */`
attribute float aBirth; attribute vec4 aSeed; attribute float aDelay;
uniform float uTime; uniform float uP; uniform float uTT; uniform float uBloom;
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rotZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
float gG; float gFl; float gOpen; float gWither; float gDry; vec3 gLift; mat3 gR;
varying float vDry; varying float vBrown; varying vec2 vDrySeed;
void calcLife(){
  gR = mat3(1.0); gLift = vec3(0.0); gFl = 0.0; gOpen = 1.0; gWither = 0.0; gDry = 0.0;
  float life;
#ifdef MODE_SCROLL
  float b0 = aDelay * 0.55;
  life = smoothstep(b0, b0 + 0.35, uBloom);
  gOpen = smoothstep(b0 + 0.12, b0 + 0.45, uBloom);
  life += sin(life * 3.14159) * 0.10;
#else
  float age = uTT - aBirth;
  float hold = 2.3 + aSeed.w * 0.7;
  life = smoothstep(0.0, 0.45, age);
  gOpen = smoothstep(0.2, 0.8, age);
  life += sin(life * 3.14159) * 0.12;
  gWither = smoothstep(hold, hold + 0.9, age);           // 마르며 색이 바램
  gDry = smoothstep(hold + 0.25, hold + 1.45, age);       // 가장자리부터 부서지듯 사라짐
  life *= 1.0 - 0.15 * gDry;
  if (age < 0.0) life = 0.0;
  gLift = vec3(0.0, -gWither * 0.003, 0.0);
#endif
#ifdef CAN_FLOAT
  if (aSeed.w < 0.45) { // 꽃의 45%만 떠올라 창빛 쪽으로 천천히 흘러감
    float st = 0.28 + aSeed.x * 0.32;
    float fl = smoothstep(st, st + 0.42, uP);
    gFl = smoothstep(0.0, 0.2, fl);
    float h = fl * (0.04 + aSeed.z * 0.16);
    vec3 drift = vec3(0.14, 0.0, -0.09) * fl * fl * (0.5 + aSeed.y); // 햇빛 쪽(오른쪽 위)으로
    float an = fl * (1.2 + aSeed.y * 1.5) + aSeed.x * 6.2832;
    float rr = fl * (0.006 + aSeed.y * 0.02);
    gLift += vec3(cos(an) * rr, h, sin(an) * rr) + drift;
    float flut = sin(uTime * (1.6 + aSeed.y * 1.4) + aSeed.z * 6.28) * 0.45 * gFl;
    gR = rotX(fl * (aSeed.z - 0.5) * 2.0 + flut) * rotZ(fl * (aSeed.w - 0.5) * 2.0 - flut * 0.6);
    life *= 1.0 - 0.25 * smoothstep(0.8, 1.0, fl);
    gDry = max(gDry, max(smoothstep(0.62, 1.0, fl), smoothstep(0.90, 0.975, uP)));
  } else {             // 나머지는 제자리에서 바래며 부서져 사라짐
    float dry = smoothstep(0.42 + aSeed.x * 0.22, 0.74 + aSeed.y * 0.1, uP);
    gWither = max(gWither, smoothstep(0.0, 0.7, dry));
    gDry = max(gDry, smoothstep(0.25, 1.0, dry));
    life *= 1.0 - 0.15 * dry;
  }
#else
  float dry = smoothstep(0.58 + aSeed.x * 0.14, 0.82 + aSeed.y * 0.06, uP);
  gWither = max(gWither, smoothstep(0.0, 0.7, dry));
  gDry = max(gDry, smoothstep(0.25, 1.0, dry));
  life *= 1.0 - 0.15 * dry;
  gLift.y -= dry * 0.003;
#endif
  if (gDry > 0.995) life = 0.0;
  gG = life;
  vDry = gDry; vBrown = gWither; vDrySeed = aSeed.xy;
}
`;
const PROJECT = /* glsl */`
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition.xyz += gLift;
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`;
const WORLDPOS = /* glsl */`
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
  vec4 worldPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    worldPosition = instanceMatrix * worldPosition;
  #endif
  worldPosition.xyz += gLift;
  worldPosition = modelMatrix * worldPosition;
#endif
`;
function patch(mat, defines, kind) {
  const flower = kind === 'flower';
  mat.defines = Object.assign({}, mat.defines, defines);
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uP = U.p; s.uniforms.uTT = U.tt; s.uniforms.uBloom = U.bloom;
    if (defines.PHOTO3D) s.uniforms.uPetal = { value: PETAL };
    let v = (flower ? 'attribute float aPart;\nattribute float aCell;\n' : '') + HEAD + (defines.PHOTO3D ? PETAL_GLSL : '') + s.vertexShader;
    let body = '';
    if (flower) body += `
      vec3 hc = vec3(0.0, HEAD_H, 0.0);
      #ifdef PHOTO3D
      if (aPart < 0.5) transformed.y += petH(vec2(transformed.x, -transformed.z));
      #endif
      #ifndef NO_OPEN
      if (aPart < 0.5) { // 꽃잎: 봉오리에서 벌어지고, 시들면 처짐
        vec3 rel = transformed - hc;
        float rxz = length(rel.xz);
        rel.y += rxz * (1.0 - gOpen) * 1.7;
        rel.xz *= mix(0.32, 1.0, gOpen);
        rel.y -= rxz * rxz * gWither * 0.9;
        rel.xz *= 1.0 - gWither * 0.35;
        transformed = hc + rel;
      }
      #endif
      if (aPart > 1.5) { transformed *= (1.0 - gFl); }
      if (aPart < 1.5) transformed -= hc * gFl; // 떠오를 때는 송이만
    `;
    body += `
      float hy = clamp(transformed.y / ${flower ? '(HEAD_H + 0.2)' : '1.0'}, 0.0, 1.0);
      float wv = sin(uTime * 1.7 + aSeed.x * 6.28 + instanceMatrix[3].x * 9.0) * 0.6 + sin(uTime * 3.1 + aSeed.y * 6.28) * 0.25;
      transformed.x += wv * hy * hy * ${flower ? '0.10' : '0.07'} * (1.0 - gFl);
    `;
    v = v.replace('void main() {', 'void main() {\n  calcLife();')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (defines.PHOTO3D ? `  if (aPart < 0.5) { vec2 pp = vec2(position.x, -position.z); float e = 0.012;
    float hx = (petH(pp + vec2(e, 0.0)) - petH(pp - vec2(e, 0.0))) / (2.0 * e), hy = (petH(pp + vec2(0.0, e)) - petH(pp - vec2(0.0, e))) / (2.0 * e);
    objectNormal = normalize(vec3(-hx, 1.0, hy)); }\n` : '') + '  objectNormal = gR * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + body + '  transformed = gR * (transformed * gG);')
      .replace('#include <project_vertex>', PROJECT)
      .replace('#include <worldpos_vertex>', WORLDPOS);
    if (flower) v = v.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef PHOTO
        vMapUv = aPart < 0.5 ? (vec2(mod(aCell, GX), (GY - 1.0) - floor(aCell / GX)) + clamp(uv, 0.004, 0.996)) / vec2(GX, GY) : vec2(0.875, 0.125);
        #ifdef USE_NORMALMAP
          vNormalMapUv = vMapUv; // 입체감 지도도 같은 칸에서
        #endif
      #endif`);
    if (flower) v = v.replace('#include <color_vertex>', `#include <color_vertex>
      vColor = aPart < 0.5 ? instanceColor * color : (aPart < 1.5 ? CENTER_COL : (aPart < 2.5 ? vec3(0.13, 0.27, 0.07) : vec3(0.10, 0.24, 0.06)));`);
    s.vertexShader = v;
    if (flower) { // 마름: 지푸라기빛으로 바래고, 잡음 무늬로 가장자리부터 부서져 사라짐
      s.uniforms.uNoise = { value: noiseTex };
      s.fragmentShader = 'uniform sampler2D uNoise;\nvarying float vDry; varying float vBrown; varying vec2 vDrySeed;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float dn = texture2D(uNoise, vMapUv * 9.0 + vDrySeed * 7.0).b * 0.75 + texture2D(uNoise, vMapUv * 2.3 + vDrySeed).r * 0.25;
        if (dn < vDry * 1.02) discard;
        float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 straw = vec3(lum) * vec3(1.10, 1.0, 0.82); // 갈색으로 죽기보다 햇볕에 바랜 듯 옅게
        diffuseColor.rgb = mix(diffuseColor.rgb, straw, vBrown * 0.6);
        diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.85); // 채도 15% 낮춤
        diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.08, 0.0, dn - vDry) * step(0.001, vDry);`);
    }
    if (s.fragmentShader.includes('#include <emissivemap_fragment>'))
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * ${flower ? (defines.NO_OPEN ? '0.04' : defines.PHOTO ? '0.07' : '0.08') : '0.06'};`);
    addDOF(s);
  };
  mat.customProgramCacheKey = () => JSON.stringify(defines) + kind + mat.type;
  return mat;
}

// ---------- 색 ----------
const PAL = {
  daisy: [['#FFFDF8', 55], ['#F6B9C9', 22], ['#FCE38A', 23]],
  five: [['#5E8FE8', 22], ['#F28DAE', 20], ['#F7C531', 24], ['#A98BE6', 14], ['#F2774E', 14], ['#E9567F', 6]],
  baby: [['#FFFFFF', 70], ['#F6EFE3', 20], ['#F3D9E2', 10]],
};
const CENTER = { daisy: 'vec3(0.86, 0.55, 0.05)', five: 'vec3(0.95, 0.78, 0.18)', baby: 'vec3(1.0)' };
const GRASS_COLS = ['#3F7A2C', '#5C963A', '#2F6322', '#74A946', '#4E8A33', '#6B9A2E'];
const pickW = (arr, r) => { let t = arr.reduce((a, b) => a + b[1], 0) * r; for (const [c, w] of arr) { if ((t -= w) <= 0) return c; } return arr[0][0]; };

// ---------- 인스턴스 묶음 ----------
function makeSet(type, count, defines) {
  const flower = type !== 'blade', side = THREE.DoubleSide;
  const leaf = type === 'tuft' || type === 'ground', p2 = type === 'photo2';
  const photo = type === 'photo' || p2 || leaf, map = leaf ? LEAF_TEX : p2 ? FLOWER2_TEX : type === 'photo' ? FLOWER_TEX : ATLAS;
  const df = Object.assign({}, defines, flower ? { CENTER_COL: CENTER[type] || 'vec3(1.0)', HEAD_H: (type === 'photo' ? PHOTO_H : leaf || p2 ? 0.9 : HEAD_Y).toFixed(2) } : {},
    photo ? { PHOTO: 1, GX: '4.0', GY: leaf ? '2.0' : p2 ? '3.0' : '4.0' } : {}, type === 'photo' ? { PHOTO3D: 1 } : {}, leaf || p2 ? { NO_OPEN: 1 } : {});
  const mat = patch(new THREE.MeshStandardMaterial(flower
    ? Object.assign({ vertexColors: true, map, alphaTest: photo ? 0.42 : 0.5, roughness: photo ? 0.7 : 0.62, side },
        photo ? { normalMap: leaf ? LEAF_N : p2 ? FLOWER2_N : FLOWER_N, normalScale: new THREE.Vector2(1.1, 1.1) } : {})
    : { vertexColors: true, roughness: 0.6, side }), df, flower ? 'flower' : 'blade');
  const mesh = new THREE.InstancedMesh(GEO[type].clone(), mat, count);
  mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial(flower
    ? { depthPacking: THREE.RGBADepthPacking, map, alphaTest: photo ? 0.42 : 0.5, side }
    : { depthPacking: THREE.RGBADepthPacking, side }), df, flower ? 'flower' : 'blade');
  mesh.castShadow = flower && type !== 'ground' && (!isPhone || leaf); mesh.receiveShadow = true; mesh.frustumCulled = false;
  const birth = new Float32Array(count).fill(-1000), seed = new Float32Array(count * 4), delay = new Float32Array(count);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  mesh.geometry.setAttribute('aBirth', new THREE.InstancedBufferAttribute(birth, 1));
  mesh.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  mesh.geometry.setAttribute('aDelay', new THREE.InstancedBufferAttribute(delay, 1));
  const cell = new Float32Array(count);
  mesh.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1));
  const m0 = new THREE.Matrix4().makeScale(0, 0, 0), c0 = new THREE.Color(1, 1, 1);
  for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, m0); mesh.setColorAt(i, c0); }
  if (!defines.MODE_SCROLL) mesh.count = 0;
  matG.add(mesh);
  return { mesh, type, count, next: 0, used: 0, birth, delay, cell };
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const SIZE = { daisy: [0.0046, 0.0036], five: [0.0040, 0.0030], baby: [0.0042, 0.003] };
// 꽃 크기 위계: 주인공 12% · 중간 35% · 잔꽃 53%
const tier = (r) => { const t = r(); return t < 0.12 ? 1.0 : t < 0.47 ? 0.68 : 0.46; };
// 웅덩이·손자국마다 꽃 2-3종 + 흰 꽃 하나로 색을 묶음
const WHITE1 = [0, 1, 8], WHITE2 = [0, 5, 7];
function makePalette(r) {
  const pick = (arr, n) => { const a = arr.slice(); const o = []; while (o.length < n && a.length) o.push(a.splice(Math.floor(r() * a.length), 1)[0]); return o; };
  const c1 = CELLS.map((c) => c[0]).filter((c) => !WHITE1.includes(c));
  return { photo: [WHITE1[Math.floor(r() * 3)], ...pick(c1, 2 + (r() < 0.4 ? 1 : 0))], photo2: [WHITE2[Math.floor(r() * 3)], ...pick([1, 2, 3, 4, 6, 8, 9], 2)] };
}
let PAL_NOW = null;
function place(set, i, u, v, r) {
  _p.set((u - 0.5) * MAT_W, MAT_T, -(v - 0.5) * MAT_D);
  if (set.type === 'blade') {
    _e.set((r() - 0.5) * 0.4, r() * Math.PI * 2, (r() - 0.5) * 0.4);
    const h = 0.0025 + Math.pow(r(), 2.4) * 0.017; _s.set(h * (1.2 + r() * 0.8), h, h);
    set.mesh.setColorAt(i, _c.set(GRASS_COLS[Math.floor(r() * GRASS_COLS.length)]).multiplyScalar(0.8 + r() * 0.35));
  } else if (set.type === 'tuft') {
    set.cell[i] = r() < 0.6 ? 0 : 1;
    _e.set((r() - 0.5) * 0.25, r() * Math.PI * 2, (r() - 0.5) * 0.25);
    const h = (0.008 + Math.pow(r(), 1.6) * 0.013) * FS; _s.set(h * (0.9 + r() * 0.4), h, h * (0.9 + r() * 0.4));
    const b = 0.72 + r() * 0.24; set.mesh.setColorAt(i, _c.setRGB(b * (0.9 + r() * 0.1), b, b * 0.9));
  } else if (set.type === 'ground') {
    let t = r() * 100, c = GROUND_CELLS[0];
    for (const x of GROUND_CELLS) { if ((t -= x[1]) <= 0) { c = x; break; } }
    set.cell[i] = c[0];
    _e.set((r() - 0.5) * 0.16, r() * Math.PI * 2, (r() - 0.5) * 0.16);
    const k = (0.014 + r() * 0.016) * (set.cell[i] >= 6 ? 1.1 : 1) * FS; _s.set(k, k, k);
    const b = 0.68 + r() * 0.2; set.mesh.setColorAt(i, _c.setRGB(b * (0.88 + r() * 0.1), b, b * 0.88));
  } else if (set.type === 'photo2') {
    const c = PAL_NOW ? PAL_NOW.photo2[Math.floor(r() * PAL_NOW.photo2.length)] : Math.floor(r() * 10); set.cell[i] = c;
    const side = c >= 7, tilt = side ? -(0.08 + r() * 0.25) : -(0.6 + r() * 0.35);
    _e.set(tilt, (r() - 0.5) * 2.0, (r() - 0.5) * 0.3, 'YXZ'); // 첫 화면 카메라 쪽(±57°)을 보게: 옆으로 누운 카드가 선처럼 보이지 않게
    const k = (0.011 + r() * 0.008) * tier(r) * 1.2 * FS; _s.set(k, k, k);
    const b = 0.8 + r() * 0.24; set.mesh.setColorAt(i, _c.setRGB(b, b * 0.99, b * (0.95 + r() * 0.05)));
    set.mesh.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e), _s));
    _e.order = 'XYZ';
    return;
  } else if (set.type === 'photo') {
    let t = r() * CELLS.reduce((a, c) => a + c[1], 0), c = CELLS[0];
    for (const x of CELLS) { if ((t -= x[1]) <= 0) { c = x; break; } }
    if (PAL_NOW && r() < 0.9) c = CELLS[PAL_NOW.photo[Math.floor(r() * PAL_NOW.photo.length)]];
    set.cell[i] = c[0];
    _e.set((r() - 0.5) * 0.9 - 0.18, r() * Math.PI * 2, (r() - 0.5) * 0.9); // 꽃송이가 햇빛 쪽(안쪽)으로 살짝 고개
    const k = (0.0088 + r() * 0.006) * c[2] * tier(r) * 1.25 * FS; _s.set(k, k * (0.45 + Math.pow(r(), 1.5) * 1.3), k); // 키 들쭉날쭉(줄기 길이 0.45-1.75배)
    const b = 0.78 + r() * 0.26; set.mesh.setColorAt(i, _c.setRGB(b, b * 0.99, b * (0.95 + r() * 0.05)));
  } else {
    _e.set((r() - 0.5) * 0.45, r() * Math.PI * 2, (r() - 0.5) * 0.45);
    const [k0, kr] = SIZE[set.type], k = (k0 + r() * kr) * FS; _s.set(k, k * (0.7 + r() * 0.7), k);
    set.mesh.setColorAt(i, _c.set(pickW(PAL[set.type], r())).multiplyScalar(0.94 + r() * 0.08));
  }
  set.mesh.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e), _s));
}
const flush = (set) => {
  set.mesh.instanceMatrix.needsUpdate = true; set.mesh.instanceColor.needsUpdate = true;
  set.mesh.geometry.attributes.aBirth.needsUpdate = true; set.mesh.geometry.attributes.aDelay.needsUpdate = true;
  set.mesh.geometry.attributes.aCell.needsUpdate = true;
};

const K = isPhone ? 0.5 : 1, KF = isPhone ? 0.75 : 1, FS = isPhone ? 1.25 : 1; // 폰: 풀은 반, 꽃은 3/4, 꽃 크기 1.25배
const SCR = { MODE_SCROLL: 1, CAN_FLOAT: 1 };
const scrollSets = [makeSet('ground', 3200 * K | 0, { MODE_SCROLL: 1 }), makeSet('tuft', 2600 * K | 0, { MODE_SCROLL: 1 }), makeSet('photo', 2100 * KF | 0, SCR), makeSet('photo2', 1200 * KF | 0, SCR)]; // 더 줄이면 초록 쿠션이 됨
const touchSets = [makeSet('ground', 3000 * K | 0, {}), makeSet('tuft', 2400 * K | 0, {}), makeSet('photo', 2400 * KF | 0, { CAN_FLOAT: 1 }), makeSet('photo2', 1500 * KF | 0, { CAN_FLOAT: 1 })];
const PER_STAMP = { ground: 14, tuft: 10, photo: 12, photo2: 6 };
const isLeaf = (t) => t === 'tuft' || t === 'ground' || t === 'blade';

// ---------- 스크롤용 웅덩이와 꽃밭 (고정 씨앗) ----------
{
  const r = mulberry(11);
  const centers = [[0.22, 0.32, 0.11], [0.47, 0.60, 0.13], [0.74, 0.36, 0.10], [0.30, 0.76, 0.08], [0.60, 0.17, 0.07], [0.84, 0.66, 0.07]];
  const pud = centers.map(([u, v, rad]) => puddleBlobs(u, v, rad, r));
  const pals = centers.map(() => makePalette(r));
  pud.forEach((b) => { drawBlobs(scrollWet.ctx, b, 0.95, 0, 1.0); drawBlobs(scrollWet.ctx, b, 0.85, 1, 0.72); });
  scrollWet.t.needsUpdate = true;
  for (const set of scrollSets) {
    let i = 0, guard = 0;
    while (i < set.count && guard++ < set.count * 80) {
      const k = Math.floor(r() * pud.length), [cu, cv, cr] = centers[k];
      const u = cu + (r() - 0.5) * cr * 3.2, v = cv + (r() - 0.5) * cr * 3.2 * (MAT_W / MAT_D);
      if (u < 0.02 || u > 0.98 || v < 0.03 || v > 0.97) continue;
      const w = wetAt(pud[k], u, v);
      if (w < (isLeaf(set.type) ? 0.75 : 0.6) + r() * 0.4) continue;
      const dx0 = (u - cu) / cr, dy0 = (v - cv) / cr * (MAT_D / MAT_W), d0 = Math.sqrt(dx0 * dx0 + dy0 * dy0);
      if (!isLeaf(set.type)) { // 꽃: 가운데 진하고 가장자리 성기게 + 무리 지어(잡음) 핌
        const clump = 0.5 + 0.5 * Math.sin(u * 61 + k * 3.1) * Math.sin(v * 47 - k * 1.7);
        if (r() > Math.exp(-d0 * d0 * 0.9) * (0.35 + 0.9 * clump)) continue;
      } else if (r() > 0.3 + 0.7 * Math.exp(-d0 * d0 * 0.7)) continue; // 풀·잎 바닥도 가장자리는 성기게(딱 떨어지는 쿠션 테두리 없애기)
      PAL_NOW = pals[k]; place(set, i, u, v, r); PAL_NOW = null;
      const dx = u - cu, dy = (v - cv) * (MAT_D / MAT_W);
      set.delay[i] = Math.min(1, (k / pud.length) * 0.5 + Math.sqrt(dx * dx + dy * dy) / cr * 0.3 + r() * 0.15 + (isLeaf(set.type) ? 0 : 0.08));
      i++;
    }
    set.mesh.count = i;
    flush(set);
  }
}

// ---------- 손대면 젖고 피기 ----------
const stamps = [];
let lastUV = null, lastStampT = 0, interacted = false;
function spawnAt(u, v, now) {
  const r = Math.random, rad = 0.032 + r() * 0.022;
  const blobs = puddleBlobs(u, v, rad, r);
  stamps.push({ t0: now, blobs });
  if (!spawnAt.pal || r() < 0.18) spawnAt.pal = makePalette(r); // 한 붓질 안에서는 같은 색 묶음
  PAL_NOW = spawnAt.pal;
  for (const set of touchSets) {
    const n = PER_STAMP[set.type];
    for (let j = 0; j < n; j++) {
      let pu, pv, tries = 0;
      do { pu = u + (r() - 0.5) * rad * 2.6; pv = v + (r() - 0.5) * rad * 2.6 * (MAT_W / MAT_D); tries++; }
      while (tries < 14 && wetAt(blobs, pu, pv) < (isLeaf(set.type) ? 0.9 : 0.75));
      if (pu < 0.01 || pu > 0.99 || pv < 0.01 || pv > 0.99) continue;
      const i = set.next; set.next = (set.next + 1) % set.count;
      set.used = Math.max(set.used, i + 1); set.mesh.count = set.used;
      place(set, i, pu, pv, r);
      const dx = pu - u, dy = (pv - v) * (MAT_D / MAT_W);
      set.birth[i] = now + 0.3 + Math.sqrt(dx * dx + dy * dy) / rad * 0.3 + r() * 0.12 + (isLeaf(set.type) ? 0 : 0.15); // 물이 먼저 번지고 0.3초 뒤 싹이 남
    }
    flush(set);
  }
  PAL_NOW = null;
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const focusHit = new THREE.Vector3(), focusNow = new THREE.Vector3(); let focusHitT = -99;
function onPointer(e) {
  if (done) return; // 끝까지 본 뒤엔 만져도 꽃이 다시 피지 않음
  if (e.pointerType !== 'mouse' && e.type === 'pointermove' && !e.buttons && e.pressure === 0) return;
  touchScreen(e.clientX, e.clientY);
}
function touchScreen(cx, cy) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(top, false)[0];
  if (!hit) { lastUV = null; return; }
  focusHit.copy(hit.point); focusHitT = U.time.value;
  const now = U.tt.value, uv = hit.uv;
  const far = !lastUV || Math.hypot(uv.x - lastUV.x, (uv.y - lastUV.y) * MAT_D / MAT_W) > 0.04;
  if (far && now - lastStampT > 0.04) {
    spawnAt(uv.x, uv.y, now); lastUV = uv.clone(); lastStampT = now;
    if (!interacted) { interacted = true; document.getElementById('hint').style.opacity = 0; }
  }
}
canvas.addEventListener('pointerdown', (e) => { lastUV = null; onPointer(e); });
canvas.addEventListener('pointermove', onPointer);
canvas.addEventListener('pointerleave', () => { lastUV = null; });

let wetDirty = false;
function redrawTouchWet(now) {
  const ctx = touchWet.ctx;
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, WC, HC);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = stamps.length - 1; i >= 0; i--) {
    const age = now - stamps[i].t0;
    const w = 1 - THREE.MathUtils.smoothstep(age, WET_HOLD, WET_HOLD + WET_FADE);
    if (w <= 0) { stamps.splice(i, 1); continue; }
    const wg = THREE.MathUtils.smoothstep(age, 0, 0.3);
    drawBlobs(ctx, stamps[i].blobs, 0.9 * w * wg, 0, 1.0);
    const m = THREE.MathUtils.smoothstep(age, 0.45, 1.1) * (1 - THREE.MathUtils.smoothstep(age, MOSS_HOLD, MOSS_HOLD + MOSS_FADE));
    if (m > 0 && !stamps[i].noMoss) drawBlobs(ctx, stamps[i].blobs, 0.62 * m, 1, 0.66);
  }
  ctx.globalCompositeOperation = 'source-over';
  touchWet.t.needsUpdate = true;
}

// ---------- 스크롤 ----------
const hero = document.getElementById('hero');
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const sstep = THREE.MathUtils.smoothstep;
let pTarget = 0, pNow = 0;
// 한 번 끝까지 본 사람: 배너가 화면 위로 완전히 지나가면 마른 매트 한 장(100vh)으로 접고, 새로고침 전까지 다시 돌지 않음
let done = false, doneDrawn = false, foldTimer = 0;
// 스크롤이 멈춘 뒤(0.35초)에만 접음: 스크롤 도중 접으면 이어지던 스크롤이 옛 위치까지 가서 화면이 튐
function finishOnce() {
  if (done || pTarget < 0.999 || hero.getBoundingClientRect().bottom > 0) { clearTimeout(foldTimer); return; }
  clearTimeout(foldTimer); foldTimer = setTimeout(fold, 350);
}
function fold() {
  if (done || hero.getBoundingClientRect().bottom > 0) return;
  done = true; pTarget = pNow = 1;
  const y0 = scrollY, h0 = hero.offsetHeight;
  hero.style.height = innerHeight + 'px';
  const target = Math.max(0, y0 - (h0 - hero.offsetHeight));
  if (Math.abs(scrollY - target) > 2) scrollTo(0, target); // 브라우저가 스스로 맞췄으면(스크롤 고정) 그대로
  if (lenis) { lenis.resize(); lenis.scrollTo(target, { immediate: true, force: true }); } // Lenis 목표 위치도 새 위치로(안 하면 옛 목표까지 이어 감)
}
function readScroll() {
  if (done) { pTarget = 1; return; }
  const span = hero.offsetHeight - innerHeight;
  pTarget = span > 0 ? clamp01((scrollY - hero.offsetTop) / span) : 0;
  if (!Number.isFinite(pTarget)) pTarget = 0;
  if (pTarget > 0.01 && !interacted) document.getElementById('hint').style.opacity = 0;
  finishOnce();
}
addEventListener('scroll', readScroll, { passive: true });
// Lenis: 마우스 휠 스크롤을 관성 있게 매끄럽게(폰 손가락 스크롤은 원래대로 둠). 이미 매끄러우니 진행률 따라가기는 더 빠르게
const lenis = CAP ? null : new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, smoothWheel: true, syncTouch: false, allowNestedScroll: true }); // 몰 메뉴·팝업 안쪽 스크롤은 그대로
const FOLLOW = lenis && !matchMedia('(pointer: coarse)').matches ? 16 : 8;

// ---------- 크기 ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h, false);
  camera.aspect = w / h;
  camLift = -1; camera.clearViewOffset();
  const halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), halfH = halfV * camera.aspect;
  const portrait = camera.aspect < 0.8;
  const el = portrait ? THREE.MathUtils.degToRad(60) : EL;
  const d = Math.max((portrait ? 0.41 : 0.50) / halfH, 0.35 / halfV);
  CAMBASE.el = el; CAMBASE.d = d; CAMBASE.zoomD = portrait ? 0.24 : 0.42; CAMBASE.zoomEl = THREE.MathUtils.degToRad(42) - el; // 첫 화면은 낮은 각도(42°) 접사
  placeCamera(0);
  camera.updateProjectionMatrix();
}
// 맨 처음은 매트에 다가간 화면(손으로 만지는 구간) → 스크롤하면 물러나 지금 크기로
const CAMBASE = { el: EL, d: 2, zoomD: 0.4, zoomEl: 0.1 };
let zoomNow = 1, camLift = 0;
function placeCamera(zoom) {
  const d = CAMBASE.d * THREE.MathUtils.lerp(1, CAMBASE.zoomD, zoom);
  const el = CAMBASE.el + zoom * CAMBASE.zoomEl;
  camera.position.set(0, Math.sin(el) * d, Math.cos(el) * d);
  camera.lookAt(0, 0.03 * (1 - zoom), 0);
}
addEventListener('resize', () => { resize(); readScroll(); });
resize(); readScroll();

// ---------- 돌리기 ----------
const dbg = document.getElementById('dbg'); if (DBG) dbg.style.display = 'block';
let frames = 0, fpsT = 0;
const clock = new THREE.Clock();
const _fc = new THREE.Vector3(), _fv = new THREE.Vector3();
// 바탕색: 맑음(몰 바탕) ↔ 비(흐린 청회색)
const _bgV = new THREE.Vector3();
const BG_DRY = new THREE.Vector3(243 / 255, 237 / 255, 227 / 255), BG_RAIN = new THREE.Vector3(106 / 255, 113 / 255, 124 / 255);
// 스크롤 문구: 진행률에 붙어 좌우에서 미끄러져 들어오고, 비 구간에선 밝은 글자
const COPY = [...document.querySelectorAll('#copy .line')].map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out, d: +el.dataset.dir }));
const END = document.getElementById('end'), LABS = document.getElementById('labs'), COPYBOX = document.getElementById('copy');
function updateCopy(p, rain) {
  if (!COPYBOX) return;
  const ink = rain > 0.5 ? '#ECE7DE' : '#2A2724';
  COPYBOX.style.setProperty('--ink', ink);
  COPYBOX.classList.toggle('wet', rain > 0.5);
  for (const c of COPY) {
    const t = (p - c.a) / (c.b - c.a);
    if (t <= 0 || t >= 1) { c.el.style.opacity = 0; continue; }
    const enter = sstep(t, 0.0, 0.28), leave = sstep(t, 0.78, 1.0);
    c.el.style.opacity = (enter * (1 - leave)).toFixed(3);
    c.el.style.transform = `translate3d(${(c.d * (1 - enter) * 70 - c.d * leave * 40).toFixed(1)}px, 0, 0)`;
    c.el.style.letterSpacing = `${(0.02 + (1 - enter) * 0.18).toFixed(3)}em`;
  }
  const e = sstep(p, 0.9, 0.98);
  if (END) { END.style.opacity = e.toFixed(3); END.style.translate = `0 ${((1 - e) * 24).toFixed(1)}px`; END.style.pointerEvents = e > 0.6 ? 'auto' : 'none'; }
  if (LABS) LABS.style.opacity = (1 - sstep(p, 0.0, 0.03)).toFixed(3);
}
function step(dt) {
  const now = U.time.value;
  pNow += (pTarget - pNow) * Math.min(1, dt * FOLLOW);
  if (!Number.isFinite(pNow)) pNow = pTarget;
  const ZP = 0.2; // 전체 스크롤 중 앞 20%는 줌아웃 구간(이때 물이 번지며 꽃밭이 핌)
  if (pNow < 0.01) U.tt.value += dt; // 스크롤을 시작하면 손으로 피운 꽃은 그 상태로 멈춰 이어짐
  zoomNow = 1 - easeIO(clamp01(pNow / ZP));
  const rain = sstep(pNow, 0.015, 0.045) * (1 - sstep(pNow, 0.15, 0.2)); // 비: 물러나기 시작하며 내리고 꽃이 필 무렵 그침
  U.bloom.value = clamp01((pNow - 0.07) / 0.15);                          // 꽃밭은 빗물이 고인 뒤 핌
  RAIN.m.uniforms.uAmt.value = rain; RAIN.m.uniforms.uT.value = U.time.value; RAIN.mesh.visible = rain > 0.002;
  // 비가 그치면 맑은 햇살이 확 들어옴: 0.17-0.24에서 켜지며 잠깐 더 밝았다가(번쩍) 맑은 햇살로 머묾. 비 전에는 은은하게
  const clear = sstep(pNow, 0.17, 0.24), flash = sstep(pNow, 0.17, 0.21) * (1 - sstep(pNow, 0.21, 0.40));
  const sunUp = pNow < 0.1 ? 0.12 * (1 - rain) : clear * (1 + 0.2 * flash); // 비 전 0.12(은은), 갠 뒤 1(번쩍 1.45)
  sun.intensity = 4.0 * (1 - 0.75 * rain) * (1 + 0.15 * clear + 0.15 * flash); hemi.color.copy(HEMI_DRY).lerp(HEMI_RAIN, rain);
  const pre = (1 - clear) * (1 - rain); // 비 전(해 들기 전): 고르게 밝은 중성 흐린 날빛 → 첫 화면 매트가 회색·푸르게 보이지 않게
  hemi.intensity = 0.6 + 0.77 * pre; // 비 갠 뒤 그늘 0.6. 사용 안 함: hemi.color.lerp(HEMI_PRE, pre); // 비 전(해 들기 전)은 고르게 밝은 흐린 날빛 → 첫 화면 매트가 그늘로 회색이 되지 않게
  if (rain > 0.4 && rainSpots < (isPhone ? 70 : 110) && Math.random() < 0.6) { // 빗방울 자국(꽃 없이 젖기만)
    stamps.push({ t0: U.tt.value - 0.3, noMoss: true, blobs: [[0.03 + Math.random() * 0.94, 0.04 + Math.random() * 0.92, 0.006 + Math.random() * 0.01]] });
    rainSpots++;
  }
  if (pNow < 0.005) rainSpots = Math.min(rainSpots, stamps.filter((x) => x.noMoss).length);
  updateCopy(pNow, rain);
  placeCamera(zoomNow);
  // 폰 세로 화면 끝 장면에서 매트를 화면 위쪽으로 12% 올림(아래 'QUICK DRY' 글씨·버튼과 겹치지 않게). 화면 틀만 옮겨 원근은 그대로
  const lift = camera.aspect < 0.8 ? sstep(pNow, 0.86, 0.97) * 0.12 : 0;
  if (Math.abs(lift - camLift) > 0.0005) { camLift = lift; if (lift > 0.0005) camera.setViewOffset(1000, 1000 / camera.aspect, 0, 1000 / camera.aspect * lift, 1000, 1000 / camera.aspect); else camera.clearViewOffset(); }
  // 초점: 만진 자리(1.5초 동안) → 아니면 매트 가운데. 조리개는 다가간 접사일수록 크게
  const ft = U.time.value - focusHitT < 1.5 && zoomNow > 0.3 ? focusHit : _fc.set(0, 0.008, 0);
  focusNow.lerp(ft, Math.min(1, dt * 3));
  camera.updateMatrixWorld();
  U.focus.value = _fv.copy(focusNow).applyMatrix4(camera.matrixWorldInverse).z * -1;
  U.aperture.value = THREE.MathUtils.lerp(1.0, 5.0, zoomNow);
  const p = clamp01((pNow - ZP) / (1 - ZP));
  U.p.value = p;
  const bl = U.bloom.value;
  U.scrollWet.value = sstep(pNow, 0.035, 0.13) * (1 - sstep(p, 0.80, 0.97));
  U.scrollMoss.value = sstep(bl, 0.15, 0.7) * (1 - sstep(p, 0.62, 0.86));
  U.touchW.value = 1 - sstep(p, 0.80, 0.97);
  U.touchM.value = 1 - sstep(p, 0.62, 0.86);
  matG.rotation.y = -easeIO(clamp01((p - 0.14) / 0.84)) * Math.PI * 2;
  matG.position.y = Math.sin(now * 0.9) * 0.0025;
  sun.target.position.set(Math.sin(now * 0.07) * 0.025, 0, Math.cos(now * 0.05) * 0.015); // 창빛이 아주 천천히 흐름
  if (stamps.length || wetDirty) { redrawTouchWet(U.tt.value); wetDirty = stamps.length > 0; }
  _bgV.copy(BG_DRY).lerp(BG_RAIN, rain * 0.9); _bgLin.setRGB(_bgV.x, _bgV.y, _bgV.z, THREE.SRGBColorSpace); // sRGB 바탕색 → 선형(마지막 출력에서 다시 같은 sRGB가 됨)
  FIN.uniforms.get('uBg').value.set(_bgLin.r, _bgLin.g, _bgLin.b);
  const endFade = 1 - sstep(pNow, 0.88, 0.97); // 끝에서는 햇빛 효과를 빼 몰 바탕색 그대로(이음새 방지)
  FIN.uniforms.get('uHaze').value = sunUp * endFade; FIN.uniforms.get('uShade').value = Math.min(1, sunUp) * endFade;
  FIN.uniforms.get('uExposure').value = 1.02 * (1 + 0.08 * flash); // '확'은 노출로: 순간 눈부셨다가 적응
  FIN.uniforms.get('uT').value = U.time.value; FIN.uniforms.get('uPool').value = Math.min(1.2, sunUp) * endFade;
  FIN.uniforms.get('uSunM').value.copy(sun.shadow.matrix); FIN.uniforms.get('uInvPV').value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); FIN.uniforms.get('uAspect').value.set(Math.max(1, camera.aspect), Math.max(1, 1 / camera.aspect));
  LENS.uniforms.get('uFocus').value = U.focus.value;
  LENS.uniforms.get('uAp').value = THREE.MathUtils.lerp(1.1, 2.8, zoomNow);
  LENS.uniforms.get('uMaxR').value = 13 * THREE.MathUtils.smoothstep(zoomNow, 0.0, 0.6) * renderer.getPixelRatio();
  lensPass.enabled = zoomNow > 0.01; // 렌즈 흐림은 접사 구간에만(물러나면 꺼서 가볍게)
  composer.render(dt);
  if (DBG) { frames++; fpsT += dt; if (fpsT > 0.5) { dbg.textContent = `${Math.round(frames / fpsT)} fps  p ${p.toFixed(2)}  ${renderer.info.render.triangles} tris`; frames = 0; fpsT = 0; } }
}
if (CAP) {
  document.getElementById('hint').style.display = 'none';
  const dot = document.createElement('div');
  dot.style.cssText = 'position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.5);box-shadow:0 2px 10px rgba(0,0,0,.16);pointer-events:none;display:none;z-index:9';
  document.body.appendChild(dot);
  window.__renderAt = (t, p, fx, fy) => {
    U.time.value = t; pTarget = p; pNow = p;
    if (fx != null) { dot.style.display = 'block'; dot.style.left = fx + 'px'; dot.style.top = fy + 'px'; touchScreen(fx, fy); } else { dot.style.display = 'none'; lastUV = null; }
    step(1 / 30);
    return true;
  };
} else {
  let slowT = 0, dpr = renderer.getPixelRatio();
  await renderer.compileAsync(scene, camera).catch(() => {}); // 셰이더를 미리(병렬) 컴파일 → 첫 화면·첫 터치 멈칫 줄임(그동안 포스터가 보임)
  addEventListener('resize', () => { doneDrawn = false; });
  renderer.setAnimationLoop((ms) => {
    if (lenis) lenis.raf(ms);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (done && doneDrawn) return; // 접힌 뒤엔 멈춘 한 장
    if (done) doneDrawn = true;
    // 느린 기기: 1.5초 넘게 프레임이 40장 아래면 선명도를 한 단계 낮춤(2 → 1.5 → 1.25)
    slowT = dt > 1 / 40 ? slowT + dt : Math.max(0, slowT - dt * 0.5);
    // 느린 기기: 먼저 접촉 그림자를 반해상도로 → 그래도 느리면 끔 → 그다음 선명도를 낮춤
    if (slowT > 1.5) {
      if (!AO.configuration.halfRes) AO.configuration.halfRes = true;
      else if (AO.enabled) AO.enabled = false;
      else if (dpr > 1.25) { dpr = dpr > 1.5 ? 1.5 : 1.25; renderer.setPixelRatio(dpr); resize(); }
      slowT = 0;
    }
    U.time.value = clock.elapsedTime;
    step(dt);
    if (!hero.dataset.ready) hero.dataset.ready = '1';
  });
}
if (DBG || CAP) window.__mat = { spawnAt, U, touchSets, scrollSets, stamps, renderer, camera, matG, AO, BLOOM, FIN, LENS, composer };
