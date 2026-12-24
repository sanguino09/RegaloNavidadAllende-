// Escena principal: salón, cámara, línea de tiempo de la apertura y acabado de imagen
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { crearArbol } from './arbol.js';
import { crearCaja, crearRegalitos, MEDIDAS } from './caja.js';
import { crearMusica } from './musica.js';
import { mezcla, tramo, suave, salida, entraSale, limitar, lienzo, texturaLienzo, brillo } from './util.js';

const $ = id => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
const movil = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const musica = crearMusica();
const CAJA = V(0, 0, 1.04);
const FIN = 6.4; // segundos que dura la apertura

let abrirRegalo = () => {}, cerrarRegalo = () => {};

arrancar().catch(e => {
  console.error(e);
  document.body.className = 'plano';
  const ver = si => {
    $('portada').classList.toggle('fuera', si);
    $('tarjeta').hidden = !si;
    requestAnimationFrame(() => $('texto').classList.toggle('ver', si));
  };
  abrirRegalo = () => ver(true);
  cerrarRegalo = () => ver(false);
});
$('abrir').addEventListener('click', () => abrirRegalo());
$('otra').addEventListener('click', () => cerrarRegalo());
$('sonido').addEventListener('click', () => $('sonido').setAttribute('aria-pressed', musica.alternar()));
document.addEventListener('visibilitychange', () => musica.pausar(document.hidden));

async function arrancar() {
  // ---------- carga ----------
  const gestor = new THREE.LoadingManager();
  const tex = new THREE.TextureLoader(gestor), img = new THREE.ImageLoader(gestor), datos = new THREE.FileLoader(gestor);
  let hechas = 0, total = 0;
  const paso = p => { total++; return p.then(x => { hechas++; $('carga').querySelector('b').style.width = (hechas / total) * 92 + '%'; return x; }); };
  const textura = (f, { srgb, rep } = {}) => paso(tex.loadAsync('img/' + f).then(t => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
    t.anisotropy = 8;
    return t;
  }));
  const fuentes = Promise.race([
    Promise.all([document.fonts.load('400 80px "Playwrite ES"', 'Allende'), document.fonts.load('300 20px "Playwrite ES"', 'Allende')]),
    new Promise(r => setTimeout(r, 3500)),
  ]).catch(() => {});
  const [salon, luzImg, foto, suelo, sueloN, sueloR, saten, puntoN, candJson, ...cm] = await Promise.all([
    textura('salon.jpg', { srgb: true }), paso(img.loadAsync('img/luz.jpg')), paso(img.loadAsync('img/foto.jpg')),
    textura('suelo.jpg', { srgb: true, rep: [5, 5] }), textura('suelo_n.jpg', { rep: [5, 5] }), textura('suelo_r.jpg', { rep: [5, 5] }),
    textura('saten_n.jpg', { rep: [1.4, 1.4] }), textura('punto_n.jpg', { rep: [5, 5] }),
    paso(datos.loadAsync('img/candelabros.json')),
    ...['tres', 'una', 'vela'].flatMap(n => [textura(n + '_dif.jpg', { srgb: true }), textura(n + '_arm.jpg'), textura(n + '_nor.jpg')]),
    paso(fuentes),
  ]);

  // ---------- render ----------
  const renderer = new THREE.WebGLRenderer({ canvas: $('escena'), antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  let dpr = Math.min(devicePixelRatio, 2);
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

  // ---------- luz del salón real (HDRI codificado en log2 dentro de un JPG) ----------
  {
    const w = luzImg.width, h = luzImg.height;
    const px = lienzo(w, h, g => g.drawImage(luzImg, 0, 0)).getContext('2d').getImageData(0, 0, w, h).data;
    const tabla = new Uint16Array(256).map((_, i) => THREE.DataUtils.toHalfFloat(2 ** ((i / 255) * 16 - 8)));
    const uno = THREE.DataUtils.toHalfFloat(1), d = new Uint16Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4;
      d[b] = tabla[px[a]]; d[b + 1] = tabla[px[a + 1]]; d[b + 2] = tabla[px[a + 2]]; d[b + 3] = uno;
    }
    const eq = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
    eq.mapping = THREE.EquirectangularReflectionMapping;
    eq.minFilter = eq.magFilter = THREE.LinearFilter;
    eq.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer);
    escena.environment = pm.fromEquirectangular(eq).texture;
    escena.environmentIntensity = 1.25;
    escena.environmentRotation.y = 2.4;
    pm.dispose();
    eq.dispose();
  }

  // ---------- fondo desenfocado ----------
  const [u0, u1, v0, v1] = [1040 / 4096, 3300 / 4096, 280 / 2048, 1720 / 2048];
  const fondo = new THREE.Mesh(
    new THREE.SphereGeometry(20, 64, 40, u0 * Math.PI * 2, (u1 - u0) * Math.PI * 2, v0 * Math.PI, (v1 - v0) * Math.PI).scale(-1, 1, 1),
    new THREE.MeshBasicMaterial({ map: salon, color: new THREE.Color(1.45, 1.35, 1.25), depthWrite: false, side: THREE.DoubleSide }),
  );
  fondo.renderOrder = -5;
  escena.add(fondo);

  // ---------- suelo ----------
  const piso = new THREE.Mesh(new THREE.CircleGeometry(4.6, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
    map: suelo, normalMap: sueloN, roughnessMap: sueloR, color: 0x8a5a3c, roughness: 1, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, depthWrite: false, envMapIntensity: 0.55,
  }));
  piso.material.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.5, .95, roughnessFactor);')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= 1. - smoothstep(1.3, 3.6, length(vS - vec2(0., .6)));');
  };
  piso.receiveShadow = true;
  piso.renderOrder = -4;
  escena.add(piso);
  // sombras de contacto
  const manchaTex = texturaLienzo(lienzo(128, 128, (g, w) => {
    const r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(0.55, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  }));
  const mancha = (x, z, a, b, o = 0.8, y = 0.002) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(a, b).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: manchaTex, transparent: true, opacity: o, depthWrite: false }));
    m.position.set(x, y, z);
    m.renderOrder = -3;
    escena.add(m);
    return m;
  };
  mancha(0, 0.1, 2.3, 2.1, 0.75);
  mancha(CAJA.x, CAJA.z, 0.74, 0.74, 0.95, 0.003);

  // ---------- árbol, faldón, regalos ----------
  const arbol = crearArbol({ movil });
  escena.add(arbol.grupo);
  const caja = crearCaja({ nombre: 'Allende', saten });
  caja.grupo.position.copy(CAJA);
  caja.grupo.rotation.y = 0.2;
  escena.add(caja.grupo, crearRegalitos(saten));
  {
    const A = 220, R = 34, pos = [], col = [], uv = [], idx = [];
    const crudo = new THREE.Color(0xe9dcc6), rojo = new THREE.Color(0x8d0b19), c = new THREE.Color();
    for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
      const t = j / R, a = (i / A) * Math.PI * 2;
      const pl = 0.5 + 0.5 * Math.sin(a * 17 + 1.4 * Math.sin(a * 3));
      const r = 0.04 + 0.66 * t * (1 + 0.012 * Math.sin(a * 17 + 0.6));
      pos.push(Math.cos(a) * r, 0.008 + 0.045 * pl * t ** 1.3 * (1 - 0.25 * t) + 0.07 * (1 - t) ** 3, Math.sin(a) * r);
      uv.push(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
      c.copy(t > 0.9 ? rojo : crudo).multiplyScalar(mezcla(0.5, 1, pl) * mezcla(0.35, 1, t));
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const f = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, normalMap: puntoN, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.95, sheen: 0.6, sheenRoughness: 0.6, sheenColor: 0xffe8cc, side: THREE.DoubleSide }));
    f.castShadow = f.receiveShadow = true;
    escena.add(f);
  }

  // ---------- candelabros de latón (Poly Haven) ----------
  const llamas = [];
  let luzVelas;
  {
    const bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
    const mat = {};
    [['02', 0], ['01', 3], ['candles', 6]].forEach(([n, i]) => {
      const [map, arm, nor] = cm.slice(i, i + 3);
      for (const t of [map, arm, nor]) t.flipY = false, t.needsUpdate = true;
      mat[n] = new THREE.MeshStandardMaterial({ map, normalMap: nor, roughnessMap: arm, metalnessMap: arm, metalness: n === 'candles' ? 0 : 1, roughness: n === 'candles' ? 0.6 : 0.8, envMapIntensity: 1.5 });
      if (n === 'candles') { mat[n].emissive.set(0xff8a30); mat[n].emissiveIntensity = 0.06; }
    });
    const gota = new THREE.LatheGeometry(Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      return new THREE.Vector2(0.0042 * Math.sin(Math.PI * t ** 0.62) * (1 - t * 0.25), t * 0.027);
    }), 14);
    const cg = [];
    for (let i = 0; i < gota.attributes.position.count; i++) { const t = gota.attributes.position.getY(i) / 0.027; cg.push(mezcla(1.2, 9, t ** 0.5), mezcla(0.5, 4.8, t ** 0.6), mezcla(0.5, 1.3, t)); }
    gota.setAttribute('color', new THREE.Float32BufferAttribute(cg, 3));
    const matLlama = new THREE.MeshBasicMaterial({ vertexColors: true });
    const piezas = JSON.parse(candJson);
    const poner = (modelo, x, z, giro, k = 1) => {
      const g = new THREE.Group();
      for (const p of piezas.filter(p => p.modelo === modelo)) {
        if (p.centros) {
          for (const [cx, cy, cz] of p.centros) {
            const l = new THREE.Mesh(gota, matLlama);
            l.position.set(cx, cy, cz);
            const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo(), color: 0xff9a3c, opacity: 0.55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
            h.position.set(cx, cy + 0.012, cz);
            h.scale.setScalar(0.17);
            llamas.push([l, h, llamas.length * 2.1]);
            g.add(l, h);
          }
          continue;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin(p.pos)), 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(bin(p.nor)), 3, true));
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin(p.uv)), 2));
        geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bin(p.idx)), 1));
        const m = new THREE.Mesh(geo, mat[p.material]);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
      g.position.set(x, 0, z);
      g.rotation.y = giro;
      g.scale.setScalar(k);
      escena.add(g);
      mancha(x, z, 0.2 * k, 0.2 * k, 0.9, 0.003);
    };
    poner('tres', 0.6, 0.98, -0.35, 1.15);
    poner('una', 0.47, 1.24, 0, 0.8);
    luzVelas = new THREE.PointLight(0xff9238, 0.35, 2.2, 1.8);
    luzVelas.position.set(0.58, 0.52, 1.08);
    escena.add(luzVelas);
  }

  // ---------- luces ----------
  const clave = new THREE.SpotLight(0xffd3a1, 19, 12, 0.42, 0.9, 1.7);
  clave.position.set(-2.1, 3.3, 4.2);
  clave.target.position.set(0, 0.75, 0.4);
  clave.castShadow = true;
  clave.shadow.mapSize.setScalar(movil ? 1024 : 2048);
  clave.shadow.camera.near = 2;
  clave.shadow.camera.far = 9;
  clave.shadow.radius = 5;
  clave.shadow.bias = -0.0006;
  clave.shadow.normalBias = 0.012;
  const contra = new THREE.DirectionalLight(0x9db8ff, 0.55);
  contra.position.set(2.6, 2.4, -3);
  const delArbol = new THREE.PointLight(0xffa24d, 0, 3.2, 1.7);
  delArbol.position.set(0, 0.95, 0.72);
  escena.add(clave, clave.target, contra, delArbol);

  // ---------- la foto, impresa en papel con borde blanco ----------
  const AN = 0.3, AL = 0.418;
  const impresa = new THREE.Group();
  {
    const cara = lienzo(1200, 1672, (g, w, h) => {
      g.fillStyle = '#fbf6ec';
      g.fillRect(0, 0, w, h);
      const m = 52, fw = w - 2 * m, fh = (fw * 4) / 3, e = Math.max(fw / foto.width, fh / foto.height);
      g.save();
      g.beginPath(); g.rect(m, m, fw, fh); g.clip();
      g.drawImage(foto, m + (fw - foto.width * e) / 2, m + (fh - foto.height * e) / 2, foto.width * e, foto.height * e);
      g.restore();
      g.fillStyle = '#7d0c18';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '400 58px "Playwrite ES", cursive';
      g.fillText('Diciembre 2026', w / 2, m + fh + (h - m - fh) / 2 - 2);
    });
    const dorso = lienzo(600, 836, (g, w, h) => {
      g.fillStyle = '#f3e8d3'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#7d0c18'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '400 64px "Playwrite ES", cursive';
      g.fillText('Para Allende', w / 2, h / 2);
    });
    const geo = new THREE.PlaneGeometry(AN, AL, 24, 1);
    const matF = new THREE.MeshBasicMaterial({ map: texturaLienzo(cara), toneMapped: false });
    const matD = new THREE.MeshBasicMaterial({ map: texturaLienzo(dorso), toneMapped: false });
    const a = new THREE.Mesh(geo, matF), b = new THREE.Mesh(geo.clone().rotateY(Math.PI), matD);
    impresa.add(a, b);
    impresa.userData = { geo: [a.geometry, b.geometry], mats: [matF, matD] };
    impresa.traverse(o => o.layers.set(1));
    impresa.visible = false;
    escena.add(impresa);
    // copias invisibles de la caja que tapan la foto mientras está dentro
    const tapaVista = new THREE.MeshBasicMaterial({ colorWrite: false });
    for (const p of caja.paredes) {
      const o = new THREE.Mesh(p.geometry, tapaVista);
      o.position.copy(p.position);
      o.layers.set(1);
      o.renderOrder = -10;
      caja.grupo.add(o);
    }
  }
  function curvar(k) {
    for (const g of impresa.userData.geo) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, -k * p.getX(i) ** 2);
      p.needsUpdate = true;
    }
  }

  // ---------- acabado: resplandor, desenfoque, viñeta y grano ----------
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const comp = new EffectComposer(renderer, rt);
  comp.addPass(new RenderPass(escena, camara));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.62, 1.0);
  comp.addPass(bloom);
  const borroso = [V(1, 0, 0), V(0, 1, 0)].map(d => {
    const p = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uD: { value: new THREE.Vector2() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uD; varying vec2 vUv;
        void main(){ vec4 c = vec4(0.); float s = 0.; for (int i = -8; i <= 8; i++) { float f = float(i) / 8.; float w = exp(-f * f * 2.6); c += w * min(texture2D(tDiffuse, vUv + uD * f), vec4(12.)); s += w; } gl_FragColor = c / s; }`,
    });
    p.dir = d;
    p.enabled = false;
    comp.addPass(p);
    return p;
  });
  // silueta del regalo, para dibujar el contorno dorado que invita a tocarlo
  const silueta = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
  const blanco = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
  let siluetaLista = false;
  caja.grupo.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.layers.isEnabled(0)) o.layers.enable(2); });
  function dibujarSilueta() {
    camara.layers.set(2);
    escena.overrideMaterial = blanco;
    renderer.setRenderTarget(silueta);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(escena, camara);
    renderer.setRenderTarget(null);
    escena.overrideMaterial = null;
    siluetaLista = true;
  }
  const final = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uLuz: { value: 1 }, uT: { value: 0 }, uA: { value: 1 }, tS: { value: null }, uG: { value: 0 }, uPx: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tDiffuse, tS; uniform float uLuz, uT, uA, uG; uniform vec2 uPx; varying vec2 vUv;
      float az(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uT) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        if (uG > .001) {
          float m = texture2D(tS, vUv).r, linea = 0., halo = 0.;
          float g1 = az(gl_FragCoord.xy), g2 = .75 + .5 * az(gl_FragCoord.yx + 3.);
          for (int i = 0; i < 12; i++) {
            float a = (float(i) + g1) * .5236;
            vec2 d = vec2(cos(a), sin(a)) * uPx;
            linea = max(linea, texture2D(tS, vUv + d * 1.5).r);
            halo += texture2D(tS, vUv + d * 6. * g2).r * .4 + texture2D(tS, vUv + d * 13. * g2).r * .32 + texture2D(tS, vUv + d * 23. * g2).r * .28;
          }
          halo /= 12.;
          c += (1. - m) * uG * (vec3(1.5, .92, .4) * linea * .8 + vec3(1., .5, .16) * halo * halo * 2.4);
        }
        vec2 q = (vUv - vec2(.5, .47)) * vec2(mix(1., uA, .5), 1.);
        c *= mix(1., smoothstep(.95, .22, length(q)), .62);
        c *= uLuz * (1. + (az(gl_FragCoord.xy) - .5) * .05);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  comp.addPass(final);
  comp.addPass(new OutputPass());

  // ---------- encuadres ----------
  const lejos = { p: V(0, 0, 0), m: V(0, 0, 0) }, cerca = { p: V(0, 0, 0), m: V(0, 0, 0) };
  let W = 0, H = 0;
  function encuadrar() {
    W = innerWidth; H = innerHeight;
    const a = W / H, alto = a < 1;
    camara.aspect = a;
    camara.fov = alto ? 33 : 30;
    camara.updateProjectionMatrix();
    const tg = Math.tan((camara.fov * Math.PI) / 360);
    const d = Math.max(2.84 / 2 / tg, (alto ? 1.78 : 2.1) / 2 / (tg * a));
    const visible = 2 * d * tg;
    // en vertical sobra altura: el árbol baja un poco y deja sitio al título
    const cy = alto ? 1.1 + Math.min(0.1, (visible - 2.72) * 0.1) : 1.07;
    lejos.m.set(0, cy, 0.5);
    lejos.p.set(0, cy + 0.22, 0.5 + d);
    const dc = Math.max(1.05 / 2 / tg, 0.86 / 2 / (tg * a));
    cerca.m.set(0, 0.47, CAJA.z);
    cerca.p.set(0, 0.47 + dc * 0.42, CAJA.z + dc * 0.9);
    // el fondo: chimenea y luces a la vista en cada formato
    fondo.rotation.y = (alto ? 2690 : 2180) / 4096 * Math.PI * 2 - Math.PI * 1.5;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    comp.setPixelRatio(dpr);
    comp.setSize(W, H);
    final.uniforms.uA.value = a;
    silueta.setSize(Math.round(W * dpr), Math.round(H * dpr));
    final.uniforms.tS.value = silueta.texture;
    final.uniforms.uPx.value.set(1 / W, 1 / H);
    siluetaLista = false;
    // botón invisible justo encima del regalo
    camara.position.copy(lejos.p);
    camara.lookAt(lejos.m);
    camara.updateMatrixWorld();
    const q = V(0, 0, 0), b = [1e9, 1e9, -1e9, -1e9];
    for (const x of [-0.23, 0.23]) for (const y of [0, 0.5]) for (const z of [0.82, 1.28]) {
      q.set(x, y, z).project(camara);
      const px = (q.x + 1) / 2 * W, py = (1 - q.y) / 2 * H;
      b[0] = Math.min(b[0], px); b[1] = Math.min(b[1], py); b[2] = Math.max(b[2], px); b[3] = Math.max(b[3], py);
    }
    const mg = 14;
    Object.assign($('abrir').style, { left: b[0] - mg + 'px', top: b[1] - mg + 'px', width: b[2] - b[0] + 2 * mg + 'px', height: b[3] - b[1] + 2 * mg + 'px' });
  }
  addEventListener('resize', encuadrar);
  encuadrar();

  // ---------- línea de tiempo ----------
  let T = -1, abierta = false, cerrando = false, forzado = null, sombra = 2;
  const pos = V(0, 0, 0), mira = V(0, 0, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), pf = V(0, 0, 0), eu = new THREE.Euler();

  function posar(t, reloj) {
    const s = Math.max(0, T);
    // cámara: se acerca, y al salir la foto retrocede un poco
    const z = tramo(s, 0, 2.1, entraSale), atras = tramo(s, 3.5, 5.6, entraSale) * 0.32;
    pos.lerpVectors(lejos.p, cerca.p, z - atras);
    mira.lerpVectors(lejos.m, cerca.m, z - atras);
    camara.position.copy(pos);
    camara.lookAt(mira);
    camara.updateMatrixWorld();

    // la caja tiembla antes de abrirse
    const nervio = tramo(s, 0.9, 1.7) * (1 - tramo(s, 1.95, 2.1));
    caja.grupo.rotation.z = Math.sin(s * 46) * 0.011 * nervio;
    caja.grupo.position.y = Math.abs(Math.sin(s * 23)) * 0.007 * nervio;

    // tapa: sube, se ladea y se posa en el suelo a la izquierda
    const sube = tramo(s, 1.95, 2.75, salida), cae = tramo(s, 2.6, 3.7, entraSale);
    const rebote = s > 3.7 ? Math.exp(-(s - 3.7) * 7) * Math.abs(Math.sin((s - 3.7) * 13)) * 0.02 : 0;
    const y0 = MEDIDAS.alto - 0.058 + 0.006 * nervio * Math.abs(Math.sin(s * 31));
    caja.tapa.position.set(-0.55 * suave(cae), mezcla(y0 + 0.4 * sube, 0.004, cae ** 1.5) + rebote, 0.2 * cae);
    caja.tapa.rotation.set(-0.3 * sube * (1 - cae), 0.5 * cae, 0.42 * Math.sin(Math.PI * limitar(sube * 0.5 + cae * 0.5)) * (1 - cae * 0.6) * (cae < 1 ? 1 : 0));
    if (cae >= 1) caja.tapa.rotation.set(0, 0.5, 0);

    // luz de dentro
    const k = (0.22 * nervio + tramo(s, 1.95, 2.7)) * mezcla(1, 0.12, tramo(s, 4.0, 5.6));
    caja.brillar(k * (1 + 0.05 * Math.sin(reloj * 7)), reloj, s - 2.05, tramo(s, 2.1, 2.7));

    // foto
    impresa.visible = s > 2.2;
    if (impresa.visible) {
      const r = $('hueco').getBoundingClientRect();
      const D = 1.15, tg = Math.tan((camara.fov * Math.PI) / 360), porPx = (2 * D * tg) / H;
      pf.set((r.left + r.width / 2 - W / 2) * porPx, -(r.top + r.height / 2 - H / 2) * porPx, -D).applyMatrix4(camara.matrixWorld);
      const sale = tramo(s, 2.35, 4.0, entraSale), viene = tramo(s, 3.7, 5.3, entraSale);
      impresa.position.set(CAJA.x, mezcla(0.14, 0.62, sale), CAJA.z).lerp(pf, viene);
      eu.set(0, mezcla(-Math.PI * 1.75, 0, tramo(s, 2.35, 4.9, salida)), 0);
      qa.setFromEuler(eu);
      eu.set(0.022 * Math.sin(reloj * 0.8), 0.05 * Math.sin(reloj * 0.6), -0.02);
      qb.copy(camara.quaternion).multiply(new THREE.Quaternion().setFromEuler(eu));
      impresa.quaternion.slerpQuaternions(qa, qb, viene);
      impresa.scale.setScalar(mezcla(mezcla(0.52, 0.8, sale), (r.height * porPx) / AL, viene));
      curvar(mezcla(1.1, 0.18, viene));
      const b = mezcla(0.75, 1, viene);
      for (const m of impresa.userData.mats) m.color.setRGB(b, b * mezcla(0.84, 1, viene), b * mezcla(0.62, 1, viene));
    }

    // el salón se oscurece y se desenfoca para leer
    const lee = tramo(s, 4.1, 5.6);
    final.uniforms.uLuz.value = mezcla(1, 0.2, lee);
    borroso.forEach(p => {
      p.enabled = lee > 0.01;
      p.uniforms.uD.value.set(p.dir.x / W, p.dir.y / H).multiplyScalar(lee * Math.min(W, H) * 0.02);
    });
    if (T > 1.9 && T < 4.2) sombra = Math.max(sombra, 1);
  }

  const inicio = performance.now();
  let antes = inicio, encendido = calma ? 1 : 0, cuadros = 0, suma = 0;
  function cuadro(ahora) {
    const dt = Math.min(0.1, (ahora - antes) / 1000), real = ahora - antes;
    antes = ahora;
    const reloj = calma ? 1 : (ahora - inicio) / 1000;
    encendido = Math.min(1, encendido + dt / 2.6);
    if (abierta && T < 60) T += dt;
    if (abierta && !cerrando && T > 5.1) {
      $('tarjeta').classList.add('leer');
      $('texto').classList.add('ver');
    }
    if (forzado !== null) { T = forzado; encendido = 1; }
    arbol.actualizar(reloj, encendido);
    delArbol.intensity = 0.5 * encendido;
    luzVelas.intensity = 0.5 * (1 + 0.08 * Math.sin(reloj * 11) + 0.06 * Math.sin(reloj * 17.3));
    for (const [l, h, f] of llamas) {
      const v = 1 + 0.09 * Math.sin(reloj * 9 + f) + 0.05 * Math.sin(reloj * 23 + f * 3);
      l.scale.set(1, v, 1);
      l.rotation.z = 0.05 * Math.sin(reloj * 3.1 + f);
      h.material.opacity = 0.5 * v;
    }
    posar(dt, reloj);
    if (sombra > 0) { renderer.shadowMap.needsUpdate = true; sombra--; }
    final.uniforms.uT.value = (reloj * 7.31) % 10;
    // contorno: late despacio y se apaga al tocar
    const guia = tramo(encendido, 0.8, 1) * (1 - tramo(Math.max(0, T), 0, 0.7));
    if (guia > 0 && (!siluetaLista || T > 0)) dibujarSilueta();
    if (guia <= 0) siluetaLista = false;
    final.uniforms.uG.value = guia * (0.72 + 0.28 * Math.sin(reloj * 2.3));
    camara.layers.set(0);
    comp.render(dt);
    if (impresa.visible) {
      renderer.setRenderTarget(null);
      renderer.clearDepth();
      camara.layers.set(1);
      renderer.render(escena, camara);
    }
    // si el móvil va justo, baja la resolución en vez de ir a tirones
    if (real < 400 && forzado === null) { cuadros++; suma += real; }
    if (cuadros === 45) {
      const media = suma / cuadros;
      if (media > 26 && dpr > 1) { dpr = Math.max(1, dpr * (media > 45 ? 0.6 : 0.78)); encuadrar(); }
      cuadros = suma = 0;
    }
  }

  // ---------- abrir y volver a empezar ----------
  abrirRegalo = () => {
    if (abierta) return;
    cerrando = false;
    abierta = true;
    T = calma ? FIN : 0;
    musica.empezar();
    document.body.classList.add('abierto');
    $('portada').classList.add('fuera');
    $('tarjeta').hidden = false;
    $('tarjeta').scrollTop = 0;
  };
  cerrarRegalo = () => {
    cerrando = true;
    $('escena').style.transition = 'opacity .5s';
    $('escena').style.opacity = 0;
    $('texto').classList.remove('ver');
    $('tarjeta').classList.remove('leer');
    setTimeout(() => {
      abierta = false;
      T = -1;
      sombra = 2;
      $('tarjeta').hidden = true;
      $('portada').classList.remove('fuera');
      document.body.classList.remove('abierto');
      $('escena').style.opacity = 1;
      $('abrir').focus({ preventScroll: true });
    }, 520);
  };

  await renderer.compileAsync(escena, camara);
  cuadro(performance.now());
  $('carga').querySelector('b').style.width = '100%';
  document.body.classList.remove('cargando');
  antes = performance.now();
  renderer.setAnimationLoop(cuadro);
  // para revisar un instante concreto desde la consola: regalo.ir(3.2), regalo.ir(null)
  window.regalo = { ir: t => { forzado = t; sombra = 2; renderer.setAnimationLoop(t === null ? cuadro : null); if (t !== null) for (let i = 0; i < 2; i++) cuadro(performance.now()); }, info: () => { let n = 0; arbol.grupo.traverse(o => { if (o.isInstancedMesh) n += (o.geometry.index || o.geometry.attributes.position).count / 3 * o.count; }); return { triangulos: n, dpr }; } };
}
