# Las Aventuras de Bicho — Ciudad Neón

Videojuego de **mundo libre con misiones** en el navegador, protagonizado por **Bicho**, un American Staffordshire Terrier de cabeza y pecho blancos, un solo parche marrón en el ojo izquierdo, orejas grandes levantadas, cuerpo marrón atigrado, patitas delanteras blancas y hocico blanco con motitas rosas.

Bicho explora libremente una ciudad nocturna estilo neón/ciberpunk: calles mojadas con reflejos, edificios con ventanas iluminadas y carteles de neón, farolas, semáforos, coches en movimiento y aparcados, lluvia y niebla. **Sin plataformas ni obstáculos de saltar**: todo a ras de suelo, como un perro de verdad. Hecho con Three.js y JavaScript, todo generado por código. Sin internet: Three.js va incluido en `lib/`.

## Misiones

La ciudad se explora libremente en todo momento. Las misiones se aceptan acercándose a un **marcador luminoso** y pulsando **E** (también se ven en el minimapa). HUD con misión actual, recompensa en huesos y progreso guardado en el navegador.

1. 📦 **Entrega urgente** — recoge un paquete y llévalo al portal marcado.
2. 🐾 **Sigue el rastro** — sigue las huellas luminosas hasta el final.
3. 🦜 **Rescata a Erebo** — encuentra al agapornis gris blanquecino en su percha y vuelve a casa con él siguiéndote volando.
4. 🏁 **Carrera del barrio** — pasa por todos los puntos antes de que acabe el tiempo.
5. 🚗 **Esquiva el tráfico** — 5 esquivas rozando coches sin que te toquen.
6. 🦴 **Huesos escondidos** — encuentra los huesos del barrio (E para olfatear la pista).

Al completar las 6 misiones de un barrio se desbloquea el siguiente. Hay **5 barrios** con temas neón distintos: Neón Centro, Puerto Carmesí, Barrio Violeta, Aurora Cian y Núcleo Solar (más tráfico y más rápido en cada uno).

## Calidad gráfica

Selector en la pantalla inicial: **Media / Alta / Ultra HD** (Ultra HD por defecto: mayor resolución de render, antialias, sombras de 4096, texturas procedurales de 1024, lluvia y reflejos). Si en tu Mac va a tirones, baja a Alta o Media.

## Controles

| Tecla | Acción |
|---|---|
| WASD o flechas ↑↓←→ | Correr |
| Ratón | Cámara (clic en el juego para capturarlo) |
| Shift | Galopar |
| Espacio | Saltito de perro |
| E | Aceptar misión / olfatear hueso |
| B | Ladrar |
| R | Volver a casa |
| Escape | Pausa |

## Jugar en Mac

Abre `index.html` con doble clic, o juega en GitHub Pages. También puedes descomprimir el ZIP y abrir la app incluida (sin firmar: clic derecho → Abrir la primera vez).

## Pruebas

`node tests/test-colisiones.js` carga el juego sin navegador y simula la física y las misiones reales: correr sin atravesar el suelo, edificios sólidos, límites del barrio, aceptar/completar misiones (entrega, rastro, Erebo, carrera), huesos, choque con coche, los 5 barrios y calidad Ultra HD.

## Publicar en GitHub Pages

GitHub Pages sirve la carpeta `docs/` (copia sincronizada del juego). Sube el repo y en **Settings → Pages** elige rama `main`, carpeta `/docs`.

## Estructura

```
index.html        Pantalla del juego e interfaz
css/estilos.css   Estilos de menús y HUD
js/juego.js       Ciudad, Bicho, misiones, físicas, sonido
lib/three.min.js  Three.js (incluido, sin CDN)
docs/             Copia para GitHub Pages
tests/            Pruebas headless
```
