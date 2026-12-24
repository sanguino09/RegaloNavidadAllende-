// La web: coloca la escena ya renderizada, reproduce la apertura y mueve la foto con CSS 3D.
import { crearMusica } from './musica.js?v=3';

const $ = id => document.getElementById(id);
const [escena, reposo, abrir, tarjeta, marco, foto, texto] = ['escena', 'reposo', 'abrir', 'tarjeta', 'marco', 'foto', 'texto'].map($);
const video = document.querySelector('video');
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
const musica = crearMusica();

// Medidas que da el estudio (node render.cjs v fotos), en fracciones de la imagen
const VISTAS = {
  v: {
    ancho: 1080, alto: 2160, boton: [0.3551, 0.7284, 0.6449, 0.9016],
    borde: [[0.3269, 0.6456], [0.7551, 0.624]], dentro: [0.5, 0.6604, 0.439], fuera: [0.5, 0.4263, 0.5],
  },
  h: {
    ancho: 1920, alto: 1080, boton: [0.448, 0.7142, 0.552, 0.9321],
    borde: [[0.4093, 0.7712], [0.6316, 0.7274]], dentro: [0.5, 0.7823, 0.751], fuera: [0.5, 0.3648, 0.929],
  },
};
const FIN = 5.8, ALTO_FOTO = 0.418; // segundos del vídeo; altura de la foto en metros

const limitar = x => Math.min(1, Math.max(0, x));
const mezcla = (a, b, t) => a + (b - a) * t;
const salida = t => 1 - (1 - t) ** 3;
const entraSale = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const tramo = (t, a, b, curva) => curva(limitar((t - a) / (b - a)));

let vista, caja = { x: 0, y: 0, w: 0, h: 0 }, meta;

// ---------- encuadre ----------
function encuadrar() {
  const W = innerWidth, H = innerHeight, a = W / H;
  const nueva = a < 0.66 ? 'v' : 'h', v = VISTAS[nueva];
  // cubre la pantalla; en móviles tumbados se respeta el alto para no cortar el árbol
  const k = a > 2 ? (H * 1.06) / v.alto : Math.max(W / v.ancho, H / v.alto);
  caja = { w: v.ancho * k, h: v.alto * k };
  caja.x = (W - caja.w) / 2;
  caja.y = (H - caja.h) / 2;
  Object.assign(escena.style, { left: caja.x + 'px', top: caja.y + 'px', width: caja.w + 'px', height: caja.h + 'px' });
  escena.style.maskImage = escena.style.webkitMaskImage = caja.w < W - 1 ? 'linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)' : '';
  const [x0, y0, x1, y1] = v.boton, m = 14;
  Object.assign(abrir.style, {
    left: caja.x + x0 * caja.w - m + 'px', top: caja.y + y0 * caja.h - m + 'px',
    width: (x1 - x0) * caja.w + 2 * m + 'px', height: (y1 - y0) * caja.h + 2 * m + 'px',
  });
  if (nueva !== vista) {
    vista = nueva;
    reposo.querySelectorAll('img').forEach((i, n) => { i.src = `media/${vista}-${n + 1}.webp?v=3`; });
    video.src = `media/${vista}.mp4?v=3`;
    video.load();
    if (abierta) video.addEventListener('loadedmetadata', () => { video.currentTime = Math.max(0, video.duration - 0.05); }, { once: true });
  }
  medir();
}

// La foto ocupa lo que deja libre el texto, para que todo quepa sin desplazar.
// Se mide el alto visible de verdad: en el móvil, vh no descuenta la barra del navegador.
function ajustar() {
  const W = tarjeta.clientWidth, H = tarjeta.clientHeight, lado = W / H >= 1.25;
  const s = getComputedStyle(tarjeta), aire = parseFloat(s.paddingTop) + parseFloat(s.paddingBottom);
  let letra = lado ? Math.min(25, Math.max(15, H * 0.028)) : Math.min(21, Math.max(16, H * 0.022)), libre;
  for (;; letra -= 0.5) {
    texto.style.fontSize = letra + 'px';
    libre = H - aire - (lado ? 0 : parseFloat(s.rowGap) + texto.offsetHeight);
    if (letra <= 13 || (lado ? texto.offsetHeight <= libre : libre >= H * 0.4)) break;
  }
  const alto = lado ? Math.min(H * 0.8, W * 0.58) : Math.min(H * 0.5, W * 1.08, (W - 130) * 1.39, Math.max(libre, H * 0.3)); // y sin pisar el botón de la música
  marco.style.setProperty('--alto', Math.floor(alto) + 'px');
}

// dónde acaba la foto, respecto a la pantalla
function medir() {
  if (tarjeta.hidden) return;
  ajustar();
  const r = marco.getBoundingClientRect();
  meta = { x: r.left + r.width / 2, y: r.top + r.height / 2 + tarjeta.scrollTop, w: r.width, h: r.height, l: r.left, t: r.top + tarjeta.scrollTop };
  // mientras sale, la pared delantera de la caja la tapa
  const [[ax, ay], [bx, by]] = VISTAS[vista].borde;
  const px = ([x, y]) => [caja.x + x * caja.w - meta.l, caja.y + y * caja.h - meta.t];
  const A = px([ax, ay]), B = px([bx, by]), m = (B[1] - A[1]) / (B[0] - A[0]);
  const lejos = 3000, y = x => A[1] + (x - A[0]) * m;
  meta.recorte = `polygon(${-lejos}px ${-lejos}px, ${lejos}px ${-lejos}px, ${lejos}px ${y(lejos)}px, ${-lejos}px ${y(-lejos)}px)`;
}

// ---------- la foto sale, gira y viene ----------
function posar(t) {
  foto.style.visibility = t > 2.25 ? 'visible' : 'hidden';
  if (t <= 2.25) return;
  const v = VISTAS[vista];
  const sale = tramo(t, 2.35, 4.0, entraSale), viene = tramo(t, 3.7, 5.3, entraSale);
  const p = i => mezcla(v.dentro[i], v.fuera[i], sale);
  const x = mezcla(caja.x + p(0) * caja.w - meta.x, 0, viene);
  const y = mezcla(caja.y + p(1) * caja.h - meta.y, 0, viene);
  const k = mezcla((p(2) * caja.h * ALTO_FOTO * mezcla(0.52, 0.8, sale)) / meta.h, 1, viene);
  const giro = mezcla(-315, 0, tramo(t, 2.35, 4.9, salida));
  foto.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k}) rotateX(${mezcla(-14, 0, viene)}deg) rotateY(${giro}deg) rotateZ(${mezcla(0, -1.4, viene)}deg)`;
  foto.style.setProperty('--luz', (1 - viene).toFixed(3));
  marco.style.clipPath = sale < 0.75 ? meta.recorte : 'none';
}

// ---------- abrir ----------
let abierta = false, bucle = 0;
function mostrar() {
  abierta = true;
  document.body.classList.add('abierto');
  $('portada').classList.add('fuera');
  tarjeta.hidden = false;
  tarjeta.scrollTop = 0;
  medir();
}
function acabar() {
  posar(FIN);
  foto.style.willChange = 'auto';
  tarjeta.classList.add('leer');
}
abrir.addEventListener('click', () => {
  if (abierta) return;
  musica.empezar();
  mostrar();
  if (calma) {
    video.currentTime = Math.max(0, (video.duration || FIN) - 0.05);
    reposo.classList.add('fuera');
    return acabar();
  }
  // El reloj sigue al vídeo mientras avanza. Si no carga o se atasca, la foto sale igual.
  let modo = 'espera', cero = performance.now(), visto = -1, avance = cero;
  const pide = cero;
  const sinVideo = (ahora, t) => { modo = 'solo'; cero = ahora - t * 1000; };
  video.currentTime = 0;
  video.addEventListener('playing', () => {
    if (modo !== 'espera') return;
    modo = 'video';
    avance = performance.now();
    cero = avance - video.currentTime * 1000;
    reposo.classList.add('fuera');
  }, { once: true });
  video.play().catch(() => {});
  const cuadro = ahora => {
    bucle = requestAnimationFrame(cuadro);
    if (modo === 'espera') {
      if (!video.error && ahora - pide < 4000) return;
      sinVideo(ahora, 2.3);
    }
    let t = (ahora - cero) / 1000;
    if (modo === 'video') {
      if (video.currentTime !== visto) { visto = video.currentTime; avance = ahora; }
      if (video.error || (ahora - avance > 2500 && !video.ended)) sinVideo(ahora, t = Math.max(2.3, visto));
      else if (!video.ended && Math.abs(visto - t) > 0.12) { t = visto; cero = ahora - t * 1000; }
    }
    posar(t);
    if (t > 5.1) tarjeta.classList.add('leer');
    if (t >= 5.4) { cancelAnimationFrame(bucle); acabar(); }
  };
  bucle = requestAnimationFrame(cuadro);
});

$('otra').addEventListener('click', () => {
  cancelAnimationFrame(bucle);
  tarjeta.classList.remove('leer');
  $('portada').classList.remove('fuera');
  reposo.classList.remove('fuera');
  document.body.classList.remove('abierto');
  tarjeta.hidden = true;
  foto.style.visibility = 'hidden';
  foto.style.willChange = '';
  abierta = false;
  setTimeout(() => { if (!abierta) { video.pause(); video.currentTime = 0; } }, 350);
  abrir.focus({ preventScroll: true });
});
$('sonido').addEventListener('click', () => $('sonido').setAttribute('aria-pressed', musica.alternar()));
document.addEventListener('visibilitychange', () => musica.pausar(document.hidden));
addEventListener('resize', encuadrar);
// la letra manuscrita se pide ya, para que el texto no cambie de tamaño al aparecer
document.fonts.load('16px "Playwrite ES"').catch(() => {});
document.fonts.addEventListener('loadingdone', medir);
encuadrar();
