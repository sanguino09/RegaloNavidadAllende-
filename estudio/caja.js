// La caja de regalo: papel marfil con estrellas de pan de oro, cinta y lazo de saten,
// tapa que se abre, luz que sale de dentro y chispas doradas.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { azar, lienzo, texturaLienzo, brillo, mezcla, limitar } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const MEDIDAS = { lado: 0.4, alto: 0.29, tapa: 0.075, cinta: 0.058 };

// ---- papeles ----
function estrella(g, x, y, r, giro) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = giro + (i * Math.PI) / 4, q = i % 2 ? r * 0.36 : r;
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
  g.fill();
}
function papel(base, foil, semilla) {
  const N = 1024;
  const pinta = (g, fondo, dibujo) => {
    const rnd = azar(semilla);
    g.fillStyle = fondo;
    g.fillRect(0, 0, N, N);
    g.fillStyle = dibujo;
    const c = N / 8;
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const x = (i + 0.5 + (j % 2 ? 0.5 : 0)) * c, y = (j + 0.5) * c;
        const grande = (i + j) % 2 === 0;
        const r = grande ? 25 + 5 * rnd() : 10 + 3 * rnd(), a = rnd() * 0.5;
        for (const dx of [0, -N]) estrella(g, x + dx, y, r, a);
        if (grande) for (let k = 0; k < 3; k++) {
          const b = rnd() * 6.28, d = 38 + rnd() * 16;
          g.beginPath();
          g.arc(x + Math.cos(b) * d, y + Math.sin(b) * d, 2.6, 0, 7);
          g.fill();
        }
      }
    }
  };
  const color = texturaLienzo(lienzo(N, N, g => pinta(g, base, foil)), { repetir: true });
  // canal verde: rugosidad, canal azul: metal
  const mr = texturaLienzo(lienzo(N, N, g => pinta(g, 'rgb(0,140,0)', 'rgb(0,66,255)')), { srgb: false, repetir: true });
  return new THREE.MeshPhysicalMaterial({
    map: color, roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1,
    clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 1.2,
  });
}

// caja redondeada con UV en metros, para que el dibujo no se estire
function bloque(x, y, z, r = 0.004, escala = 2.4) {
  const g = new RoundedBoxGeometry(x, y, z, 3, r);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const a = ay > ax && ay > az ? [p.getX(i), p.getZ(i)] : ax > az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv.setXY(i, a[0] * escala + 0.31, a[1] * escala + 0.17);
  }
  return g;
}

// ---- cinta barrida por una curva ----
// f(u): centro; w(u): dirección del ancho; ancho(u); pliegue(u, v): desplazamiento normal; corte(v): final en V
function cinta({ f, w, ancho, pliegue = () => 0, corte = () => 1, nu = 64, nv = 14 }) {
  const pos = [], uv = [], idx = [];
  const e = 1e-3;
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const v = j / nv - 0.5;
      const u = limitar((i / nu) * corte(v * 2), 0, 1);
      const p = f(u), t = f(Math.min(1, u + e)).sub(f(Math.max(0, u - e))).normalize();
      const l = w(u).clone().normalize();
      const n = l.clone().cross(t).normalize();
      p.addScaledVector(l, v * ancho(u)).addScaledVector(n, pliegue(u, v));
      pos.push(p.x, p.y, p.z);
      uv.push(u * 4, v + 0.5);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function crearLazo(saten, escala = 1) {
  const lazo = new THREE.Group();
  const W = 0.062;
  const mete = g => {
    const m = new THREE.Mesh(g, saten);
    m.castShadow = m.receiveShadow = true;
    lazo.add(m);
  };
  // lazadas: dos grandes, dos medianas y tres pequeñas arriba
  const lazadas = [
    [0.05, 0.185, 0.062, 0.3, 1], [Math.PI - 0.08, 0.18, 0.06, 0.3, 1],
    [1.05, 0.135, 0.05, 0.42, 0.95], [Math.PI - 1.0, 0.135, 0.05, 0.42, 0.95],
    [-1.1, 0.125, 0.048, 0.36, 0.95], [Math.PI + 1.15, 0.125, 0.048, 0.36, 0.95],
    [0.55, 0.105, 0.044, 0.95, 0.85], [Math.PI - 0.6, 0.105, 0.044, 0.95, 0.85], [-Math.PI / 2, 0.095, 0.042, 0.9, 0.85],
  ];
  lazadas.forEach(([az, L, H, elev, an], k) => {
    const d = V(Math.cos(az) * Math.cos(elev), Math.sin(elev), -Math.sin(az) * Math.cos(elev));
    const lat = V(Math.sin(az), 0, Math.cos(az));
    const up = lat.clone().cross(d).normalize();
    if (up.y < 0) up.negate();
    const ext = u => (1 - Math.cos(2 * Math.PI * u)) / 2;
    mete(cinta({
      f: u => {
        const x = ext(u);
        return d.clone().multiplyScalar(L * x ** 0.86).addScaledVector(up, H * Math.sin(2 * Math.PI * u) * Math.sqrt(x) * 1.05).add(V(0, 0.014, 0));
      },
      w: () => lat,
      ancho: u => W * an * mezcla(0.34, 1.08, THREE.MathUtils.smoothstep(ext(u), 0.0, 0.55)),
      pliegue: (u, v) => {
        const c = (1 - ext(u)) ** 2;
        return 0.0065 * c * Math.sin(v * 17 + k) + 0.004 * Math.cos(v * Math.PI) * ext(u) + 0.0016 * Math.sin(u * 19 + v * 6 + k);
      },
      nu: 72,
    }));
  });
  // nudo
  mete(cinta({
    f: u => V(0.0, 0.026 + 0.027 * Math.sin(u * 2 * Math.PI), 0.026 * Math.cos(u * 2 * Math.PI)),
    w: () => V(1, 0, 0),
    ancho: u => 0.05 + 0.004 * Math.sin(u * 12),
    pliegue: (u, v) => -(0.006 * Math.cos(v * Math.PI) + 0.0022 * Math.sin(v * 22 + u * 5)),
    nu: 48,
  }));
  // cabos que caen por la tapa
  const h = MEDIDAS.lado / 2 + 0.012;
  const cabo = (puntos, lados, k) => {
    const c = new THREE.CatmullRomCurve3(puntos.map(p => V(...p)), false, 'centripetal');
    mete(cinta({
      f: u => c.getPoint(u),
      w: u => lados(u),
      ancho: u => W * 0.92 * mezcla(0.4, 1, THREE.MathUtils.smoothstep(u, 0, 0.22)),
      pliegue: (u, v) => 0.005 * (1 - u) ** 4 * Math.sin(v * 17) + 0.003 * Math.sin(u * 15 + k + v * 2),
      corte: v => 1 - 0.09 * (1 - Math.abs(v)),
      nu: 80,
    }));
  };
  cabo([[0.01, 0.016, 0.01], [0.07, 0.02, 0.085], [0.105, 0.009, 0.15], [0.118, 0.006, h - 0.012], [0.124, -0.03, h + 0.008], [0.13, -0.085, h + 0.012], [0.137, -0.135, h + 0.022]],
    u => V(1, 0.05, mezcla(-0.55, 0.05, THREE.MathUtils.smoothstep(u, 0.2, 0.6))), 0);
  cabo([[-0.01, 0.016, 0.01], [-0.08, 0.021, 0.075], [-0.12, 0.01, 0.14], [-0.137, 0.006, h - 0.012], [-0.145, -0.02, h + 0.008], [-0.152, -0.06, h + 0.012], [-0.158, -0.1, h + 0.02]],
    u => V(1, -0.05, mezcla(0.6, -0.05, THREE.MathUtils.smoothstep(u, 0.2, 0.6))), 2);
  lazo.scale.setScalar(escala);
  return lazo;
}

function materialSaten(color, normal) {
  return new THREE.MeshPhysicalMaterial({
    color, side: THREE.DoubleSide, roughness: 0.36, metalness: 0,
    normalMap: normal, normalScale: new THREE.Vector2(0.35, 0.35),
    sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffc0a0), 0.45),
    envMapIntensity: 1.5,
  });
}

// etiqueta con su nombre
function etiqueta(nombre) {
  const c = lienzo(768, 420, (g, w, h) => {
    g.fillStyle = '#f6ead6';
    g.beginPath();
    g.moveTo(90, 14); g.lineTo(w - 14, 14); g.lineTo(w - 14, h - 14); g.lineTo(90, h - 14); g.lineTo(14, h - 104); g.lineTo(14, 104);
    g.closePath(); g.fill();
    g.strokeStyle = '#b98a3c'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#7d0c18';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let t = 150;
    do g.font = `400 ${t}px "Playwrite ES", cursive`; while (g.measureText(nombre).width > 540 && (t -= 4));
    g.fillText(nombre, w / 2 + 34, h / 2 + 4);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(62, h / 2, 17, 0, 7); g.fill();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.07, 8, 1), new THREE.MeshStandardMaterial({
    map: texturaLienzo(c), roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.5,
  }));
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.35 * p.getX(i) ** 2);
  m.geometry.computeVertexNormals();
  m.castShadow = true;
  return m;
}

export function crearCaja({ nombre, saten }) {
  const { lado: S, alto: H, tapa: T, cinta: C } = MEDIDAS;
  const grupo = new THREE.Group();
  const marfil = papel('#efe3cd', '#d6a24a', 7);
  const rojo = materialSaten(0xa30d1c, saten);
  const dentro = new THREE.MeshStandardMaterial({ color: 0xd9a55a, roughness: 0.7, emissive: 0xff9d3c, emissiveIntensity: 0 });
  const e = 0.008;
  const pon = (g, m, x, y, z, padre = grupo) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    padre.add(o);
    return o;
  };
  // cuerpo hueco
  const s = S - 0.012;
  const paredes = [];
  for (const [x, z, a] of [[0, s / 2, 0], [0, -s / 2, 0], [s / 2, 0, 1], [-s / 2, 0, 1]]) {
    paredes.push(pon(a ? bloque(e, H, s) : bloque(s + e, H, e), marfil, x, H / 2, z));
    const k = 1 - (e + 0.001) / (s / 2);
    pon(a ? new THREE.BoxGeometry(0.001, H - 0.01, s - e) : new THREE.BoxGeometry(s - e, H - 0.01, 0.001), dentro, x * k, H / 2, z * k).castShadow = false;
    pon(a ? bloque(0.003, H, C, 0.0014) : bloque(C, H, 0.003, 0.0014), rojo, x * (1 + (e / 2 + 0.001) / (s / 2)), H / 2, z * (1 + (e / 2 + 0.001) / (s / 2)));
  }
  pon(new THREE.BoxGeometry(s, 0.008, s), dentro, 0, 0.006, 0);

  // tapa, con el lazo encima
  const tapa = new THREE.Group();
  grupo.add(tapa);
  pon(bloque(S, 0.012, S, 0.004), marfil, 0, T - 0.006, 0, tapa);
  for (const [x, z, a] of [[0, 1, 0], [0, -1, 0], [1, 0, 1], [-1, 0, 1]]) {
    const d = S / 2 - 0.004;
    pon(a ? bloque(0.008, T, S) : bloque(S, T, 0.008), marfil, x * d, T / 2, z * d, tapa);
    pon(a ? bloque(0.003, T + 0.002, C, 0.0014) : bloque(C, T + 0.002, 0.003, 0.0014), rojo, x * (S / 2 + 0.001), T / 2 + 0.0008, z * (S / 2 + 0.001), tapa);
  }
  pon(bloque(S + 0.004, 0.003, C, 0.0014), rojo, 0, T + 0.001, 0, tapa);
  pon(bloque(C, 0.003, S + 0.004, 0.0014), rojo, 0, T + 0.0016, 0, tapa);
  const lazo = crearLazo(rojo);
  lazo.position.y = T + 0.002;
  tapa.add(lazo);
  const tarjeta = etiqueta(nombre);
  tarjeta.position.set(0.118, 0.012, S / 2 + 0.022);
  tarjeta.rotation.set(-0.06, 0.05, -0.16);
  tarjeta.position.set(-0.115, -0.045, S / 2 + 0.014);
  tapa.add(tarjeta);

  // ---- luz interior ----
  const luz = new THREE.PointLight(0xffb060, 0, 4, 1.6);
  luz.position.set(0, H * 0.75, 0);
  grupo.add(luz);
  const rayos = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, S * 0.47, 1.5, 48, 1, true).translate(0, 0.75, 0),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uK: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vN, vE;
        void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vE = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vN, vE; uniform float uT, uK;
        void main(){
          float a = vUv.x * 6.2832;
          float r = .5 + .5 * sin(a * 7. + uT * .5) * sin(a * 11. - uT * .35 + 1.) ;
          float borde = pow(abs(dot(normalize(vN), normalize(vE))), 1.6);
          float alto = pow(1. - vUv.y, 2.2);
          gl_FragColor = vec4(vec3(1., .62, .26) * (.25 + r) * borde * alto * uK, 1.);
        }`,
    }),
  );
  rayos.position.y = H * 0.9;
  rayos.visible = false;
  grupo.add(rayos);
  const nube = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo(), color: 0xffa648, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  nube.position.y = H + 0.04;
  nube.scale.set(1.1, 0.8, 1);
  grupo.add(nube);

  // ---- chispas y confeti: trayectorias cerradas en función del tiempo ----
  const rnd = azar(99);
  const N = 420;
  const chispas = Array.from({ length: N }, () => {
    const a = rnd() * 6.283, v = 0.12 + 0.5 * rnd() ** 1.4;
    return { a, v, sube: 0.7 + 1.5 * rnd(), t0: rnd() ** 1.6 * 2.6, vida: 1.6 + 1.6 * rnd(), g: rnd() * 6.28, s: rnd() };
  });
  const gc = new THREE.BufferGeometry();
  gc.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  gc.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const puntos = new THREE.Points(gc, new THREE.PointsMaterial({ size: 0.028, map: brillo(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  puntos.frustumCulled = false;
  puntos.visible = false;
  grupo.add(puntos);

  const M = 130;
  const confeti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.0125, 0.0125), new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.22, side: THREE.DoubleSide, envMapIntensity: 2.2 }), M);
  const papelitos = Array.from({ length: M }, (_, i) => {
    confeti.setColorAt(i, new THREE.Color(['#e8b458', '#f4d8a0', '#b3172a', '#d99a3a'][i % 4]));
    const a = rnd() * 6.283, v = 0.15 + 0.55 * rnd();
    return { a, v, sube: 1.9 + 1.5 * rnd(), t0: rnd() * 0.5, ej: V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), g: 4 + 7 * rnd(), s: 0.6 + 0.8 * rnd() };
  });
  confeti.frustumCulled = false;
  confeti.visible = false;
  grupo.add(confeti);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0);

  return {
    grupo, tapa, paredes, luz, lazo,
    // k: intensidad de la luz interior; t: reloj; tc: segundos desde que se abre
    brillar(k, t, tc, abierta, chispa) {
      dentro.emissiveIntensity = 1.15 * k;
      luz.intensity = 0.7 * k * abierta;
      rayos.visible = nube.visible = k > 0.001;
      rayos.material.uniforms.uK.value = 0.6 * k;
      rayos.material.uniforms.uT.value = t;
      nube.material.opacity = 0.55 * k;
      puntos.visible = confeti.visible = tc > 0;
      if (tc <= 0) return;
      const P = gc.attributes.position, K = gc.attributes.color;
      chispas.forEach((c, i) => {
        const u = tc - c.t0, f = u / c.vida;
        if (f <= 0 || f >= 1) { K.setXYZ(i, 0, 0, 0); return; }
        const r = 0.1 + c.v * (1 - Math.exp(-u * 1.3));
        P.setXYZ(i, Math.cos(c.a + u * 0.4) * r, H + c.sube * (1 - Math.exp(-u * 1.1)) * 0.95, Math.sin(c.a + u * 0.4) * r);
        const b = Math.sin(Math.PI * f ** 0.6) * (0.55 + 0.45 * Math.sin(u * 9 + c.g)) * (0.5 + 1.8 * c.s) * chispa;
        K.setXYZ(i, 2.2 * b, 1.35 * b, 0.55 * b);
      });
      P.needsUpdate = K.needsUpdate = true;
      const aire = 1.5;
      papelitos.forEach((c, i) => {
        const u = Math.max(0, tc - c.t0);
        // subida con rozamiento y caída lenta hasta el suelo
        const y = H * 0.6 + (c.sube / aire) * (1 - Math.exp(-u * aire)) - 0.42 * Math.max(0, u - 0.4);
        const r = 0.05 + c.v * (1 - Math.exp(-u * 1.6)) + 0.03 * Math.sin(u * 3 + c.g);
        const suelo = 0.03;
        const quieto = y < suelo;
        p.set(Math.cos(c.a) * r, Math.max(suelo, y), Math.sin(c.a) * r);
        if (quieto) q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, c.g)); else q.setFromAxisAngle(c.ej, c.g * u);
        const dentroCaja = r < S * 0.52 && y < H;
        confeti.setMatrixAt(i, m.compose(p, q, V(1, 1, 1).multiplyScalar(u > 0 && !(quieto && dentroCaja) ? c.s : 0)));
      });
      confeti.instanceMatrix.needsUpdate = true;
    },
  };
}

// regalos de acompañamiento, medio escondidos bajo las ramas
export function crearRegalitos(saten) {
  const g = new THREE.Group();
  const lista = [
    { p: [-0.52, 0, 0.42], d: [0.34, 0.2, 0.26], r: 0.35, papel: ['#12372a', '#c79a4b', 3], cinta: 0xcf9f56 },
    { p: [0.53, 0, 0.36], d: [0.25, 0.3, 0.25], r: -0.4, papel: ['#6b0f1c', '#d9ab5c', 5], cinta: 0xe9d6b4 },
    { p: [-0.36, 0.2, 0.36], d: [0.19, 0.1, 0.16], r: 0.7, papel: ['#e9dcc4', '#a4152a', 11], cinta: 0x7d0c18 },
  ];
  for (const { p, d, r, papel: a, cinta: c } of lista) {
    const o = new THREE.Group(), mat = papel(...a), cin = materialSaten(c, saten);
    const add = (geo, m, y = d[1] / 2) => {
      const x = new THREE.Mesh(geo, m);
      x.position.y = y;
      x.castShadow = x.receiveShadow = true;
      o.add(x);
      return x;
    };
    add(bloque(...d, 0.006), mat);
    const w = 0.032;
    add(bloque(d[0] + 0.004, d[1] + 0.004, w, 0.002), cin);
    add(bloque(w, d[1] + 0.005, d[2] + 0.004, 0.002), cin);
    const l = crearLazo(cin, 0.52);
    l.children.slice(-2).forEach(x => l.remove(x));
    l.position.y = d[1] + 0.002;
    o.add(l);
    o.position.set(...p);
    o.rotation.y = r;
    g.add(o);
  }
  return g;
}
