// Pequeñas utilidades compartidas
import * as THREE from 'three';

export const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mezcla = (a, b, t) => a + (b - a) * t;
export const suave = t => t * t * (3 - 2 * t);
export const salida = t => 1 - (1 - t) ** 3;
export const entraSale = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
// progreso 0..1 del tramo [a, b] de una línea de tiempo
export const tramo = (t, a, b, curva = suave) => curva(limitar((t - a) / (b - a)));

// azar con semilla: el árbol sale siempre igual
export function azar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lienzo(ancho, alto, dibuja) {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  dibuja(c.getContext('2d'), ancho, alto);
  return c;
}

export function texturaLienzo(c, { srgb = true, repetir = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export const brillo = (() => {
  let t;
  return () => (t ??= texturaLienzo(lienzo(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.18, 'rgba(255,255,255,.55)');
    r.addColorStop(0.45, 'rgba(255,255,255,.14)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  })));
})();
