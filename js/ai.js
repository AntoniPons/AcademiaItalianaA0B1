// ai.js — Claude como profesor: corrección de textos, conversación y voz.
// Si la capacidad no está disponible en esta vista, las funciones lo indican y la UI oculta esas opciones.

let samp, tts;
export async function getSample() { if (samp === undefined) { try { samp = (await window.claude?.use?.('sample')) || null; } catch { samp = null; } } return samp; }
export async function getTTS() { if (tts === undefined) { try { tts = (await window.claude?.use?.('tts')) || null; } catch { tts = null; } } return tts; }

export function aiError(e) {
  if (e?.code === 'not_granted') { samp = null; return 'La corrección con IA está desactivada en esta vista.'; }
  if (e?.code === 'rate_limited') return 'Has hecho muchas peticiones seguidas. Espera un poco y vuelve a intentarlo.';
  return 'No se ha podido contactar con el profesor IA. Inténtalo de nuevo.';
}

const ERROR_SHAPE = `{"original":"fragmento exacto del texto del estudiante","correct":"versión correcta","type":"gramatica|conjugacion|concordancia|vocabulario|ortografia|registro|preposicion|articulo|sintaxis|naturalidad","severity":"grave|menor|poco natural","explanation":"por qué es un error, en español","rule":"regla aplicable, en español","tag":"TAG"}`;

const RULES = `Corrige con rigor: no aceptes un error porque se entienda. Distingue «grave» (impide o distorsiona la comunicación, o es básico para su nivel), «menor» y «poco natural» (correcto, pero un nativo no lo diría así). Presta especial atención a la transferencia del español: preposiciones, falsos amigos, essere/avere, artículos, concordancia, orden de los pronombres y calcos. No inventes errores: si algo es correcto, no lo marques. Las explicaciones, en español, claras y breves. Usa como referencia el italiano estándar (Treccani, Accademia della Crusca).`;

export async function correctWriting({ level, task, text, known, tags }) {
  const s = await getSample(); if (!s) throw { code: 'not_granted' };
  const prompt = `Eres profesor nativo de italiano y corriges a un estudiante hispanohablante de nivel ${level} (MCER).
Tarea que tenía: «${task}».
Contenidos que ya ha estudiado: ${known}.
Texto del estudiante:
<<<
${text}
>>>
${RULES}
En "tag" usa una de estas claves si encaja: ${tags.join(', ')}; si no, "otro".
Devuelve SOLO un objeto JSON con esta forma:
{"score": número de 0 a 10 (10 = sin errores y natural para su nivel), "summary": "valoración global en 1 o 2 frases", "errors": [${ERROR_SHAPE}], "corrected": "texto completo corregido", "natural": "versión más natural del mismo nivel", "strengths": ["punto fuerte"], "next": "un consejo concreto para mejorar"}`;
  return s.json(prompt, { modelTier: 'default' });
}

export function chatSystem(sc, level, known) {
  return `Vamos a practicar conversación en italiano. Tú eres: ${sc.role} Situación: ${sc.situation}
El estudiante es hispanohablante de nivel ${level} (MCER) y conoce estos contenidos: ${known}. Su objetivo: ${sc.goal}
Reglas:
1. Habla solo en italiano, con 1 a 3 frases cortas y vocabulario de su nivel.
2. Termina casi siempre con una pregunta para que el estudiante tenga que producir.
3. NO corrijas sus errores durante la conversación: la corrección llegará al final.
4. Si escribe en español o se bloquea, responde en italiano muy sencillo y añade entre paréntesis una pista breve en español.
5. Mantén el personaje y la situación. Sin emojis ni acotaciones.
Empieza tú con un saludo adecuado a la situación.`;
}

export async function chatReply(messages) {
  const s = await getSample(); if (!s) throw { code: 'not_granted' };
  const r = await s(messages, { modelTier: 'default', cache: false });
  return (r.text || '').trim();
}

export async function evaluateChat({ level, sc, transcript, tags }) {
  const s = await getSample(); if (!s) throw { code: 'not_granted' };
  const prompt = `Analiza esta conversación de práctica en italiano. El estudiante (E) es hispanohablante de nivel ${level}; el interlocutor (I) es un nativo que interpreta: ${sc.role}. Objetivo del estudiante: ${sc.goal}
Conversación:
<<<
${transcript}
>>>
Corrige SOLO las intervenciones del estudiante. ${RULES}
En "tag" usa una de estas claves si encaja: ${tags.join(', ')}; si no, "otro".
Devuelve SOLO un objeto JSON:
{"communication": 0-10 (¿consiguió su objetivo comunicativo?), "accuracy": 0-10 (corrección gramatical y léxica para su nivel), "fluency": 0-10 (extensión, variedad, autonomía sin pasar al español), "summary": "valoración en 1 o 2 frases", "errors": [${ERROR_SHAPE}], "useful": [{"it": "expresión útil que podría haber usado", "es": "traducción"}], "next": "un consejo concreto"}`;
  return s.json(prompt, { modelTier: 'default' });
}

export async function checkTranslation({ prompt, expected, answer }) {
  const s = await getSample(); if (!s) throw { code: 'not_granted' };
  return s.json(`Un estudiante hispanohablante traduce al italiano.
Frase en español: «${prompt}»
Una respuesta correcta posible: «${expected}»
Respuesta del estudiante: «${answer}»
¿Es correcta y natural en italiano estándar con el mismo significado? Acepta variantes correctas (orden, sinónimos, pronombre explícito). Rechaza errores de gramática, de ortografía (tildes y apóstrofos incluidos) o de significado.
Devuelve SOLO JSON: {"valid": true o false, "explanation": "en español, una o dos frases"}`, { modelTier: 'default' });
}

/* ---------- Voz ---------- */
export async function speak(textOrLines, rate = 1) {
  const t = await getTTS(); if (!t) throw { code: 'no_tts' };
  const lines = Array.isArray(textOrLines) ? textOrLines.map(l => ({ text: l.text, voice: l.voice, language: 'it', rate })) : [{ text: textOrLines, language: 'it', rate }];
  return t.speak(lines);
}
export async function stopSpeaking() { const t = await getTTS(); try { t?.stop(); } catch { } }
