# Italiano B1 — Registro de desarrollo

Versión 1.4 · 30 dic 2026. Se ejecuta como artefacto de Claude y como web independiente (ver README).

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

## Versión 1.3 (30 dic 2026): vecinos y modo RPG

- **Vecinos**: 4 por mundo (16 en total) con frases graduadas por nivel y traducción. Pasean por la hierba, nunca por el camino ni delante de una puerta, para no cortar el paso.
- **Profesor**: un vecino de cada mundo presenta la lección (A0 Lucia, A1 Giulia, A2 Tommaso, B1 Ettore). La teoría se lee por páginas.
- **Combates en todos los ejercicios** (salvo prueba de nivel y tarjetas): común en la guiada, élite en la autónoma, jefe en la consolidación (mínimo 10 ítems, barajados en cada intento y con ejercicios de producción). 3 enemigos por mundo, con frases en italiano al atacar.
- **Decisiones del estudiante**: vencer al jefe es aprobar; caer en una lección devuelve al mundo con la lección a 0.
- **Revisado por un consejo de cinco perspectivas**. Propuestas aceptadas por el estudiante: suelo del 70 % para vencer al jefe, sin muerte en palestra y repasos, y sin barra de bloqueo (un fallo hace un daño fijo reducido por la defensa). Propuesta rechazada: punto de control entre fases.
- **Otras salvaguardas del consejo**: cada respuesta se registra en repasos y puntos débiles antes de calcular el daño; la explicación de un fallo se lee sin prisa; «casi» es medio golpe y «No lo sé» medio daño; recargar no cura; botín fijo (sin azar); botón «Ver la regla» durante el combate; ajustes «Barra» y «Rápido».
- **Equipo**: 24 piezas (6 por mundo) con nombre en italiano. Pantalla «Equipo» en el menú. El código de progreso pasa a la versión 2 (incluye victorias, equipo y ajustes) y sigue aceptando los códigos de la versión 1.

## Versión 1.4 (30 dic 2026): iluminación

- Iluminación de estilo HD-2D en los mundos: oscuridad ambiental por mundo, luces en ventanas, lava, cristales, brasas, la piedra y el personaje, brillo aditivo, rayos de sol, partículas por mundo, sombras suaves, desenfoque de profundidad y viñeta. Luz propia en las arenas de combate.
- Rendimiento: luces a ¼ de resolución, lienzo limitado a 2× y apagado automático por debajo de ~22 fps. Medido en un navegador sin GPU (pantalla 3×): 40-44 fps con efectos y 60 sin ellos; en móviles con GPU debería ir más suelto (pendiente de comprobar en un dispositivo real).
- Ajuste «Luces y desenfoque» en «Equipo».

## Versión 1.5 (30 dic 2026): combates hasta el final y luz en combates y explicaciones

- **Combate hasta que cae uno de los dos** (petición del estudiante tras probarlo): derribar al enemigo termina el combate y pasa al siguiente (común → élite → jefe). Si se acaban los ejercicios de la fase, vuelven los fallados (nunca en los dos turnos siguientes) y después otros de la lección o del mismo punto débil.
- **80 % de aciertos para derribar a cualquier enemigo** (antes 50/60/70 %). Por debajo, el enemigo resiste con 1 PV.
- **Daño según el nivel y el rango**: sin equipo, un fallo quita 6-8 PV en A0, 10-13 en A1, 12-16 en A2 y 19 en B1; se aguantan 5, 4, 3-4 y 3 fallos. Tabla en el README.
- **Luz HD-2D en los combates**: decorado por mundo dibujado en un lienzo (cielo, montañas y fila del fondo desenfocadas, suelo nítido con sendero, farolas, antorchas, braseros, cristales y charco de lava), y encima de los luchadores tres capas: oscuridad, brillo con mezcla «screen» y partículas. Destello al golpear o recibir, brillo dorado al vencer.
- **Luz HD-2D en las explicaciones**: escena del profesor ante una pizarra, con su caseta al fondo y el estudiante escuchando; también en «Ver la regla».
- Código compartido de luces en `js/light.js` (mundo, combates y explicaciones) y escenas en `js/scene.js`. Fondos en caché, luces a ¼ de resolución, 30 fps y apagado automático si dibujar cuesta más de 14 ms por fotograma. En el navegador de pruebas (sin GPU, pantalla 2×): 60 fps en combate y en la explicación.

## Versión 1.6 (30 dic 2026): pantalla de combate y teclado

- **Combate a pantalla (casi) completa**, a petición del estudiante: escena arriba, ejercicio y explicación en el centro, barra de acciones fija abajo. El resultado, el botín, el código de progreso y el paso al siguiente enemigo (o a la siguiente caseta tras el jefe) salen dentro del combate.
- **Sin desplazarse para encontrar opciones**: los botones del turno viven en la barra inferior (Comprobar, Borrar, Pista, No lo sé y Regla se han sacado del ejercicio); en las lecciones, el pie «Anterior · Menú · Siguiente» queda pegado abajo. En el móvil, la escena se encoge al escribir y la página se ajusta al teclado (`interactive-widget=resizes-content`, Android).
- **Teclado en toda la lección**: flechas y Enter para avanzar, números para elegir, Espacio para golpear, letras para las acciones del combate y Esc para los menús. Las opciones muestran su número.
- **Menús numerados** (combate y lección) para lo que no cabe en la barra: ajustes del combate, regla, audio o diálogo de la escucha, pasos de la lección, volver al mundo.
- Repasos, puntos débiles y escuchas muestran cada combate como una tarjeta que lo abre a pantalla completa (antes se veían varios combates seguidos en la página).
- Pruebas: los tres recorridos de extremo a extremo pasan con la nueva pantalla; un recorrido nuevo juega una lección entera solo con el teclado (de la introducción al siguiente enemigo) en el móvil (390×844) y en el ordenador (1280×800), con la barra de acciones siempre dentro de la pantalla.

## Versión 1.7 (31 dic 2026): contenidos completos, combate sin barra, animaciones y diálogos

- **Ya no queda ninguna caseta en obras.** 37 lecciones nuevas: A1 (9 + examen), A2 (12 + examen) y B1 (13 + examen); 590 palabras en total y 125 etiquetas de error nuevas. Exámenes de nivel con texto de lectura y traducción por párrafos (Parte 1: lectura; Parte 2: gramática; Parte 3: examen final). Generador en `tools/content/` con comprobaciones (palabras y etiquetas repetidas, respuestas válidas, palabra incorrecta presente en la frase).
- **Sin barra de ritmo**: cada acierto es un golpe directo.
- **Barra de vida sin inmunidad**: cada acierto quita vida siempre. Si un fallo deja la precisión por debajo del 80 %, el enemigo se cura los golpes que faltan para volver al 80 % (4 aciertos por fallo) y el máximo de la barra crece. Se mantiene el 80 % para derribar.
- **Animaciones** de golpe, de daño recibido, de curación y de derrota (partículas con la paleta del enemigo), con «reducir movimiento» respetado.
- **Minidiálogos** en italiano graduado: 6 momentos por enemigo (mitad, racha, cura, poca vida, a punto de caer, derrota) y respuestas del héroe por mundo, en bocadillos y en un panel bilingüe.
- **Revisión con agent-browser** (mundos 2-4, exámenes, combates, móvil y escritorio) y corregido: el recuadro «Correcto» salía rojo en el mundo B1 (color del tema; ahora el verde de acierto es fijo en todos los mundos), «te faltan 1 aciertos», números de daño ilegibles («-22» parecía «-88»; ahora con contorno oscuro) y negrita dentro de cursiva mal anidada en la teoría.
- **Revisión del consejo (llm-council)** y cambios aplicados: el relleno de un combate ya no adelanta ejercicios de combates posteriores (antes la práctica guiada podía sacar preguntas del jefe); en la web, sin IA, una traducción que no coincide es un turno que no cuenta (ni daño ni cura; vuelve a salir); con IA, la caída por una traducción espera a la revisión de la IA; el modo «Rápido» no se salta los diálogos; la pantalla de caída dice qué se pierde y qué se conserva; al superar una caseta se explica que el módulo sigue en la palestra, las tarjetas y los repasos; se aceptan los combates guardados por la versión anterior (con barra). Comprobado que un código y los datos del navegador de la v1.6 se restauran en la v1.7.
- Revisión lingüística: leído entero el italiano de las 9 lecciones nuevas de A1 y todas las frases de los diálogos de A2 y B1 (un ítem ambiguo corregido: «parte ___ Milano»). **A2 y B1 están pendientes de una revisión completa ítem por ítem.**

## Pendiente (orden previsto)

1. **Revisión lingüística completa de A2 y B1**, ítem por ítem, en el orden en que el estudiante llegue a cada caseta (y, si es posible, por un nativo).
2. Propuestas del consejo que cambian reglas pedidas por el estudiante (se le consultan antes): práctica guiada no letal; cura limitada a 1-2 golpes por fallo; que un arma mejor no reduzca el número de ejercicios; que los ejercicios que se saltan al derribar al enemigo pasen a la palestra o a los repasos.
3. Diálogos graduados por caseta (hoy por mundo: en la primera caseta de B1 ya aparece el congiuntivo trapassato) y traducción que se revela con un toque.
4. Segunda lección por módulo, empezando por los temas con más fallos registrados; banco de ítems por regla en vez de por lección.
5. Lecturas graduadas propias y libreta personal convertible en tarjetas.
6. Expresión oral por voz (dictado) y, si es viable, evaluación de la pronunciación; escucha en la web sin la voz de Claude.
7. Modo debate («Parlamento») en italiano contra un vecino, con corrección por IA; alinear los exámenes con el formato CILS/CELI B1.
8. Accesibilidad con lector de pantalla del mapa y del combate, y rendimiento con 43 lecciones cargadas al inicio.
9. Minijuego: sonido opcional y animación de entrada en las casetas.
10. Medir si el juego enseña igual o más: precisión al primer intento en los repasos diferidos y ejercicios por minuto.

## Problemas detectados y limitaciones conocidas

- La IA y la voz solo funcionan dentro de Claude. En la versión web el progreso se guarda en el navegador; Safari puede borrarlo tras siete días de uso de Safari sin abrir la web, y en ese caso se recupera con el código.
- El código no guarda el calendario de cada tarjeta ni el historial de errores: al restaurar se reprograman los repasos.
- La conversación es escrita: la expresión oral real aún no se evalúa.
- El casco y la armadura se ven en el personaje como un cambio de color (el casco tiñe el pelo), no como una pieza dibujada encima.
- Para derribar a cualquier enemigo hace falta un 80 % de aciertos. Con muchos fallos, el enemigo se cura mucho de golpe (en B1, el segundo fallo puede devolverle unos 66 PV): es la regla del 80 % mostrada con honestidad, pero puede sentirse castigadora.
- Al derribar al enemigo se saltan los ejercicios restantes (petición del estudiante). Como la práctica guiada va en orden, con buen equipo los últimos 1-2 ejercicios casi nunca salen.
- La IA del artefacto puede dar por buena una traducción que no lo es; en la web, una traducción correcta que no está en la lista no cuenta como acierto (turno neutro).
- El italiano de A2 y B1 no ha tenido aún una revisión nativa completa.
- El mapa usa un lienzo (canvas); la navegación por teclado funciona, pero la experiencia con lector de pantalla se apoya en una lista alternativa y no se ha probado con usuarios.
- El calendario semanal se basa en semanas ISO (lunes a domingo).
- Corregido antes de la v1: las barras de competencias se dibujaban a un tercio de su tamaño (selector CSS); las estadísticas se podían perder si la página se cerraba justo tras una prueba (ahora se guardan al ocultar la página); un usuario nuevo veía sesiones «atrasadas» de días anteriores a su alta.

## Verificación

- Validador de contenido: 43 lecciones, 590 palabras, 50 ítems de diagnóstico, 0 errores de coherencia (respuestas, etiquetas, vocabulario y prerrequisitos).
- Tests del motor: fechas ISO, corrección (tildes y apóstrofos), SRS, estados, plan, reparto dinámico, previsión y diagnóstico.
- Tests del código de progreso: 2000 idas y vueltas aleatorias, tolerancia a minúsculas, espacios y O/0, y detección del 99,7 % de los errores de un carácter.
- Prueba web de extremo a extremo: guardar en el navegador, recargar, borrar los datos, rechazar un código inventado, recuperar con el código real y comprobar que el código regenerado coincide.
- Tests del modo RPG: tabla de aciertos mínimos por mundo, rango y equipo; el nominal gana siempre y nunca se gana por debajo del suelo; fallos hasta caer (sin equipo: al menos 6 ante un común, 5 ante un élite y 4 ante un jefe); botín fijo; equipo que no tienes no cuenta; 2000 idas y vueltas del código v2 y compatibilidad con la v1.
- Prueba de extremo a extremo del RPG: recargar a mitad no cura ni repite turno, caer reinicia la lección y conserva los errores, el profesor vuelve a explicar, la palestra no mata y el código recupera victorias y equipo.
- Tests del minijuego: todos los sprites miden 16 px de ancho; en los cuatro mundos cada caseta, la palestra, el examen y la piedra son alcanzables desde la salida, sin solapes, y los mapas son deterministas.
- Prueba web del juego: andar con el teclado, menú, piedra, caseta bloqueada, entrada en la lección y vuelta al mundo con el marcador actualizado.
- Prueba de extremo a extremo en Chrome (móvil 390 px y escritorio 1280 px, modo claro y oscuro): onboarding, diagnóstico, lección completa, recarga con persistencia, tarjetas, escucha, escritura, conversación, plan, sesión y progreso, sin errores de JavaScript.
