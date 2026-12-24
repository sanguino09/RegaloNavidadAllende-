// El abeto: ramas con agujas de geometría real repartidas en verticilos,
// bolas de cristal, guirnalda dorada, luces y estrella.
import * as THREE from 'three';
import { azar, mezcla, brillo } from './util.js';

const ALTO = 2.12;      // altura de la guía, en metros
const BASE = 0.26;      // altura de las ramas más bajas
const RADIO = 0.8;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ARRIBA = V(0, 1, 0);

const radioEn = y => {
  const t = (y - BASE) / (ALTO - BASE);
  return RADIO * Math.max(0, 1 - t) ** 0.88;
};

// Una rama de longitud 1 a lo largo de +X, con ramillas y agujas
function crearRama(rnd, paso, ancho) {
  const pos = [], nor = [], col = [];
  const tri = (a, b, c, n, ca, cb, cc) => {
    for (const p of [a, b, c]) pos.push(p.x, p.y, p.z);
    for (let i = 0; i < 3; i++) nor.push(n.x, n.y, n.z);
    for (const c of [ca, cb, cc]) col.push(...c);
  };
  const madera = [0.16, 0.1, 0.05];
  const tallos = [];
  const eje = u => V(u, 0.05 * Math.sin(u * 2.4) - 0.1 * u * u, 0.03 * Math.sin(u * 5));
  tallos.push({ f: eje, largo: 1, grosor: 0.016 });
  const pares = 8;
  for (let i = 0; i < pares; i++) {
    for (const lado of [-1, 1]) {
      const u = 0.1 + 0.78 * (i + 0.5 * (lado > 0) + 0.3 * rnd()) / pares;
      const o = eje(u);
      const l = (1 - u) * 0.52 + 0.13 + 0.06 * rnd();
      const ang = lado * (0.85 + 0.2 * rnd());
      const sube = (rnd() - 0.35) * 0.35;
      const dir = V(Math.cos(ang), sube, Math.sin(ang)).normalize();
      tallos.push({
        f: t => V(
          o.x + dir.x * l * t + 0.12 * l * t * t,
          o.y + dir.y * l * t - 0.1 * l * t * t,
          o.z + dir.z * l * t - lado * 0.08 * l * t * t,
        ),
        largo: l, grosor: 0.009,
      });
    }
  }
  for (const { f, largo, grosor } of tallos) {
    // tallo: prisma triangular
    const tramos = Math.max(2, Math.round(largo * 5));
    for (let i = 0; i < tramos; i++) {
      const a = f(i / tramos), b = f((i + 1) / tramos);
      const d = b.clone().sub(a).normalize();
      const lat = d.clone().cross(ARRIBA).normalize();
      const ar = lat.clone().cross(d);
      for (let k = 0; k < 3; k++) {
        const c1 = (k / 3) * Math.PI * 2, c2 = ((k + 1) / 3) * Math.PI * 2;
        const e = c => lat.clone().multiplyScalar(Math.cos(c)).addScaledVector(ar, Math.sin(c));
        const n = e((c1 + c2) / 2);
        const g1 = grosor * (1 - 0.6 * i / tramos), g2 = grosor * (1 - 0.6 * (i + 1) / tramos);
        const p1 = a.clone().addScaledVector(e(c1), g1), p2 = a.clone().addScaledVector(e(c2), g1);
        const q1 = b.clone().addScaledVector(e(c1), g2), q2 = b.clone().addScaledVector(e(c2), g2);
        tri(p1, q1, q2, n, madera, madera, madera);
        tri(p1, q2, p2, n, madera, madera, madera);
      }
    }
    // agujas: más densas a los lados y por encima, peinadas hacia la punta
    const total = Math.round(largo / paso);
    for (let i = 0; i < total; i++) {
      const u = Math.min(1, (i + rnd()) / total);
      const p = f(u);
      const d = f(Math.min(1, u + 0.02)).sub(f(Math.max(0, u - 0.02))).normalize();
      const lat = d.clone().cross(ARRIBA).normalize();
      const ar = lat.clone().cross(d);
      const giro = (i % 2 ? 0 : Math.PI) + (rnd() - 0.5) * 2.3 + (i % 5 === 0 ? Math.PI / 2 : 0);
      const fuera = lat.multiplyScalar(Math.cos(giro)).addScaledVector(ar, Math.abs(Math.sin(giro)) * 0.9 - 0.12).normalize();
      const abre = mezcla(1.15, 0.42, u ** 2) + (rnd() - 0.5) * 0.25;
      const dir = d.clone().multiplyScalar(Math.cos(abre)).addScaledVector(fuera, Math.sin(abre)).normalize();
      const l = (0.074 + 0.02 * rnd()) * (1 - 0.3 * u);
      const w = dir.clone().cross(fuera).normalize().multiplyScalar(ancho);
      const plano = w.clone().normalize().cross(dir).normalize();
      if (plano.dot(fuera) < 0) plano.negate();
      const n = plano.lerp(fuera, 0.45).normalize();
      const punta = p.clone().addScaledVector(dir, l);
      const medio = p.clone().addScaledVector(dir, l * 0.45).addScaledVector(fuera, 0.004);
      const a = medio.clone().add(w), b = medio.clone().sub(w);
      const edad = 0.55 + 0.45 * u + (rnd() - 0.5) * 0.25;
      const c0 = [0.012 * edad, 0.05 * edad, 0.026 * edad];
      const c1 = [0.022 * edad, 0.1 * edad, 0.045 * edad];
      const c2 = [0.045 * edad, 0.155 * edad, 0.06 * edad];
      const n1 = n.clone().addScaledVector(w, 25 * 0.02 / ancho).normalize();
      const n2 = n.clone().addScaledVector(w, -25 * 0.02 / ancho).normalize();
      tri(p, a, punta, n1, c0, c1, c2);
      tri(p, punta, b, n2, c0, c2, c1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function crearArbol({ movil }) {
  const rnd = azar(2512);
  const grupo = new THREE.Group();
  const tiempo = { value: 0 }, encendido = { value: 0 };

  // ---- dónde va cada rama ----
  const ramas = [];   // {p, dir, rol, s, prof}
  const puntas = [];  // puntas exteriores, para luces y adornos
  const niveles = 19;
  let desfase = 0;
  const poner = (p, dir, s, prof) => {
    ramas.push({ p, dir: dir.clone().normalize(), rol: (rnd() - 0.5) * 0.7, s, prof });
    if (prof > 0.8) puntas.push(p.clone().addScaledVector(dir.clone().normalize(), s * 0.86));
  };
  for (let i = 0; i < niveles; i++) {
    const t = i / (niveles - 1);
    const y = mezcla(BASE + 0.05, ALTO - 0.16, t ** 0.94);
    const r = radioEn(y);
    const n = Math.round(mezcla(15, 5, t ** 0.8));
    desfase += 2.4;
    for (let k = 0; k < n; k++) {
      const a = desfase + (k / n) * Math.PI * 2 + (rnd() - 0.5) * 0.22;
      const largo = r * (0.92 + 0.16 * rnd());
      const cae = mezcla(-0.24, 0.75, t ** 1.6) + (rnd() - 0.5) * 0.12;
      const fuera = V(Math.cos(a), 0, Math.sin(a));
      const lat = V(-Math.sin(a), 0, Math.cos(a));
      const dir = fuera.clone().multiplyScalar(Math.cos(cae)).addScaledVector(ARRIBA, Math.sin(cae));
      const s = Math.min(0.42, 0.16 + largo * 0.42);
      const punto = d => dir.clone().multiplyScalar(d).add(V(0, y, 0));
      const alza = dir.clone().addScaledVector(ARRIBA, 0.16);
      poner(punto(Math.max(0, largo - s)), alza, s, 1);
      if (largo > 0.3) {
        for (const l of [-1, 1]) {
          poner(punto(largo * 0.5), dir.clone().addScaledVector(lat, l * (0.62 + 0.2 * rnd())), s * 0.86, 0.85);
        }
      }
      if (largo > 0.5) poner(punto(largo * 0.3), dir.clone().addScaledVector(ARRIBA, 0.35).addScaledVector(lat, rnd() - 0.5), s, 0.45);
    }
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    poner(V(0, ALTO - 0.27 + k * 0.022, 0), V(Math.cos(a) * 0.42, 1, Math.sin(a) * 0.42), 0.19, 0.7);
  }

  // ---- luces ----
  const luces = [];
  const candidatas = puntas.slice().sort(() => rnd() - 0.5);
  for (const p of candidatas) {
    if (luces.length >= 270) break;
    const q = p.clone();
    const rr = Math.hypot(q.x, q.z) || 1;
    const f = mezcla(0.8, 1.0, rnd());
    q.x *= f; q.z *= f; q.y += 0.012 + (1 - f) * 0.1;
    if (rr > 0.04 && luces.every(o => o.distanceToSquared(q) > 0.0052)) luces.push(q);
  }

  // ---- ramas instanciadas, con la luz de las bombillas cercanas ----
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, envMapIntensity: 0.9,
  });
  material.onBeforeCompile = s => {
    s.uniforms.uT = tiempo;
    s.uniforms.uOn = encendido;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 l0, l1, l2; attribute float prof;
        varying vec3 vP; varying vec4 vL0, vL1, vL2; varying float vProf;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vP = (instanceMatrix * vec4(transformed, 1.)).xyz;
        vL0 = l0; vL1 = l1; vL2 = l2;
        float ry = .8 * pow(max(0., 1. - (vP.y - .26) / 1.86), .88) + .03;
        vProf = clamp(length(vP.xz) / ry, 0., 1.1);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uT, uOn;
        varying vec3 vP; varying vec4 vL0, vL1, vL2; varying float vProf;
        float foco(vec4 l) {
          float d = distance(vP, l.xyz);
          float tit = .82 + .18 * sin(uT * (1.1 + fract(l.w * 7.)) + l.w * 40.);
          return tit * smoothstep(l.y * .36, l.y * .36 + .2, uOn) / (1. + d * d * 900.);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float oclusion = mix(.05, 1., smoothstep(.42, 1.02, vProf));
        diffuseColor.rgb *= oclusion;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float f = foco(vL0) + foco(vL1) + foco(vL2);
        totalEmissiveRadiance += (diffuseColor.rgb + .012) * vec3(1., .62, .27) * f * 6.;`);
  };
  // la cámara nunca ve la espalda del árbol: esas ramas no se dibujan
  const visibles = ramas.filter(r => r.p.z + r.dir.z * r.s > -0.2);
  const variantes = movil ? 2 : 3;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qr = new THREE.Quaternion();
  const X = V(1, 0, 0), c = new THREE.Color();
  for (let v = 0; v < variantes; v++) {
    const geo = crearRama(azar(70 + v), movil ? 0.021 : 0.0105, movil ? 0.0088 : 0.0056);
    const mias = visibles.filter((_, i) => i % variantes === v);
    const inst = new THREE.InstancedMesh(geo, material, mias.length);
    const L = [0, 1, 2].map(() => new Float32Array(mias.length * 4));
    mias.forEach((r, i) => {
      // base ortonormal con la rama mirando hacia arriba
      const lat = r.dir.clone().cross(ARRIBA);
      if (lat.lengthSq() < 1e-4) lat.set(0, 0, 1);
      lat.normalize();
      const ar = lat.clone().cross(r.dir);
      m.makeBasis(r.dir, ar, lat);
      q.setFromRotationMatrix(m).multiply(qr.setFromAxisAngle(X, r.rol));
      m.compose(r.p, q, V(r.s, r.s, r.s));
      inst.setMatrixAt(i, m);
      const k = 0.85 + 0.35 * rnd();
      inst.setColorAt(i, c.setRGB(k * (0.95 + 0.12 * rnd()), k, k * (0.92 + 0.2 * rnd())));
      const centro = r.p.clone().addScaledVector(r.dir, r.s * 0.6);
      const cerca = luces.map((l, j) => [l.distanceToSquared(centro), j]).sort((a, b) => a[0] - b[0]);
      L.forEach((arr, j) => {
        const [, id] = cerca[j];
        arr.set([luces[id].x, luces[id].y, luces[id].z, (id * 0.618) % 1], i * 4);
      });
    });
    L.forEach((arr, j) => geo.setAttribute('l' + j, new THREE.InstancedBufferAttribute(arr, 4)));
    inst.castShadow = inst.receiveShadow = true;
    inst.frustumCulled = false;
    grupo.add(inst);
  }

  // núcleo oscuro para que no se vea a través, y tronco
  const nucleo = new THREE.Mesh(
    new THREE.ConeGeometry(RADIO * 0.5, ALTO - BASE - 0.35, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x050a05, roughness: 1, envMapIntensity: 0.2 }),
  );
  nucleo.position.y = BASE + 0.12 + (ALTO - BASE - 0.35) / 2;
  const tronco = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.05, 1.2, 14),
    new THREE.MeshStandardMaterial({ color: 0x3a2415, roughness: 0.95 }),
  );
  tronco.position.y = 0.6;
  tronco.castShadow = true;
  grupo.add(nucleo, tronco);

  // ---- bombillas ----
  const bombilla = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 6, 5),
    new THREE.MeshBasicMaterial({ color: 0xffffff }), luces.length,
  );
  bombilla.frustumCulled = false;
  const halos = new THREE.BufferGeometry().setFromPoints(luces);
  const colHalo = new Float32Array(luces.length * 3);
  halos.setAttribute('color', new THREE.BufferAttribute(colHalo, 3));
  const matHalo = new THREE.PointsMaterial({
    size: 0.1, map: brillo(), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const puntosHalo = new THREE.Points(halos, matHalo);
  luces.forEach((p, i) => {
    m.compose(p, q.setFromAxisAngle(X, rnd() * 3), V(0.0055, 0.0085, 0.0055));
    bombilla.setMatrixAt(i, m);
    bombilla.setColorAt(i, c.setRGB(1, 1, 1));
  });
  grupo.add(bombilla, puntosHalo);

  // ---- bolas ----
  const bolas = [];
  const cabe = (p, r) => bolas.every(b => b.p.distanceTo(p) > (b.r + r) * 1.9);
  const sitios = puntas.slice().sort(() => rnd() - 0.5);
  for (const t of sitios) {
    if (bolas.length >= 92) break;
    if (t.y < BASE + 0.03 || t.y > ALTO - 0.22) continue;
    const r = mezcla(0.056, 0.031, (t.y - BASE) / (ALTO - BASE)) * (0.78 + 0.42 * rnd());
    const f = mezcla(0.93, 1.03, rnd());
    const p = V(t.x * f, t.y - r - 0.018, t.z * f);
    if (cabe(p, r)) bolas.push({ p, r });
  }
  const tipos = [
    { m: { metalness: 1, roughness: 0.08 }, cols: ['#a80f1d', '#8d0a18', '#c22a2a'] },
    { m: { metalness: 1, roughness: 0.12 }, cols: ['#e0a94e', '#d9964a', '#efc988'] },
    { m: { metalness: 1, roughness: 0.42 }, cols: ['#b8182a', '#d8a04c', '#f0d9b8'] },
    { m: { metalness: 0.1, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 }, cols: ['#f3e6d2', '#efe0cc', '#7d0c18'] },
  ];
  // la cuarta parte son gallonadas, como las de cristal soplado
  const lisa = new THREE.SphereGeometry(1, movil ? 24 : 32, movil ? 16 : 20);
  const gallon = new THREE.SphereGeometry(1, movil ? 48 : 72, movil ? 16 : 24);
  {
    const p = gallon.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x), k = 1 - 0.07 * (1 - Math.abs(Math.cos(a * 6))) * Math.sqrt(Math.max(0, 1 - y * y));
      p.setXYZ(i, x * k, y * 1.06, z * k);
    }
    gallon.computeVertexNormals();
  }
  tipos.forEach((t, k) => {
    const mias = bolas.filter((_, i) => i % 4 === k);
    const inst = new THREE.InstancedMesh(k === 1 ? gallon : lisa, new THREE.MeshPhysicalMaterial({ envMapIntensity: 1.7, ...t.m }), mias.length);
    mias.forEach((b, i) => {
      m.compose(b.p, q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.2, rnd() * 6, (rnd() - 0.5) * 0.2)), V(b.r, b.r, b.r));
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, c.set(t.cols[Math.floor(rnd() * t.cols.length)]));
    });
    inst.castShadow = inst.receiveShadow = true;
    grupo.add(inst);
  });
  const oro = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.28, envMapIntensity: 1.6 });
  const tapon = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.22, 0.24, 14), oro, bolas.length);
  const aro = new THREE.InstancedMesh(new THREE.TorusGeometry(0.13, 0.025, 6, 16), oro, bolas.length);
  bolas.forEach((b, i) => {
    q.identity();
    tapon.setMatrixAt(i, m.compose(V(b.p.x, b.p.y + b.r * 1.07, b.p.z), q, V(b.r, b.r, b.r)));
    aro.setMatrixAt(i, m.compose(V(b.p.x, b.p.y + b.r * 1.3, b.p.z), q, V(b.r, b.r, b.r)));
  });
  grupo.add(tapon, aro);

  // ---- guirnalda de cuentas doradas, en ondas ----
  const cuentas = [];
  const vueltas = 6.5;
  let previo = null;
  for (let u = 0; u < 1; u += 0.00028) {
    const a = u * vueltas * Math.PI * 2;
    const y0 = mezcla(BASE + 0.12, ALTO - 0.24, u ** 0.92);
    const onda = Math.abs(Math.sin(a * 2.5 + 0.4));
    const y = y0 - 0.05 * onda * (1 - u * 0.6);
    const r = radioEn(y) * (0.9 + 0.05 * onda) + 0.012;
    const p = V(Math.cos(a) * r, y, Math.sin(a) * r);
    if (!previo || p.distanceTo(previo) > 0.0165) { if (p.z > -0.15) cuentas.push(p); previo = p; }
  }
  const collar = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0074, movil ? 6 : 8, movil ? 5 : 6), oro, cuentas.length);
  cuentas.forEach((p, i) => collar.setMatrixAt(i, m.compose(p, q.identity(), V(1, 1, 1))));
  collar.castShadow = true;
  collar.frustumCulled = false;
  grupo.add(collar);

  // ---- estrella facetada ----
  const vs = [], pts = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.056 : 0.135;
    pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  for (const z of [0.036, -0.036]) {
    for (let i = 0; i < 10; i++) {
      const a = pts[i], b = pts[(i + 1) % 10], o = V(0, 0, z);
      for (const p of z > 0 ? [o, a, b] : [o, b, a]) vs.push(p.x, p.y, p.z);
    }
  }
  const geoE = new THREE.BufferGeometry();
  geoE.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3));
  geoE.computeVertexNormals();
  const matE = new THREE.MeshStandardMaterial({
    color: 0xffc45e, metalness: 1, roughness: 0.2, flatShading: true, envMapIntensity: 3.2,
    emissive: 0xff9a2e, emissiveIntensity: 0,
  });
  const estrella = new THREE.Mesh(geoE, matE);
  estrella.position.set(0, ALTO + 0.1, 0);
  estrella.rotation.y = 0.18;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: brillo(), color: 0xffb257, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.position.copy(estrella.position);
  halo.scale.setScalar(0.85);
  grupo.add(estrella, halo);

  const calida = new THREE.Color(1, 0.56, 0.2);
  return {
    grupo,
    actualizar(t, on, tit = 0.18) {
      tiempo.value = t;
      encendido.value = on;
      luces.forEach((p, i) => {
        const s = (i * 0.618) % 1;
        const e = THREE.MathUtils.smoothstep(on, p.y * 0.36, p.y * 0.36 + 0.2);
        const k = e * (1 - tit + tit * Math.sin(t * (1.1 + ((s * 7) % 1)) + s * 40));
        bombilla.instanceColor.setXYZ(i, 0.06 + 9 * k, 0.04 + 5.6 * k, 0.02 + 2.2 * k);
        colHalo.set([calida.r * k * 0.5, calida.g * k * 0.5, calida.b * k * 0.5], i * 3);
      });
      bombilla.instanceColor.needsUpdate = true;
      halos.attributes.color.needsUpdate = true;
      const e = THREE.MathUtils.smoothstep(on, 0.85, 1);
      matE.emissiveIntensity = e * (0.28 + 0.05 * Math.sin(t * 1.3));
      halo.material.opacity = e * (0.5 + 0.06 * Math.sin(t * 1.3));
    },
  };
}
