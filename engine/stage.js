// The stage: renderer, sky, sun, image-based light and post-processing, independent of what is built on it.
//
// Lighting model, in relative physical units (three's default since r155):
//   sun     directional light with shadows, from the real solar position for the site, month and hour; behind the
//           horizon profile (hills, trees, buildings around) when the site has one
//   backdrop  what stands at the horizon (hills kilometres away) is drawn into the sky's cube map, lit by its own sun
//   sky     a procedural sky, also turned into the environment map, so it lights and reflects
//   AO      ground-truth ambient occlusion (GTAO) for contact shadows, which a real-time renderer lacks
//   indoors the open sky would light every wall from every side, blue. Real rooms are lit by light bounced
//           off their own walls and floor: a neutral room environment, dimmed with daylight, stands in for it
// Frames: nothing is drawn while nothing changes, and every drawn frame looks the same, moving or not: switching
// quality between motion and rest shows as the light jumping. AO runs at half resolution, which costs a quarter
// and is invisible after its blur. If moving frames stay slow, quality steps down once per step (resolution, then
// AO) and stays there: render targets are reallocated only then. The shadow map is redrawn only when the sun, the
// shadow area or the scene changes, never for camera moves.
// Tone mapping is Khronos PBR Neutral: paint and fabric colours keep their hue, which matters more here
// than a filmic look. Exposure adapts between outdoor and indoor views, and towards night.
import * as THREE from './three.js';
import { setMaxAnisotropy } from './materials.js';

const MID = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349];   // day of year, middle of each month

// Solar elevation and azimuth (radians, azimuth clockwise from true north) for a site, month (0-11) and local
// clock hour. Accurate to a degree or so, which is all shadows on a floor need.
export function solarPosition({ lat, lon, tz = 0, dst = false }, month, hour) {
  const N = MID[month], d2r = Math.PI / 180;
  const decl = 23.44 * d2r * Math.sin(2 * Math.PI * (284 + N) / 365);
  const B = 2 * Math.PI * (N - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const off = tz + (dst && month >= 3 && month <= 9 ? 1 : 0);
  const Hh = ((hour - off + lon / 15 + eot / 60) - 12) * 15 * d2r, phi = lat * d2r;
  const el = Math.asin(Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(Hh));
  const az = Math.PI + Math.atan2(Math.sin(Hh), Math.cos(Hh) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi));
  return { el, az };
}

const SKY_VS = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// fair-weather clouds: value noise on a layer above, thick in a band over the horizon and thin overhead (west coast
// summer: cumulus over the fjord and the mountains)
const SKY_FS = `uniform vec3 sunDir; uniform float day; uniform float dusk; varying vec3 vD;
  float hsh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }   // no sin(): its precision on GPUs left the clouds in blocks
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5, v=0.; for(int i=0;i<5;i++){ v+=a*vn(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return v; }
  void main(){ vec3 d=normalize(vD); float y=d.y, s=max(dot(d,sunDir),0.);
    vec3 zen=mix(vec3(.004,.007,.02),vec3(.07,.2,.58),day), hor=mix(vec3(.02,.025,.04),vec3(.6,.71,.86),day);
    hor=mix(hor,vec3(.95,.55,.32),dusk*.6);
    vec3 c=y>0.?mix(hor,zen,pow(clamp(y,0.,1.),.55)):mix(hor*.8,vec3(.16,.16,.15)*day+.004,clamp(-y*5.,0.,1.));
    c+=vec3(1.,.84,.62)*(pow(s,5.)*.22+pow(s,48.)*.5)*step(-.02,y)*day;
    c+=vec3(1.,.95,.86)*smoothstep(.99935,.9997,s)*14.*step(0.,sunDir.y);
    if(y>0.){ vec2 q=d.xz/(y+.06)*.9; q=mod(q+400.,800.)-400.; float band=smoothstep(.0,.03,y)*(.55+.45*(1.-smoothstep(.04,.3,y)));
      float n=fbm(q+vec2(3.1,1.7)), cov=smoothstep(.6-.12*band,.8,n)*band, lit=.75+.25*fbm(q*1.7+vec2(-.4,.3)-sunDir.xz*.15);
      vec3 cl=mix(vec3(.04,.045,.06),vec3(1.,.98,.95)*1.15,day)*mix(.72,1.,lit); cl=mix(cl,vec3(1.,.62,.4)*day,dusk*.5);
      c=mix(c,cl,cov*(1.-smoothstep(.0,.012,.012-y))); }
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// the same sky over a full-screen quad in equirectangular layout (three.js convention), for renderers that need
// the sky as HDR pixels rather than a shader
const SKY_EQ_VS = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";
const SKY_EQ_FS = SKY_FS.replace("varying vec3 vD;", "varying vec2 vUv;")
  .replace("vec3 d=normalize(vD);", "float ph=(vUv.x-.5)*6.2831853, th=(vUv.y-.5)*3.1415927; vec3 d=vec3(cos(th)*cos(ph),sin(th),cos(th)*sin(ph));");

export function createStage(canvas, { site, center, quality = 'auto' }) {
  const coarse = matchMedia('(pointer:coarse)').matches;
  const Q = { high: { ao: true, shadow: 4096, ratio: 1.5 }, low: { ao: false, shadow: 2048, ratio: 1.25 } };
  let q = Q[quality === 'auto' ? (coarse ? 'low' : 'high') : quality];

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.ratio));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.localClippingEnabled = true;
  setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const skyU = { sunDir: { value: new THREE.Vector3(0, 1, 1).normalize() }, day: { value: 1 }, dusk: { value: 0 } };
  const skyScene = new THREE.Scene();
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS })));
  // the haze, one colour for the sky at the horizon, the scene and the hills: blue air, as over the fjord
  const HAZE = [.6, .71, .86], fogCol = new THREE.Color(...HAZE); scene.fog = new THREE.Fog(fogCol, 300, 2600);

  const sun = new THREE.DirectionalLight('#fff0dc', 3);
  sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow);
  sun.shadow.bias = -.0002; sun.shadow.normalBias = .02; sun.shadow.radius = 3; scene.add(sun, sun.target);

  // environment from the sky: re-rendered only when the sun moves
  let cubeRT = null, cubeCam = null, pmrem = null, envOK = true, skyEnv = null, roomEnv = null, backdrop = null, horizon = null;
  const SKY_FAR = 90000, skySun = new THREE.DirectionalLight('#fff0dc', 0), skyFill = new THREE.HemisphereLight('#b7c9dc', '#59604f', 0); skyScene.add(skySun, skySun.target, skyFill);
  // hills and anything else too far away for the camera: drawn into the sky; one haze over both it and the scene
  function setBackdrop(obj, { fogNear = 900, fogFar = 32000 } = {}) {
    backdrop = obj; skyScene.add(obj); skyScene.fog = new THREE.Fog(fogCol, fogNear, fogFar * 1.5); scene.fog = new THREE.Fog(fogCol, fogNear, fogFar);   // the hills: clear air, mountains 30 km off still show as blue ridges
    if (cubeRT) { cubeRT.dispose(); cubeRT = null; } renderSky(); invalidate(true);
  }
  // degrees above the horizon that the surroundings reach, per degree of azimuth from true north
  function setHorizon(h) { horizon = h; }
  // the sky as a float equirect texture with its pixels kept, made on demand and again after the sun moves
  let skyEq = null, skyEqFor = -1, skyGen = 0;
  function skyEquirect(w = 512) {
    if (skyEq && skyEqFor === skyGen) return skyEq;
    const h = w / 2, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false }), px = new Float32Array(w * h * 4);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_EQ_VS, fragmentShader: SKY_EQ_FS, depthTest: false, depthWrite: false }));
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(q, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(was);
    rt.dispose(); q.geometry.dispose(); q.material.dispose(); if (skyEq) skyEq.dispose();
    skyEq = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.FloatType); skyEq.mapping = THREE.EquirectangularReflectionMapping;
    skyEq.minFilter = skyEq.magFilter = THREE.LinearFilter; skyEq.needsUpdate = true; skyEqFor = skyGen; return skyEq;
  }
  function renderSky() {
    skyGen++;
    try {
      if (!cubeRT) { cubeRT = new THREE.WebGLCubeRenderTarget(backdrop ? 1024 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); cubeCam = new THREE.CubeCamera(1, SKY_FAR, cubeRT); if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer); }
      cubeCam.update(renderer, skyScene); scene.background = cubeRT.texture;
      const old = skyEnv; skyEnv = pmrem.fromScene(skyScene, .01, .1, SKY_FAR).texture; if (old) old.dispose();
      if (!roomEnv) roomEnv = pmrem.fromScene(new THREE.RoomEnvironment(), .04).texture;
    } catch (e) { envOK = false; scene.background = fogCol.clone(); }
  }

  // shadows follow what you look at; the frustum snaps to whole texels so edges don't crawl as it moves
  const LIGHT_OFF = new THREE.Vector3(0, 50, 0), _c = new THREE.Vector3(); let shadowAt = [center.x, center.z, 13], fitted = false;
  function fitShadow(cx, cz, half) {
    if (shadowAt[0] === cx && shadowAt[1] === cz && shadowAt[2] === half && fitted) return;
    shadowAt = [cx, cz, half]; fitted = true; invalidate(true); const sc = sun.shadow.camera;
    if (sc.right !== half) { sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix(); }
    const f = LIGHT_OFF.clone().negate().normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
    const tx = 2 * half / sun.shadow.mapSize.x; _c.set(cx, 0, cz);
    // a texel of a wide map is several cm: a smaller bias striped surfaces lit at a grazing angle
    sun.shadow.normalBias = Math.max(.02, tx * 1.5); const a = _c.dot(r), b = _c.dot(u);
    _c.addScaledVector(r, Math.round(a / tx) * tx - a).addScaledVector(u, Math.round(b / tx) * tx - b);
    sun.target.position.copy(_c); sun.position.copy(_c).add(LIGHT_OFF);
  }

  // time of day: sun, sky, environment. day = 1 in full daylight, 0 at night.
  const state = { day: 1, el: 0, interior: false, outdoors: false, lit: 1, litGoal: 1, exposure: 1, fill: 0, behind: false };
  function setTime(month, hour) {
    const { el, az } = solarPosition(site, month, hour), a = az - (site.north || 0) * Math.PI / 180;
    const d = new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el));
    const day = THREE.MathUtils.smoothstep(Math.sin(el), -.1, .12), dusk = Math.max(0, 1 - Math.abs(Math.sin(el) - .02) / .14) * (el > -.1 ? 1 : 0);
    // under the horizon the shadow light would come from below: park it overhead and switch it off
    // the sun keeps casting shadows when it is down (at no strength): switching castShadow rebuilt every material in view, a five-second freeze as it set behind the hill
    sun.castShadow = true;
    LIGHT_OFF.copy(el > 0 ? d : new THREE.Vector3(0, 1, 0)).multiplyScalar(50); skyU.sunDir.value.copy(d); skyU.day.value = .02 + .98 * day; skyU.dusk.value = dusk;
    const low = Math.max(0, 1 - el / .35);
    sun.color.setRGB(1, .94 - .2 * low, .86 - .4 * low);
    const hz = horizon ? horizon[((Math.round(az * 180 / Math.PI) % 360) + 360) % 360] * Math.PI / 180 : 0, seen = THREE.MathUtils.smoothstep(el - hz, -.005, .005);
    // a low sun shines through much more air (Kasten-Young air mass): a December noon here is a fifth of a summer one,
    // not the half it was, which lit the walls by the windows white
    const am = 1 / (Math.sin(el) + .50572 * Math.pow(Math.max(0, el * 180 / Math.PI) + 6.07995, -1.6364));
    sun.intensity = el > 0 ? 3.2 * Math.exp(-.2 * (am - 1.27)) * THREE.MathUtils.smoothstep(Math.sin(el), 0, .05) : 0;
    skySun.color.copy(sun.color); skySun.intensity = sun.intensity; skySun.position.copy(d).multiplyScalar(1000); skyFill.intensity = .15 + 1.1 * day;
    sun.intensity *= seen; state.behind = el > 0 && seen < .5;
    fogCol.setRGB(...HAZE).multiplyScalar(.03 + .97 * day); if (scene.fog) scene.fog.color.copy(fogCol); if (skyScene.fog) skyScene.fog.color.copy(fogCol);
    Object.assign(state, { day, el }); renderSky(); fitted = false; fitShadow(...shadowAt); return state;
  }

  // indoors the unoccluded sky light is far too strong, and your eyes open up: less environment, more exposure
  function setInterior(on) { state.interior = on; invalidate(); }
  // the room you stand in: how much daylight its windows let in (0-1), and whether it is open air (the terrace)
  function setDaylight(lit, outdoors = false) { state.litGoal = lit; state.outdoors = outdoors; invalidate(); }
  const indoors = () => state.interior && !state.outdoors;
  // in a dark room by day your eyes open up as they do in the evening
  function targetExposure() { const d = indoors() ? state.day * (.35 + .65 * state.lit) : state.day; return 1 + 1.6 * (1 - d); }
  // indoors the room's reflections come from its windows by day and its lamps at night: the caller passes the lamps as fill
  // a room without windows keeps a little at night, from the rest of the flat through its door: never pitch black
  // by day the windows' own lights (windowlight.js) carry the light from the windows, so the uniform part is less
const roomEnvIntensity = () => Math.max(.5 * (.08 * Math.max(state.lit, .35) + .6 * state.day * state.lit), state.fill);
  // the sky lights everything but the inside, which keeps the room's light (lightInside): nothing switches as you go in or out
  function envIntensity() { return 1; }
  // the inside of a building is lit by its rooms wherever you stand: seen from outside under the sky's light it turned blue
  let insideMats = [];
  function lightInside() { if (!roomEnv) return; const k = roomEnvIntensity(); for (const m of insideMats) { if (m.envMap !== roomEnv) { m.envMap = roomEnv; m.needsUpdate = true; } m.envMapIntensity = k; } }

  /* post: render → GTAO → output (tone mapping + sRGB). Only for perspective cameras: the AO pass is built for one. */
  let composer = null, renderPass = null, gtao = null;
  // quality ladder, best first; the start is the first step the screen can use
  const LADDER = [[2, true], [1.5, true], [1.25, true], [1, true], [1, false], [.8, false]];
  let step = 0; while (step < LADDER.length - 1 && LADDER[step][0] > Math.min(devicePixelRatio, q.ratio) + .01) step++;
  const aoOn = () => q.ao && LADDER[step][1] && composer;
  function buildPost() {
    const r = LADDER[step][0], rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: r > 1.6 ? 0 : r > 1.1 ? 2 : 4 });
    if (composer) composer.dispose();
    composer = new THREE.EffectComposer(renderer, rt);
    renderPass = new THREE.RenderPass(scene, null); composer.addPass(renderPass);
    gtao = new THREE.GTAOPass(scene, new THREE.PerspectiveCamera(), 1, 1);
    // the pass leaves glass in its depth, and then darkens what lies behind every railing and window in a crawling
    // dotted pattern: transparent meshes are hidden from it too. So is the landscape (userData.noAO): the pass draws the
    // scene a second time for depth and normals, and the terrain and its trees were most of that, for shading that
    // contact shadows a few centimetres deep cannot show a kilometre off
    gtao._overrideVisibility = function () { const cache = this._visibilityCache;
      this.scene.traverse(o => { if (o.visible && (o.userData.noAO || o.isPoints || o.isLine || o.isLine2 || (o.isMesh && !Array.isArray(o.material) && o.material.transparent))) { o.visible = false; cache.push(o); } }); };
    gtao.normalMaterial.side = THREE.DoubleSide;   // its depth pass culled the ceiling's upward faces, and the roof above showed through it as ghost walls
    gtao.updateGtaoMaterial({ radius: .35, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples: 10, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 10 });
    gtao.blendIntensity = .9; composer.addPass(gtao);
    composer.addPass(new THREE.OutputPass());
  }
  function size() {
    renderer.setPixelRatio(LADDER[step][0]); renderer.setSize(innerWidth, innerHeight, false);
    if (composer) {
      composer.setPixelRatio(LADDER[step][0]); composer.setSize(innerWidth, innerHeight);
      const s = renderer.getDrawingBufferSize(new THREE.Vector2()); gtao.setSize(s.x, s.y);   // at half size its upscale leaves a ragged dark seam along every door and wall edge
    }
    invalidate(true);
  }
  function resize() { size(); }
  function setQuality(name) {
    q = Q[name]; sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    if (q.ao && !composer) buildPost();
    size(); return q;
  }
  if (q.ao) { try { buildPost(); } catch (e) { q = Q.low; composer = null; } }

  /* frame scheduling */
  let dirty = true, ema = 16, slowSince = 0, settleT = 0, drewLast = false, last = performance.now();
  const sig = new Float64Array(32);
  // version: bumped by every change to what is in the scene (not by camera moves), for copies of it such as a photo
  let version = 0;
  function invalidate(shadows = false) { dirty = true; if (shadows) { renderer.shadowMap.needsUpdate = true; version++; } }
  function camMoved(cam) {
    const e = cam.matrixWorld.elements, p = cam.projectionMatrix.elements; let ch = false;
    for (let i = 0; i < 16; i++) { if (sig[i] !== e[i] || sig[16 + i] !== p[i]) ch = true; sig[i] = e[i]; sig[16 + i] = p[i]; }
    return ch;
  }
  // a step down after 1.5 s of slow motion, judged only on back-to-back frames
  function judge(now, ms) {
    ema += (ms - ema) * .1;
    if (now < settleT || step >= LADDER.length - 1) return;
    if (ema < 21) { slowSince = 0; return; }
    if (!slowSince) slowSince = now;
    if (now - slowSince > 1500) {
      const wasAO = LADDER[step][1]; step++; slowSince = 0; ema = 16; settleT = now + 2500;
      if (wasAO && LADDER[step][0] !== LADDER[step - 1][0]) buildPost();   // MSAA samples follow the resolution
      size();
    }
  }
  // call every animation frame; draws only when needed. Returns whether it drew.
  function frame(cam) {
    const now = performance.now(), ms = now - last; last = now;
    cam.updateMatrixWorld();
    const k = Math.min(1, Math.min(.1, ms / 1000) * 2.5), litMoving = Math.abs(state.litGoal - state.lit) > .003;
    state.lit = litMoving ? state.lit + (state.litGoal - state.lit) * k : state.litGoal;
    const target = targetExposure(), adapting = litMoving || Math.abs(target - state.exposure) > .003;
    state.exposure += (target - state.exposure) * k;
    const draw = camMoved(cam) || dirty || adapting; dirty = false;
    // A device too slow for ambient occlusion while moving goes without it, also when standing still: fading it in
    // once you stopped showed as shadows appearing and vanishing with every step.
    if (!draw) { drewLast = false; return false; }
    if (drewLast) judge(now, ms); drewLast = true;
    renderer.toneMappingExposure = state.exposure; scene.environmentIntensity = envIntensity();
    scene.environment = skyEnv; lightInside();
    if (aoOn() && cam.isPerspectiveCamera) { renderPass.camera = cam; gtao.camera = cam; composer.render(); }
    else renderer.render(scene, cam);
    return true;
  }
  const render = frame;

  // One frame at a fixed size and full quality, independent of the live view and its quality ladder; for
  // agents and tests. Draws it into the canvas and hands it to `take` before the browser can clear it.
  function shot(cam, w, h, take) {
    cam.updateMatrixWorld(); state.lit = state.litGoal; state.exposure = targetExposure(); renderer.shadowMap.needsUpdate = true;
    if (q.ao && !composer) buildPost();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    renderer.toneMappingExposure = state.exposure; scene.environmentIntensity = envIntensity();
    scene.environment = skyEnv; lightInside();
    if (composer && cam.isPerspectiveCamera) {
      composer.setPixelRatio(1); composer.setSize(w, h); gtao.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
      renderPass.camera = cam; gtao.camera = cam; composer.render();
    } else renderer.render(scene, cam);
    try { return take(renderer.domElement); } finally { size(); sig.fill(NaN); }
  }
  // the scene as it is, no post, no tone mapping: for measuring (normals, depth). With a float target, its pixels.
  function raw(cam, w, h, take, target = null) {
    cam.updateMatrixWorld(); const tm = renderer.toneMapping, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), bg = scene.background, env = scene.environment, fog = scene.fog;
    renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x000000, 0); scene.background = null; scene.environment = null; scene.fog = null;
    try {
      if (target) { target.setSize(w, h); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); const px = new Float32Array(w * h * 4); renderer.readRenderTargetPixels(target, 0, 0, w, h, px); renderer.setRenderTarget(null); return take(px); }
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(scene, cam); return take(renderer.domElement);
    } finally { renderer.toneMapping = tm; renderer.setClearColor(cc, ca); scene.background = bg; scene.environment = env; scene.fog = fog; if (!target) size(); sig.fill(NaN); invalidate(true); }
  }

  return {
    renderer, scene, sun, state, get quality() { return q; }, get envOK() { return envOK; },
    setTime, setInterior, setDaylight, fitShadow, resize, render, frame, invalidate, setQuality, shot, raw, setBackdrop, setHorizon, redrawSky: () => { renderSky(); invalidate(); },
    setInsideMaterials(list) { insideMats = [...list]; invalidate(); },
    snapExposure() { state.lit = state.litGoal; state.exposure = targetExposure(); },
    // for tools/bench.mjs: put the quality ladder on a step and hold it there a while
    setStep(i) { step = Math.max(0, Math.min(LADDER.length - 1, i)); settleT = performance.now() + 60000; buildPost(); size(); invalidate(true); return LADDER[step]; },
    debug: () => ({ exposure: +state.exposure.toFixed(3), lit: +state.lit.toFixed(3), env: +envIntensity().toFixed(3), step, ao: !!aoOn(), q: q.ao, post: !!composer }),
    get version() { return version; }, skyEquirect,
    get level() { return { ratio: LADDER[step][0], ao: !!aoOn() }; },
  };
}
