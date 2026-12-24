# Un regalo para Allende

Felicitación de Navidad en 3D: un árbol iluminado, una caja con lazo debajo, y al tocarla se abre y sale una foto con una dedicatoria.

## Cambiar algo

- **Dedicatoria:** está en `index.html`, dentro de `<div id="texto">`.
- **Foto:** sustituye `img/foto.jpg` (mejor en vertical, proporción 3:4).
- **Texto bajo la foto:** busca `Diciembre 2026` en `js/escena.js`.

## Verlo en el ordenador

Necesita un servidor local, no vale con abrir el archivo:

```
npx serve .
```

## Con qué está hecho

- [three.js](https://threejs.org) (licencia MIT), cargado desde jsDelivr.
- De [Poly Haven](https://polyhaven.com), todo CC0: el salón `christmas_photo_studio_01`, los candelabros `brass_candleholders` y las texturas `herringbone_parquet`, `crepe_satin` y `knitted_fleece`.
- El abeto, la caja y el lazo se generan por código. La estructura de las ramas está inspirada en el modelo `fir_sapling` de Poly Haven.
- La música es «Noche de paz» (F. X. Gruber, 1818), sintetizada en el navegador.
