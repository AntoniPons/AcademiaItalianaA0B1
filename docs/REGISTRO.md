# Italiano B1 — Registro de desarrollo

Versión 1.2 · 30 dic 2026. Se ejecuta como artefacto de Claude y como web independiente (ver README).

## Decisión de arquitectura

- **Plataforma**: artefacto de Claude (HTML + módulos ES), no Next.js + Supabase. Motivo: funciona desde el primer día en el móvil sin desplegar nada, ofrece persistencia real por usuario (base de datos del artefacto, espacio privado `data/users/<id>/`), IA integrada (corrección y conversación) y voz (TTS) sin claves de API. El modelo de datos y el contenido JSON se pueden portar después a Next.js + Supabase si hiciera falta.
- **Separación por capas**: `data/` (contenido educativo en JSON) · `js/engine.js` (lógica pura: corrección, repetición espaciada, estados de módulo, planificador, previsión, diagnóstico) · `js/store.js` (persistencia) · `js/ai.js` (IA y voz) · `js/app.js` (interfaz).
- **Añadir lecciones** no exige tocar código: crear `data/lessons/<id>.json` con el mismo esquema y añadir su id a `lessons` del módulo en `data/curriculum.json`.

## Implementado (v1)

- Prueba de nivel: 50 ítems (A0-A1, A2, B1 y lectura B1) y redacción opcional corregida por IA. Fija el punto de partida y da por superados los módulos cuyos ítems se aciertan todos (con un mínimo del 70 % en el bloque). Esos módulos se confirman con un repaso a los 7 días. Se puede repetir.
- Currículo completo A0→B1: 43 módulos con prerrequisitos y horas estimadas (A1 ≈ 69 h, A2 ≈ 143 h y B1 ≈ 248 h acumuladas; estimación propia).
- Contenido completo de 6 módulos: Pronunciación, Saludos, ESSERE, AVERE, Artículos determinados, Indeterminados y plural. Cada uno con 7 fases (intro, teoría, ejemplos, vocabulario, práctica guiada, práctica autónoma, consolidación ≥ 80 %), escucha con TTS y producción escrita.
- 110 palabras con artículo, plural, pronunciación, ejemplo, categoría y nivel; tarjetas con repetición espaciada (tipo SM-2, recuerdo inverso a partir de la 2.ª repetición).
- Plan semanal de 4 sesiones (2 h por defecto), con reparto dinámico según los resultados (la gramática < 70 % y la escucha < 70 % reciben más tiempo). Las sesiones no hechas se recolocan dentro de la semana, sin arrastrarlas.
- Repaso espaciado de gramática (3, 7, 21, 60 y 120 días). Si se falla, el módulo pasa a «Necesita repaso» y bloquea los que dependen de él.
- Seguimiento de errores por etiqueta, con puntos débiles, teoría vinculada y ejercicios específicos. Tres aciertos seguidos lo resuelven y se vuelve a comprobar a los 7 días.
- Conversación con interlocutor IA (6 escenarios A0-A1), con correcciones agrupadas al final y valoración de comunicación, corrección y fluidez.
- Dashboard, ruta, progreso, diccionario personal, previsión por nivel recalculada con el ritmo real y tiempo de estudio activo real (sin contar inactividad de más de 5 minutos).

## Versión 1.1 (30 dic 2026)

- **Códigos de progreso** al estilo de las contraseñas de los videojuegos clásicos: 12 a 20 caracteres con suma de control. Aparecen en «Progreso» y al superar cada módulo, y se pueden introducir en la bienvenida o en «Progreso». Funcionan entre la versión de Claude y la web.
- **Versión web sin Claude**: guardado automático en el navegador, sin cuentas ni servidor; sin IA ni voz (por decisión de diseño: se quitan la conversación y la redacción, y la escucha pasa a lectura).
- Descartado: inicio de sesión con usuario, contraseña y base SQL. El código de progreso cubre la necesidad (recuperar el avance y cambiar de dispositivo) sin cuentas ni servidor.

## Versión 1.2 (30 dic 2026): minijuego

- **Navegación como minijuego 2D en pixel art**, a petición del estudiante. Sustituye la estética editorial sobria de las instrucciones iniciales («evitar estética de videojuego»): es un cambio de diseño deliberado.
- Cuatro mundos (A0 Campo, A1 Desierto, A2 Hielo, B1 Infierno) con casetas por módulo, castillo de examen, palestra (gimnasio con la práctica del nivel), piedra de las contraseñas y cartel.
- El estado de cada módulo se ve en su caseta; las bloqueadas y las «en preparación» no dejan entrar.
- Menú desplegable con los mundos, Inicio, Mi plan y Progreso. «Ruta» sigue existiendo como lista accesible desde Progreso.
- Controles: teclado, cruceta táctil y toque para ir andando (búsqueda de camino). Respeta «reducir movimiento». Hay una lista de casetas oculta para lectores de pantalla.
- Arte original dibujado en código (sin imágenes externas). El contenido y la lógica pedagógica no cambian.

## Pendiente (orden previsto)

1. Contenido A1 restante: verbos en -ARE, -ERE/-IRE, irregulares, adjetivos, reflexivos, modales, preposiciones simples y articuladas, preguntas y negación.
2. Examen A1 de cinco competencias, con lectura, escucha, escritura y conversación.
3. Lecturas graduadas propias (la lectura hoy solo se mide en el diagnóstico y en el modo sin audio).
4. Libreta personal: expresiones, reglas y frases propias convertibles en tarjetas.
5. Expresión oral por voz (dictado) y, si es viable, evaluación de la pronunciación.
6. Contenido A2 y B1, y sus exámenes.
7. Publicar la versión web en GitHub Pages.
8. Accesibilidad (revisión con lector de pantalla del mapa) y rendimiento.
9. Minijuego: sonido opcional, animación de entrada en las casetas y un personaje con PNJ que den pistas en italiano.

## Problemas detectados y limitaciones conocidas

- Si el estudiante supera en la prueba todos los módulos con contenido publicado, la ruta muestra «En preparación» hasta que se añadan los siguientes.
- La IA y la voz solo funcionan dentro de Claude. En la versión web el progreso se guarda en el navegador; Safari puede borrarlo tras siete días de uso de Safari sin abrir la web, y en ese caso se recupera con el código.
- El código no guarda el calendario de cada tarjeta ni el historial de errores: al restaurar se reprograman los repasos.
- La conversación es escrita: la expresión oral real aún no se evalúa.
- El mapa usa un lienzo (canvas); la navegación por teclado funciona, pero la experiencia con lector de pantalla se apoya en una lista alternativa y no se ha probado con usuarios.
- El calendario semanal se basa en semanas ISO (lunes a domingo).
- Corregido antes de la v1: las barras de competencias se dibujaban a un tercio de su tamaño (selector CSS); las estadísticas se podían perder si la página se cerraba justo tras una prueba (ahora se guardan al ocultar la página); un usuario nuevo veía sesiones «atrasadas» de días anteriores a su alta.

## Verificación

- Validador de contenido: 6 lecciones, 110 palabras, 50 ítems de diagnóstico, 0 errores de coherencia (respuestas, etiquetas, vocabulario y prerrequisitos).
- Tests del motor: fechas ISO, corrección (tildes y apóstrofos), SRS, estados, plan, reparto dinámico, previsión y diagnóstico.
- Tests del código de progreso: 2000 idas y vueltas aleatorias, tolerancia a minúsculas, espacios y O/0, y detección del 99,7 % de los errores de un carácter.
- Prueba web de extremo a extremo: guardar en el navegador, recargar, borrar los datos, rechazar un código inventado, recuperar con el código real y comprobar que el código regenerado coincide.
- Tests del minijuego: todos los sprites miden 16 px de ancho; en los cuatro mundos cada caseta, la palestra, el examen y la piedra son alcanzables desde la salida, sin solapes, y los mapas son deterministas.
- Prueba web del juego: andar con el teclado, menú, piedra, caseta bloqueada, entrada en la lección y vuelta al mundo con el marcador actualizado.
- Prueba de extremo a extremo en Chrome (móvil 390 px y escritorio 1280 px, modo claro y oscuro): onboarding, diagnóstico, lección completa, recarga con persistencia, tarjetas, escucha, escritura, conversación, plan, sesión y progreso, sin errores de JavaScript.
