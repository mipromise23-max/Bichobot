# Las Aventuras de Bicho — Mundo abierto 3D realista

Videojuego de **mundo libre con misiones** en el navegador, protagonizado por **Bicho**, un American Staffordshire Terrier de cabeza y pecho blancos, un solo parche marrón en el ojo izquierdo, orejas grandes levantadas, cuerpo marrón atigrado, patitas delanteras blancas y hocico blanco con motitas rosas.

Bicho explora libremente un pueblo soleado con gráficos 3D realistas (materiales PBR con texturas procedurales, luz solar con sombras suaves, cielo atmosférico, niebla, agua con reflejos, hierba instanciada que se mece y postprocesado con bloom/FXAA/ACES): pradera, caminos de tierra, casas con tejados de teja, árboles, hierba alta con arbustos de bayas, lago, plaza con fuente, vecinos con cara, pelo y ropa de verdad (y Diva), agapornis volando, nubes y montañas al fondo. **Sin plataformas ni obstáculos de saltar**: todo a ras de suelo, como un perro de verdad. Hecho con Three.js y JavaScript, todo generado por código. Sin internet: Three.js va incluido en `lib/`.

## Misiones

El pueblo se explora libremente en todo momento. Las misiones se aceptan acercándose a un **marcador luminoso** y pulsando **E** (también se ven en el minimapa). HUD con misión actual, recompensa en huesos y progreso guardado en el navegador.

1. 📦 **Entrega urgente** — recoge un paquete y llévalo a la casa marcada.
2. 🐾 **Sigue el rastro** — sigue las huellas hasta el final.
3. 🦜 **Rescata a Erebo** — encuentra al agapornis gris blanquecino en su percha y vuelve a casa con él siguiéndote volando.
4. 🏁 **Carrera del pueblo** — pasa por todos los puntos antes de que acabe el tiempo.
5. 🫐 **Bayas de la hierba alta** — recoge bayas en los arbustos de la hierba alta.
6. 🦴 **Huesos escondidos** — encuentra los huesos de la zona (E para olfatear la pista).

Al completar las 6 misiones de una zona se desbloquea la siguiente. Hay **5 zonas**: Pueblo Bicho, Bosque Verde, Playa Azul, Montaña Nevada y Pradera Flor.

## Calidad gráfica

Selector en la pantalla inicial: **Media / Alta / Ultra HD** (Ultra HD por defecto: mayor resolución de render, antialias, sombras de 4096, texturas procedurales de 1024). Si en tu Mac va a tirones, baja a Alta o Media.

## Controles

| Tecla | Acción |
|---|---|
| WASD o flechas ↑↓←→ | Correr |
| Ratón | Cámara (clic en el juego para capturarlo) |
| Shift | Galopar |
| Espacio | Saltito de perro |
| E | Aceptar misión / olfatear hueso |
| F o clic | Morder jugando a un vecino cercano (¡Ay!, sin sangre ni daño: se sobresalta y sale corriendo) |
| B | Ladrar |
| R | Volver a casa |
| Escape | Pausa |

## Jugar en Mac

Abre `index.html` con doble clic, o juega en GitHub Pages. También puedes descomprimir el ZIP y abrir la app incluida (sin firmar: clic derecho → Abrir la primera vez).

## Pruebas

`node tests/test-colisiones.js` carga el juego sin navegador y simula la física, las misiones y la animación reales: regresión del pincho de la cabeza (ninguna escala de Bicho supera 1 tras 20 s de parpadeos y lengua), correr sin atravesar el suelo, casas sólidas, límites, aceptar/completar misiones (entrega, rastro, Erebo, carrera, bayas), huesos, vecinos reales articulados, mordida traviesa (¡Ay!, huida y vuelta), nubes, las 5 zonas y calidad Ultra HD.

## Publicar en GitHub Pages

GitHub Pages sirve la carpeta `docs/` (copia sincronizada del juego). Sube el repo y en **Settings → Pages** elige rama `main`, carpeta `/docs`.

## Estructura

```
index.html        Pantalla del juego e interfaz
css/estilos.css   Estilos de menús y HUD
js/juego.js       Pueblo, Bicho, misiones, físicas, sonido
lib/three.min.js  Three.js (incluido, sin CDN)
docs/             Copia para GitHub Pages
tests/            Pruebas headless
```
