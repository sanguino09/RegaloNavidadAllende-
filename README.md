# Un regalo para Allende

Felicitación de Navidad en 3D: un árbol iluminado y una caja con lazo debajo. Al tocarla, la cámara se acerca, se abre la tapa y sale una foto con una dedicatoria.

La escena 3D va ya renderizada (imágenes y vídeo), así que la web pesa poco y va fluida en cualquier móvil. No hay que compilar nada.

## Desplegar en GitHub Pages

**Settings → Pages → Source: Deploy from a branch**, elige la rama y la carpeta `/ (root)`, y guarda.

## Cambiar algo

- **Dedicatoria, título y texto bajo la foto:** en `index.html`.
- **Foto:** sustituye `media/foto.jpg` (en vertical, proporción 3:4).

## Verlo en el ordenador

```
npx serve .
```

## Qué hay dentro

- `index.html`, `estilo.css`, `regalo.js`, `musica.js`: la web, sin librerías.
- `media/`: la foto y la escena renderizada, en vertical (`v`) y en horizontal (`h`).
- `estudio/`: la escena 3D de la que salen esas imágenes. Solo hace falta para volver a renderizarla:

```
cd estudio
node render.cjs v 0 174 salida     # fotogramas de la apertura
node render.cjs v fotos . salida   # imágenes de reposo y medidas
```

## Créditos

- [three.js](https://threejs.org), licencia MIT.
- De [Poly Haven](https://polyhaven.com), todo CC0: el salón `christmas_photo_studio_01`, los candelabros `brass_candleholders` y las texturas `herringbone_parquet`, `crepe_satin` y `knitted_fleece`.
- El abeto, la caja y el lazo se generan por código.
- Música: "It Came Upon a Midnight Clear", Kevin MacLeod ([incompetech.com](https://incompetech.com)), licencia [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Recortada y con el volumen ajustado.
