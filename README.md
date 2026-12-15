# BICHOBOT — SKYBREAK

Videojuego de plataformas 3D en el navegador: un robot de hilo con sombrero escapa de una instalación industrial flotante sobre un océano de nubes. Hecho con Three.js y JavaScript, todo generado por código (escenario, personaje, efectos y sonido). Sin internet: Three.js va incluido en `lib/`.

## Jugar en Mac (descargable)

1. Descomprime `BICHOBOT-Mac.zip`.
2. Doble clic en **BICHOBOT.app** (abre el juego en tu navegador predeterminado).
3. Si macOS avisa de que no puede verificar al desarrollador: clic derecho sobre la app → **Abrir** → **Abrir**. Solo la primera vez. La app no está firmada ni notarizada (eso requiere cuenta de pago de Apple).
4. También puedes abrir directamente `bichobot/index.html` con doble clic.

## Controles

| Tecla | Acción |
|---|---|
| WASD | Moverse |
| Ratón | Cámara (clic en el juego para capturarlo) |
| Espacio | Salto y doble salto (altura variable) |
| Shift | Dash aéreo |
| E | **Magnetic Rush**: impulso hacia el anclaje turquesa |
| Ctrl | Deslizarse |
| R | Volver al último checkpoint |
| Escape | Pausa |

Encadena anclajes magnéticos, dash y doble salto sin tocar el suelo para subir el combo. Recoge orbes, bate tu récord y consigue la clasificación **S**.

## Editar en VS Code

1. Abre esta carpeta en VS Code (`Archivo → Abrir carpeta…`).
2. Edita `js/juego.js` (todo el juego), `css/estilos.css` e `index.html`.
3. Para probarlo: doble clic en `index.html`, o usa la extensión gratuita **Live Server** y pulsa «Go Live».

## Publicar en GitHub Pages (gratis)

El proyecto ya está listo: `index.html` en la raíz, rutas relativas y archivo `.nojekyll`.

1. Crea un repositorio nuevo en GitHub (por ejemplo `bichobot`), sin README inicial.
2. Sube esta carpeta al repo. Desde la terminal, dentro de la carpeta:
   ```bash
   git remote add origin https://github.com/TU-USUARIO/bichobot.git
   git branch -M main
   git push -u origin main
   ```
3. En GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)`. Guarda.
4. En 1-2 minutos el juego estará en `https://TU-USUARIO.github.io/bichobot/`.

## Estructura

```
index.html        Pantalla del juego e interfaz
css/estilos.css   Estilos de menús y HUD
js/juego.js       Motor, nivel, personaje, físicas, sonido
lib/three.min.js  Three.js (incluido, sin CDN)
.nojekyll         Para GitHub Pages
.vscode/          Ajustes de VS Code
```
