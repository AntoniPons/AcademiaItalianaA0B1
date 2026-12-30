# Italiano B1 · Academia personal

Academia web para que un hispanohablante aprenda italiano de A0 a B1 (MCER) con un plan de dos horas semanales. Incluye prueba de nivel, ruta de aprendizaje, lecciones que van de la teoría a la práctica, tarjetas con repetición espaciada, escuchas, conversación y corrección de textos con IA.

## Funcionalidades

- **Prueba de nivel**: 50 preguntas de A0 a B1, con lectura y redacción opcional. Fija el punto de partida y da por superados los módulos que se dominan; esos módulos se confirman con un repaso a los 7 días.
- **Plan semanal**: cuatro sesiones de 30 minutos (gramática, vocabulario, escucha y conversación, consolidación). El reparto cambia según los resultados y las sesiones no hechas se recolocan dentro de la semana.
- **Ruta A0 → B1**: 43 módulos con prerrequisitos. Un repaso fallado bloquea los módulos que dependen de ese tema.
- **Lecciones TEORÍA → PRÁCTICA** en 7 pasos: introducción, teoría, ejemplos, vocabulario, práctica guiada, práctica autónoma y consolidación (≥ 80 %).
- **Práctica**: tarjetas con repetición espaciada, escuchas con transcripción desbloqueable, conversación con interlocutor IA, redacciones corregidas y puntos débiles con ejercicios específicos.
- **Progreso**: competencias, horas de estudio activo real, historial de errores y evaluaciones, y previsión orientativa por nivel.

Estado del contenido: 6 de los 43 módulos tienen lecciones completas (pronunciación, saludos, essere, avere, artículos determinados, indeterminados y plural). El resto aparece como «En preparación». Ver [docs/REGISTRO.md](docs/REGISTRO.md).

## Dónde funciona cada cosa

La app está pensada para ejecutarse como **artefacto de Claude** (claude.ai), que aporta:

| Capacidad | Uso en la app |
|---|---|
| `db` + `user` | Progreso guardado en un espacio privado por usuario (`data/users/<id>/`) |
| `sample` | Corrección de redacciones, conversación y validación de traducciones |
| `tts` | Lectura en voz alta de diálogos, ejemplos y vocabulario |

Fuera de Claude (por ejemplo en GitHub Pages o en local) **no existe `window.claude`**: la app funciona en modo memoria y lo avisa con un banner. Se pueden hacer la prueba de nivel, las lecciones, las tarjetas y las escuchas (en modo lectura), pero el progreso se pierde al cerrar y no hay IA ni voz. Para usarla de forma independiente habría que conectar `js/store.js` a otra persistencia (localStorage o Supabase) y `js/ai.js` a una API propia.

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
  store.js          Persistencia (base de datos del artefacto; modo memoria si no está)
  ai.js             Profesor IA y voz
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
npm test           # motor pedagógico
npm run e2e        # flujo completo en Chromium (requiere: pip install playwright && playwright install chromium)
```

La prueba de extremo a extremo simula la base de datos, la IA y la voz con `tests/mock.js`.

## Licencia

Sin licencia definida todavía. Si el repositorio va a ser público, elige una antes de publicarlo.
