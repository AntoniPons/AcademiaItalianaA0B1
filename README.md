# Italiano B1 · Academia personal

Academia web para que un hispanohablante aprenda italiano de A0 a B1 (MCER) con un plan de dos horas semanales. Incluye prueba de nivel, ruta de aprendizaje, lecciones que van de la teoría a la práctica, tarjetas con repetición espaciada, escuchas, conversación y corrección de textos con IA.

## Funcionalidades

- **Prueba de nivel**: 50 preguntas de A0 a B1, con lectura y redacción opcional. Fija el punto de partida y da por superados los módulos que se dominan; esos módulos se confirman con un repaso a los 7 días.
- **Plan semanal**: cuatro sesiones de 30 minutos (gramática, vocabulario, escucha y conversación, consolidación). El reparto cambia según los resultados y las sesiones no hechas se recolocan dentro de la semana.
- **Ruta A0 → B1**: 43 módulos con prerrequisitos. Un repaso fallado bloquea los módulos que dependen de ese tema.
- **Lecciones TEORÍA → PRÁCTICA** en 7 pasos: introducción, teoría, ejemplos, vocabulario, práctica guiada, práctica autónoma y consolidación (≥ 80 %).
- **Práctica**: tarjetas con repetición espaciada, escuchas con transcripción desbloqueable, conversación con interlocutor IA, redacciones corregidas y puntos débiles con ejercicios específicos.
- **Progreso**: competencias, horas de estudio activo real, historial de errores y evaluaciones, y previsión orientativa por nivel.
- **Código de progreso**, como las contraseñas de los videojuegos clásicos: un código corto (12 a 20 caracteres, por ejemplo `22TR-0000-0FBW`) que se renueva al avanzar y permite recuperar el progreso en cualquier dispositivo, dentro o fuera de Claude.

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

Versión, fecha de inicio, nivel de partida, módulo y paso en curso, minutos estudiados (en tramos de 15) y un bit por módulo superado, más una suma de control de 10 bits que detecta más del 99 % de los errores de un carácter. Se escribe en base 32 de Crockford (sin I, L, O ni U); se aceptan minúsculas, espacios y la O en lugar del 0.

No caben el calendario de cada tarjeta ni el historial de errores. Al restaurar, los módulos superados reciben un repaso de confirmación en los días siguientes y su vocabulario vuelve a las tarjetas. El orden de módulos del código está congelado en `js/code.js`: los módulos nuevos se añaden al final.

## Ejecutar en local

No hay paso de compilación: son módulos ES y archivos JSON.

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

Hace falta servirla por HTTP (no con `file://`), porque carga el contenido con `fetch`.

## Estructura

```
index.html          Estructura y estilos
js/
  app.js            Interfaz: vistas, ejercicios, sesiones y enrutado por hash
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
tests/              Validador de contenido, pruebas del motor y prueba de extremo a extremo
docs/REGISTRO.md    Implementado, pendiente y problemas detectados
```

## Añadir una lección

1. Crea `data/lessons/<id>.json` con el mismo esquema que las existentes: `intro`, `objectives`, `theory`, `examples`, `vocab`, `guided`, `autonomous`, `consolidation`, `listening`, `production` y `summary`.
2. Añade el `id` al array `lessons` del módulo en `data/curriculum.json`.
3. Añade las palabras nuevas a `data/vocab.json` y, si hace falta, nuevas etiquetas de error en `tags`.
4. Ejecuta `npm run validate`.

Tipos de ejercicio: `mc` (opción múltiple), `fill` (completar con `___`), `translate` (español → italiano), `order` (ordenar palabras) y `error` (detectar la palabra incorrecta).

## Pruebas

```bash
npm run validate   # coherencia del contenido: respuestas, etiquetas, vocabulario, prerrequisitos
npm test           # motor pedagógico y códigos de progreso
npm run e2e        # flujos completos en Chromium (requiere: pip install playwright && playwright install chromium)
```

`tests/e2e.py` prueba la versión de Claude simulando la base de datos, la IA y la voz con `tests/mock.js`. `tests/e2e_web.py` prueba la versión web: guarda en el navegador, recarga, borra los datos y recupera con el código.

## Licencia

Sin licencia definida todavía. Si el repositorio va a ser público, elige una antes de publicarlo.
