// «It Came Upon a Midnight Clear», interpretada por Kevin MacLeod (incompetech.com), CC BY 4.0
export function crearMusica() {
  const pista = new Audio('media/musica.mp3');
  pista.loop = true;
  pista.preload = 'auto';
  let sonando = false;
  return {
    // hay que llamarla dentro del toque de la persona
    empezar() {
      if (sonando) return;
      sonando = true;
      pista.play().catch(() => { sonando = false; });
    },
    alternar() {
      pista.muted = !pista.muted;
      return !pista.muted;
    },
    pausar(si) {
      if (!sonando) return;
      if (si) pista.pause(); else pista.play().catch(() => {});
    },
  };
}
