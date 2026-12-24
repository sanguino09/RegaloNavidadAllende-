// Cajita de música: «Noche de paz» (F. X. Gruber, 1818, dominio público) sintetizada con WebAudio
const NOTA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = n => 440 * 2 ** ((NOTA[n[0]] + (n.charCodeAt(1) - 48 - 4) * 12 - 9) / 12);
const melodia = 'G5 1.5,A5 .5,G5 1,E5 3,G5 1.5,A5 .5,G5 1,E5 3,D6 2,D6 1,B5 3,C6 2,C6 1,G5 3,A5 2,A5 1,C6 1.5,B5 .5,A5 1,G5 1.5,A5 .5,G5 1,E5 3,A5 2,A5 1,C6 1.5,B5 .5,A5 1,G5 1.5,A5 .5,G5 1,E5 3,D6 2,D6 1,F6 1.5,D6 .5,B5 1,C6 3,E6 3,C6 1,G5 1,E5 1,G5 1.5,F5 .5,D5 1,C5 6';
const compases = 'C C C C G G C C F F C C F F C C G G C C C G C C'.split(' ');
const arpegio = { C: ['C4', 'G4', 'E5'], G: ['G3', 'D4', 'B4'], F: ['F3', 'C4', 'A4'] };

export function crearMusica() {
  let ctx, salida, reloj, activa = true, inicio = 0;
  const PULSO = 0.62;

  function preparar() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    salida = ctx.createGain();
    salida.gain.value = activa ? 0.5 : 0;
    const eco = ctx.createConvolver(), seg = 2.6, n = ctx.sampleRate * seg;
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2;
    }
    eco.buffer = buf;
    const humedo = ctx.createGain();
    humedo.gain.value = 0.28;
    salida.connect(ctx.destination);
    salida.connect(eco).connect(humedo).connect(ctx.destination);
  }

  // lengüeta de metal: fundamental y parciales inarmónicos que se apagan antes
  function tocar(f, t, vol, dura = 2.4) {
    for (const [k, a, d] of [[1, 1, 1], [2.0, 0.28, 0.6], [5.4, 0.12, 0.16], [8.9, 0.05, 0.08]]) {
      if (f * k > 16000) continue;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dura * d);
      o.connect(g).connect(salida);
      o.start(t);
      o.stop(t + dura * d + 0.05);
    }
  }

  function vuelta(t0) {
    let t = t0;
    for (const x of melodia.split(',')) {
      const [n, d] = x.split(' ');
      tocar(hz(n), t + Math.random() * 0.012, 0.2);
      t += d * PULSO;
    }
    compases.forEach((c, i) => arpegio[c].forEach((n, j) => tocar(hz(n), t0 + (i * 3 + j) * PULSO, 0.055, 1.8)));
    return t;
  }

  return {
    // hay que llamarla dentro del toque de la persona
    empezar() {
      try {
        if (!ctx) preparar();
        ctx.resume();
        if (reloj) return;
        // campanillas mientras se levanta la tapa
        ['C6', 'E6', 'G6', 'C7', 'E7', 'G7'].forEach((n, i) => tocar(hz(n), ctx.currentTime + 1.45 + i * 0.09, 0.08, 1.6));
        inicio = vuelta(ctx.currentTime + 2.6);
        reloj = setInterval(() => { if (inicio - ctx.currentTime < 3) inicio = vuelta(inicio + 1.5); }, 1000);
      } catch { /* sin sonido también funciona */ }
    },
    alternar() {
      activa = !activa;
      if (ctx) salida.gain.setTargetAtTime(activa ? 0.5 : 0, ctx.currentTime, 0.08);
      return activa;
    },
    pausar(si) { if (ctx) si ? ctx.suspend() : ctx.resume(); },
  };
}
