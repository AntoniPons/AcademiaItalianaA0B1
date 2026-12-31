# Italiano B1 · Academia personal

Academia web para que un hispanohablante aprenda italiano de A0 a B1 (MCER) con un plan de dos horas semanales. Incluye prueba de nivel, ruta de aprendizaje, lecciones que van de la teoría a la práctica, tarjetas con repetición espaciada, escuchas, conversación y corrección de textos con IA.

Se navega como un **minijuego en pixel art**: un personaje recorre cuatro mundos, uno por nivel, y entra en casetas que son los módulos del curso. Dentro, un vecino del mundo explica la lección y los ejercicios son **combates por turnos** que dan equipo (espadas, cascos y armaduras).

## Funcionalidades

- **Mundos**: A0 Campo, A1 Desierto, A2 Hielo y B1 Infierno. Cada módulo es una caseta numerada en orden; el examen del nivel es un castillo. El estado se ve en el mapa: bandera (superado), humo (en curso), tablones con candado (bloqueado), exclamación (necesita repaso) y una flecha sobre la caseta que toca.
- **Controles**: flechas o WASD y Enter/Espacio en el ordenador; cruceta y botón A en el móvil; o tocar una caseta para que el personaje vaya andando. Las lecciones se abren al entrar en la caseta y «Volver al mundo» devuelve al personaje a su puerta.
- **Palestra**: el gimnasio de cada mundo reúne la práctica de ese nivel (tarjetas, repaso de gramática, puntos débiles, escuchas y conversación).
- **Piedra de las contraseñas**: junto a la salida de cada mundo; muestra el código de progreso y permite introducir uno.
- **Menú desplegable**: cambia de mundo y da acceso a Inicio, Mi plan, Progreso y Equipo.
- **Vecinos**: cuatro por mundo (tres personas y un animal) que pasean por la hierba sin cortar nunca el camino. Al hablarles dicen frases cortas en italiano, con traducción, cada vez más difíciles según el mundo. Uno de ellos es el profesor de las casetas de ese mundo.

## Modo RPG

- **El profesor**: la introducción, la teoría (por páginas), los ejemplos y el vocabulario los presenta un vecino del mundo como un diálogo.
- **Combates**: la práctica guiada es un enemigo común, la autónoma un élite y la consolidación el jefe del mundo. También son combates los repasos, los puntos débiles y las preguntas de las escuchas. No lo son la prueba de nivel ni las tarjetas (que se autoevalúan).
- **Turno**: si aciertas, golpeas directamente (ya no hay barra de ritmo). Si fallas, primero lees la explicación sin prisa y después el enemigo te ataca. «Casi» (tildes o apóstrofos) es medio golpe. «No lo sé» te quita la mitad de vida que un fallo. En la web, sin el profesor IA, una traducción que no coincide con las respuestas aceptadas es un **turno que no cuenta** (ni daño ni cura, y el ejercicio vuelve a salir), porque podría ser otra traducción válida; en Claude, la IA la revisa y, si vale, el fallo se convierte en golpe.
- **Reglas de equilibrio** (`js/rpg.js`): el combate dura hasta que cae uno de los dos. Primero salen los ejercicios de la fase; si se acaban, vuelven los fallados y después ejercicios de los combates **anteriores** de la misma lección (nunca de los posteriores: la práctica guiada no adelanta preguntas del jefe). Para derribar a cualquier enemigo hace falta llevar al menos un **80 % de aciertos**, y la barra de vida lo muestra sin trampas: **cada acierto le quita vida siempre** (no hay inmunidad) y, si un fallo te deja por debajo del 80 %, **el enemigo se cura** justo los golpes que necesitarás para volver al 80 % (cada fallo exige 4 aciertos más); el máximo de la barra crece para que la barra no mienta. Mientras estés por encima del 80 %, los fallos no curan. Derribarlo termina el combate y abre el siguiente enemigo; vencer al jefe es aprobar la lección.
- **Daño según el mundo**: los enemigos pegan más fuerte en cada nivel y según su rango. Sin equipo, un fallo quita:

  | Mundo | Común | Élite | Jefe | Tu vida | Fallos que aguantas (común / élite / jefe) |
  |---|---|---|---|---|---|
  | A0 Campo | 6 | 8 | 8 | 30 | 5 / 4 / 4 |
  | A1 Desierto | 10 | 10 | 13 | 39 | 4 / 4 / 3 |
  | A2 Hielo | 12 | 16 | 16 | 48 | 4 / 3 / 3 |
  | B1 Infierno | 19 | 19 | 19 | 57 | 3 / 3 / 3 |

  La defensa del equipo reduce ese daño (5 % por punto, como mucho un 40 %).
- **Caer**: en una lección vuelves al mundo y la lección empieza de cero, pero tus errores quedan registrados para repasos y puntos débiles. En la palestra y los repasos te desmayas y no pierdes nada.
- **Botín y equipo**: cada victoria en un mundo da la siguiente de sus 6 piezas (2 armas, 2 cascos y 2 armaduras con nombre en italiano). El arma solo ayuda en su mundo y en los anteriores. El equipo cambia los colores del personaje y se elige en «Equipo».
- **Animaciones**: al golpear, el personaje embiste, sale un tajo y el enemigo retrocede con el número de daño; al recibir un golpe, el enemigo embiste, aparece un zarpazo, la pantalla se tiñe de rojo y tiembla; si el enemigo se cura, brilla en verde con «+N»; al derrotarlo, destella, estalla en píxeles de sus colores y se desvanece.
- **Minidiálogos**: cada enemigo comenta los momentos clave (mitad de vida, racha de aciertos, cuando se cura, cuando te queda poca vida, a punto de caer y al ser derrotado) y tu personaje le contesta. Salen como bocadillos sobre los luchadores y, con traducción, en el panel del turno; nunca durante la pregunta. El italiano sube de nivel con cada mundo.
- **Accesibilidad**: con «reducir movimiento» del sistema se quitan las animaciones. «Rápido» pasa solo al turno siguiente, salvo si hay un diálogo que leer.
- **Recargar no cura**: el estado del combate se guarda en cada turno.

## Pantalla de combate y teclado

- **El combate ocupa casi toda la pantalla** (toda, en el móvil): arriba la escena con los dos luchadores, en el centro el ejercicio y la explicación, y abajo una barra de acciones fija con el botón que toca (¡A luchar!, Comprobar, ¡Golpea!, Siguiente, Entendido…). El paso al siguiente enemigo y el resultado final (botín, código de progreso, siguiente caseta) también salen dentro del combate.
- **Nunca hace falta desplazarse para encontrar una opción**: los botones del turno están siempre en la barra de abajo; si una explicación es larga, solo se desplaza el texto. En las lecciones, la barra «Anterior · Menú · Siguiente» queda pegada al borde inferior. Al escribir en el móvil, la escena se encoge para dejar sitio al teclado.
- **Teclado**:

  | Dónde | Tecla | Acción |
  |---|---|---|
  | Lección | <kbd>→</kbd> o <kbd>⏎</kbd> / <kbd>←</kbd> | Siguiente / anterior |
  | Lección y combate | <kbd>Esc</kbd> | Menú (numerado: cada opción se elige con su número) |
  | Combate | <kbd>⏎</kbd> | El botón principal (empezar, comprobar, siguiente, entendido…) |
  | Combate | <kbd>1</kbd>-<kbd>9</kbd> (<kbd>0</kbd> = 10) | Elegir opción, palabra o la palabra incorrecta |
  | Combate | <kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> | Moverse entre opciones y botones |
  | Combate | <kbd>N</kbd> · <kbd>P</kbd> · <kbd>R</kbd> · <kbd>⌫</kbd> | No lo sé · pista · ver la regla · borrar la última palabra |
  | Combate | <kbd>L</kbd> · <kbd>E</kbd> · <kbd>C</kbd> | Escuchar (o leer) el diálogo · equipar el botín · copiar el código |

- **Menú del combate** (<kbd>Esc</kbd> o «☰ Menú»): seguir luchando, ver la regla, escuchar o leer el diálogo (en las escuchas), rápido, luces, repasar la explicación, volver al mundo o cerrar el combate. El combate queda guardado al salir.
- **Menú de la lección** (<kbd>Esc</kbd>): saltar a cualquiera de los 7 pasos ya alcanzados o volver al mundo.
- Fuera de las lecciones (repasos, puntos débiles y escuchas), cada combate aparece como una tarjeta con su enemigo y se abre a pantalla completa con «¡A luchar!».

## Iluminación (estilo HD-2D)

Los mundos, los combates y las explicaciones del profesor combinan pixel art nítido con luz suave en alta resolución: oscuridad ambiental propia de cada mundo (tarde dorada en el Campo, mediodía en el Desierto, anochecer en el Hielo y noche de lava en el Infierno), fuentes de luz en ventanas, puertas, lava, cristales, brasas, la piedra de las contraseñas y el propio personaje, brillo aditivo, rayos de sol, partículas (polen, arena, nieve y brasas), sombras difuminadas, desenfoque de profundidad arriba y abajo y viñeta.

- **Combates**: cada arena es un pequeño decorado del mundo: cielo y montañas lejanas desenfocadas, una fila de árboles, cactus, abetos o rocas desenfocada, el suelo nítido con un sendero entre los dos luchadores, farolas, antorchas, braseros, cristales o un charco de lava que iluminan la escena, sombras suaves y partículas. La luz cae también sobre los personajes, y cada golpe deja un destello (blanco si aciertas, rojo si te dan).
- **Explicaciones**: el profesor habla delante de una pizarra con «ciao!», con su caseta al fondo, la luz del mundo y el estudiante escuchando. La misma escena sale en «Ver la regla» durante el combate.

- Las luces se calculan a un cuarto de resolución y el lienzo se limita a 2×, para que funcione en el móvil.
- Si la vista del mundo no llega a unos 22 fps, los efectos se apagan solos en esa sesión (también en combates y explicaciones). También se pueden quitar en «Equipo» → «Luces y desenfoque»: los decorados se siguen viendo, sin luces ni desenfoque.
- Con «reducir movimiento» no hay partículas ni parpadeos de luz.
- **Prueba de nivel**: 50 preguntas de A0 a B1, con lectura y redacción opcional. Fija el punto de partida y da por superados los módulos que se dominan; esos módulos se confirman con un repaso a los 7 días.
- **Plan semanal**: cuatro sesiones de 30 minutos (gramática, vocabulario, escucha y conversación, consolidación). El reparto cambia según los resultados y las sesiones no hechas se recolocan dentro de la semana.
- **Ruta A0 → B1**: 43 módulos con prerrequisitos. Un repaso fallado bloquea los módulos que dependen de ese tema.
- **Lecciones TEORÍA → PRÁCTICA** en 7 pasos: introducción, teoría, ejemplos, vocabulario, práctica guiada, práctica autónoma y consolidación (≥ 80 %).
- **Práctica**: tarjetas con repetición espaciada, escuchas con transcripción desbloqueable, conversación con interlocutor IA, redacciones corregidas y puntos débiles con ejercicios específicos.
- **Progreso**: competencias, horas de estudio activo real, historial de errores y evaluaciones, y previsión orientativa por nivel.
- **Código de progreso**, como las contraseñas de los videojuegos clásicos: un código corto (de 17 a 26 caracteres, por ejemplo `42TR-0000-0DG0-200D-A`) que se renueva al avanzar y permite recuperar el progreso y el equipo en cualquier dispositivo, dentro o fuera de Claude. Los códigos de la versión anterior se siguen aceptando.

Estado del contenido: 6 de los 43 módulos tienen lecciones completas (pronunciación, saludos, essere, avere, artículos determinados, indeterminados y plural). El resto aparece como «En preparación». Ver [docs/REGISTRO.md](docs/REGISTRO.md).

## Dónde funciona cada cosa

La app está pensada para ejecutarse como **artefacto de Claude** (claude.ai), que aporta:

| Capacidad | Uso en la app |
|---|---|
| `db` + `user` | Progreso guardado en un espacio privado por usuario (`data/users/<id>/`) |
| `sample` | Corrección de redacciones, conversación y validación de traducciones |
| `tts` | Lectura en voz alta de diálogos, ejemplos y vocabulario |

Fuera de Claude (por ejemplo en GitHub Pages o en local) **no existe `window.claude`** y la app funciona como versión web:

- El progreso se guarda automáticamente en el navegador (`localStorage`), sin cuentas ni servidor.
- La copia de seguridad es el **código de progreso** (en «Progreso» y al superar cada módulo). Sirve para cambiar de dispositivo o para recuperar el avance si el navegador borra sus datos.
- No hay IA ni voz: desaparecen la conversación y la corrección de redacciones, y las escuchas se hacen como lectura.

Aviso para iPhone y Mac: Safari borra los datos guardados por una web tras siete días de uso de Safari sin abrirla. Las webs añadidas a la pantalla de inicio llevan su propio recuento. Si eso ocurre, basta con introducir el código.

### Qué guarda el código

Versión, fecha de inicio, nivel de partida, módulo y paso en curso, minutos estudiados (en tramos de 15) y un bit por módulo superado; desde la versión 2, también las victorias de cada mundo, el equipo puesto y los ajustes del combate. Termina con una suma de control de 10 bits que detecta más del 99 % de los errores de un carácter. Se escribe en base 32 de Crockford (sin I, L, O ni U); se aceptan minúsculas, espacios y la O en lugar del 0.

No caben el calendario de cada tarjeta ni el historial de errores. Al restaurar, los módulos superados reciben un repaso de confirmación en los días siguientes y su vocabulario vuelve a las tarjetas. El orden de módulos y de piezas de equipo del código está congelado en `js/code.js`: lo nuevo se añade al final.

## Ejecutar en local

No hay paso de compilación: son módulos ES y archivos JSON.

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

Hace falta servirla por HTTP (no con `file://`), porque carga el contenido con `fetch`.

## Estructura

```
index.html          Estructura y estilos (aspecto de videojuego 2D)
js/
  app.js            Interfaz: vistas, ejercicios, sesiones, menú y enrutado por hash
  world.js          Mapa de cada mundo, cámara, movimiento por casillas, vecinos y controles
  pixel.js          Arte pixel original: personaje, vecinos, enemigos, equipo, suelos y edificios de cada mundo
  rpg.js            Reglas del combate, del equipo y del botín (sin interfaz)
  engine.js         Lógica pura: corrección, repetición espaciada, estados, plan, previsión, diagnóstico
  store.js          Persistencia (base de datos del artefacto en Claude; navegador fuera de Claude)
  ai.js             Profesor IA y voz
  code.js           Códigos de progreso (codificar y decodificar)
data/
  curriculum.json   Niveles, módulos, prerrequisitos, horas y etiquetas de error
  lessons/*.json    Una lección por archivo
  vocab.json        Vocabulario con categorías
  diagnostic.json   Prueba de nivel
  scenarios.json    Escenarios de conversación
  npcs.json         Vecinos de cada mundo, sus frases y quién es el profesor
  rpg.json          Enemigos (común, élite y jefe) y equipo de cada mundo
tests/              Validador de contenido, pruebas del motor y prueba de extremo a extremo
docs/REGISTRO.md    Implementado, pendiente y problemas detectados
```

## Contenidos

Las 43 casetas tienen lección (ya no queda ninguna «en obras»): A0 (2), A1 (13 + examen), A2 (12 + examen) y B1 (13 + examen), con 590 palabras de vocabulario. Cada lección tiene objetivos, teoría con tablas y comparación con el español (en B1, con un resumen en italiano), 8 ejemplos, 10 palabras, 20 ejercicios en tres combates, una escucha, una producción escrita y un resumen. Los **exámenes de nivel** añaden un texto de lectura con traducción por párrafos: la Parte 1 son preguntas sobre el texto, la Parte 2 gramática del nivel y la Parte 3 el examen final contra el jefe.

Las horas de cada módulo (5-12 h) incluyen, además de la lección, la escucha, la palestra, las tarjetas y los repasos espaciados. El contenido de A2 y B1 está pendiente de una revisión lingüística completa (ver `docs/REGISTRO.md`).

## Añadir o cambiar una lección

Las lecciones de A1 (salvo las cuatro primeras), A2 y B1 se generan con `tools/content/`: cada archivo `a1_*.py`, `a2_*.py` y `b1_*.py` llama a `lesson(...)` con ayudas cortas (`fill`, `mc`, `tr`, `err`, `order`, `RULE`, `TABLE`, `E`, `W`, `L`…), y `python3 tools/content/build.py` escribe `data/lessons/*.json` y añade vocabulario y etiquetas a `data/vocab.json` y `data/curriculum.json` (a partir de `base_vocab.json` y `base_curriculum.json`). El generador se detiene si hay palabras o etiquetas repetidas, una respuesta que no está entre las opciones o una palabra incorrecta que no aparece en la frase. Después, ejecuta `npm run validate`.

Para una lección escrita a mano: crea `data/lessons/<id>.json` con el mismo esquema (`intro`, `objectives`, `theory`, `examples`, `vocab`, `guided`, `autonomous`, `consolidation`, `listening`, `production`, `summary` y, en los exámenes, `reading` y `exam: true`), añade el `id` al módulo en `data/curriculum.json` y las palabras a `data/vocab.json`.

Tipos de ejercicio: `mc` (opción múltiple), `fill` (completar con `___`), `translate` (español → italiano), `order` (ordenar palabras) y `error` (detectar la palabra incorrecta).

## Pruebas

```bash
npm run validate   # coherencia del contenido: respuestas, etiquetas, vocabulario, prerrequisitos
npm test           # motor pedagógico, códigos de progreso, sprites, mapas, vecinos y equilibrio del combate
npm run e2e        # flujos completos en Chromium (requiere: pip install playwright && playwright install chromium)
```

`tests/e2e.py` prueba la versión de Claude simulando la base de datos, la IA y la voz con `tests/mock.js`. `tests/rpg.test.mjs` imprime la tabla de aciertos mínimos para ganar sin equipo, con equipo medio y con el mejor, y comprueba que el porcentaje nominal gana siempre y que nunca se gana por debajo del suelo. `tests/e2e_rpg.py` prueba que recargar no cura, que caer reinicia la lección sin borrar los errores, que en la palestra no se muere y que el código recupera el equipo. `tests/e2e_web.py` prueba la versión web jugando: anda con el teclado, abre el menú, lee la piedra, comprueba que una caseta cerrada no deja entrar, entra en la primera caseta, supera la lección, vuelve al mundo, borra los datos y recupera con el código.

El arte es original (16 × 16 píxeles por casilla), incluidos vecinos, enemigos y equipo; no reutiliza personajes ni gráficos de otros juegos. Tipografías: Pixelify Sans y Nunito (Google Fonts).

## Licencia

Sin licencia definida todavía. Si el repositorio va a ser público, elige una antes de publicarlo.
