// Dibuja la animación fotograma a fotograma. Uso:
//   node render.cjs v|h fotos            imágenes de reposo y medidas
//   node render.cjs v|h 0 60 carpeta     fotogramas 0..59 de la apertura
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const TAM = { v: [1080, 2160], h: [1920, 1080] }, VIDEO = { v: [810, 1620], h: [1440, 810] }, FPS = 30;
const [, , vista, a, b, salida = '.'] = process.argv;
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(__dirname, q.url.split('?')[0].replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': tipos[path.extname(f)] || 'text/plain' }); r.end(d); });
}).listen(0);
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const [width, height] = (a === 'fotos' ? TAM : VIDEO)[vista];
  const pag = await nav.newPage({ viewport: { width, height } });
  pag.on('pageerror', e => console.log('ERROR', e.message));
  await pag.goto(`http://localhost:${srv.address().port}/`);
  await pag.waitForFunction(() => window.estudio, null, { timeout: 240000 });
  const guarda = async (nombre, o) => {
    const url = await pag.evaluate(o => window.estudio.foto(o), o);
    fs.writeFileSync(path.join(salida, nombre), Buffer.from(url.split(',')[1], 'base64'));
  };
  if (a === 'fotos') {
    console.log(vista, JSON.stringify(await pag.evaluate(() => ({ boton: window.estudio.boton(), ...window.estudio.anclas() }))));
    for (const [i, o] of [{ reloj: 0, guia: 0.4, tit: 0.42 }, { reloj: 7.7, guia: 1.05, tit: 0.42 }, { reloj: 19.1, guia: 0.7, tit: 0.42 }].entries()) await guarda(`${vista}-reposo-${i + 1}.png`, o);
  } else {
    for (let i = +a; i < +b; i++) {
      const nombre = `${vista}-${String(i).padStart(4, '0')}.png`;
      if (fs.existsSync(path.join(salida, nombre))) continue;
      const t = i / FPS, g = Math.max(0, 1 - t / 0.6);
      await guarda(nombre, { t, reloj: t, guia: 0.7 * g * g * (3 - 2 * g), tit: 0.18 });
    }
  }
  await nav.close();
  srv.close();
})().catch(e => { console.log('ERROR', e.message); process.exit(1); });
