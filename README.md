# Las Aventuras de Bicho

Videojuego de plataformas 3D en el navegador protagonizado por **Bicho**, un American Staffordshire Terrier de cabeza y pecho blancos, un solo parche marrón en el ojo izquierdo, orejas grandes levantadas, cuerpo marrón atigrado, patitas delanteras blancas y hocico blanco con motitas rosas. Bicho escapa de instalaciones flotantes futuristas sobre un océano de nubes. Hecho con Three.js y JavaScript, todo generado por código (escenarios, personaje, texturas, efectos y sonido). Sin internet: Three.js va incluido en `lib/`.

## Niveles

5 niveles con temas futuristas distintos. Al completar uno se desbloquea el siguiente; el progreso y el récord de cada nivel se guardan en el navegador (`localStorage`).

1. **Skybreak** — la instalación original sobre las nubes.
2. **Neón Carmesí** — atardecer magenta con cintas y plataformas que caen.
3. **Abismo Violeta** — noche violeta, pasarelas estrechas y ventiladores.
4. **Aurora Cian** — aurora verde-azulada con anclajes magnéticos encadenados.
5. **Núcleo Solar** — el núcleo dorado: todo lo aprendido, más rápido.

## Calidad gráfica

Selector en la pantalla inicial: **Media / Alta / Ultra HD** (Ultra HD por defecto: mayor resolución de render, antialias, sombras de 4096, texturas procedurales de 1024 y más partículas). Si en tu Mac va a tirones, baja a Alta o Media.

## Jugar en Mac (descargable)

1. Descomprime `BICHOBOT-Mac.zip`.
2. Doble clic en **BICHOBOT.app** (abre el juego en tu navegador predeterminado).
3. Si macOS avisa de que no puede verificar al desarrollador: clic derecho sobre la app → **Abrir** → **Abrir**. Solo la primera vez. La app no está firmada ni notarizada (eso requiere cuenta de pago de Apple).
4. También puedes abrir directamente `bichobot/index.html` con doble clic.

## Controles

| Tecla | Acción |
|---|---|
| WASD o flechas ↑↓←→ | Moverse |
| Ratón | Cámara (clic en el juego para capturarlo) |
| Espacio | Salto y doble salto (altura variable) |
| Shift | Dash aéreo |
| E | **Magnetic Rush**: impulso hacia el anclaje turquesa |
| Ctrl | Deslizarse |
| R | Volver al último checkpoint |
| Escape | Pausa |

Encadena anclajes magnéticos, dash y doble salto sin tocar el suelo para subir el combo. Recoge orbes, bate tu récord de cada nivel y consigue la clasificación **S**.

## Pruebas

`node tests/test-colisiones.js` carga el juego sin navegador y simula la física real: caída a máxima velocidad sobre cada suelo de los 5 niveles, costados sólidos, plataformas móviles que arrastran a Bicho, inclinadas, cintas, ventilador, rebote y flechas.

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
