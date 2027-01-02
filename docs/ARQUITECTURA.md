# Cómo funciona Word gym

Guía de la app por dentro: qué piezas tiene, dónde está cada una, qué hace la IA y qué hace el cálculo. Los ejemplos con números son inventados.

> Los enlaces a `obsidian-estudio` solo abren con la cuenta del dueño, porque ese repositorio es privado.

## 1. La idea en una frase

La app no tiene servidor ni base de datos. Es una página que lee y escribe archivos en un repositorio privado de GitHub, y unas tareas automáticas trabajan sobre esos mismos archivos cuando la app está cerrada.

```mermaid
flowchart LR
  subgraph D[Tu celular, tablet o PC]
    APP[Word gym: la página]
    CAL[Cálculo de pesos]
    AG[Equipo de agentes]
  end
  subgraph G[GitHub]
    PUB[(word-gym: código, público)]
    PRI[(obsidian-estudio: tu memoria, privado)]
    ACT[Actions: tareas automáticas]
  end
  GEM[Gemini]
  TUT[Obsidian y Antigravity]
  PUB -->|GitHub Pages sirve la página| APP
  APP <-->|lee tu progreso, guarda cada ronda| PRI
  APP --- CAL
  APP --- AG
  AG <-->|preguntas| GEM
  ACT <-->|actualiza tu memoria| PRI
  ACT <-->|escribe contenido y revisa| GEM
  ACT -->|notificación| APP
  TUT <--> PRI
```

| Repositorio        | Qué guarda                                                                                | Quién lo ve   |
| :----------------- | :---------------------------------------------------------------------------------------- | :------------ |
| `word-gym`         | Solo el código. Ningún dato personal                                                      | Todos         |
| `obsidian-estudio` | Palabras, respuestas, textos, audios, instrucciones de los agentes y las skills del tutor | Solo su dueño |

## 2. Qué pasa cuando respondes una pregunta

```mermaid
sequenceDiagram
  participant T as Tú
  participant A as La app
  participant I as Gemini
  participant R as Repositorio privado
  participant X as Actions
  T->>A: Escribes una respuesta
  A->>A: El código la compara con las respuestas válidas
  opt No coincide, pero podría ser válida
    A->>I: Corrector: ¿también está bien?
    I-->>A: Sí o no, y por qué
  end
  A-->>T: Corrección con explicación
  A->>R: Al terminar, un archivo nuevo en app-inbox
  R->>X: Ese archivo despierta la tarea "Save app rounds"
  X->>R: Suma la ronda al progreso, recalcula los pesos y borra el archivo
```

Cada ronda es **un archivo nuevo**, y nunca se edita uno que otro dispositivo pueda estar usando. Por eso puedes practicar en el celular y en la tablet sin que se pisen.

### Señal mala o sin conexión

- La página la guarda [`sw.js`](../sw.js). Espera la red segundo y medio; si no llega, abre la que ya tienes y la nueva queda para la próxima vez.
- [`offline-copy.js`](../src/services/offline-copy.js) guarda la última copia de cada archivo que la app leyó. **La app siempre abre con esa copia**, sin esperar a GitHub.
- [`memory.js`](../src/services/memory.js) pide después todos los archivos a la vez y cambia los datos de una sola vez. Si estás en medio de una actividad, espera a que termines.
- [`new-rounds.js`](../src/store/new-rounds.js) hace que cada ronda cuente una sola vez, esté en el dispositivo, en camino o ya en tu progreso.
- Si GitHub no responde, la pantalla dice de cuándo es la copia. Lo que practicas queda en el dispositivo y sale solo cuando vuelve la conexión.
- El Coach y la corrección de speaking y writing sí necesitan internet. Los audios guardados en GitHub no se copian: sin conexión lee la voz del dispositivo.

## 3. Las capas del código

El código de la app está en [`src/`](../src), en ocho carpetas. La regla: **cada capa solo puede usar las que tiene debajo**. Así, un cambio en una pantalla no puede romper el cálculo, y el cálculo se prueba sin abrir un navegador.

```mermaid
flowchart TD
  M[main.js: arranca y conecta todo] --> F
  F[features: una carpeta por función de la app] --> U[ui: piezas visuales compartidas]
  U --> S[services: GitHub, Gemini, voz, micrófono, avisos]
  S --> T[store: tus datos y lo que se decide con ellos]
  T --> C[core: reglas del inglés y del IELTS]
  C --> A[agent: agentes y pesos]
  A --> L[lib: utilidades sin tema]
```

| Capa                           | Qué hay                                                      | ¿Conoce la página?                  |
| :----------------------------- | :----------------------------------------------------------- | :---------------------------------- |
| [`features/`](../src/features) | Las pantallas: `round`, `speaking`, `coach`, `exam`, `home`… | Sí                                  |
| [`ui/`](../src/ui)             | Iconos, gráficas, reloj, cabecera, ayuda                     | Sí                                  |
| [`services/`](../src/services) | Lo que habla con el exterior                                 | Sí                                  |
| [`store/`](../src/store)       | Un solo objeto con el estado, la racha, qué ejercicio toca   | Solo para guardar en el dispositivo |
| [`core/`](../src/core)         | Corregir una oración, los tiempos verbales, las bandas       | No                                  |
| [`demo/`](../src/demo)         | Datos inventados para la demo                                | No                                  |
| [`agent/`](../src/agent)       | Los agentes y el modelo de pesos                             | No                                  |
| [`lib/`](../src/lib)           | Texto, fechas, azar, HTML                                    | Lo mínimo                           |

La regla no depende de la buena voluntad: [`eslint.config.mjs`](../eslint.config.mjs) rechaza una importación en la dirección equivocada, y [`architecture.test.mjs`](../tests/unit/architecture.test.mjs) rechaza los círculos.

Las pantallas se abren unas a otras por medio de [`ui/navigation.js`](../src/ui/navigation.js), una lista de pantallas que `main.js` llena al arrancar. Por eso ninguna función necesita importar a otra solo para abrirla.

[`tools/build.mjs`](../tools/build.mjs) une todo en un solo `index.html`, y GitHub Pages lo publica.

### Las tareas automáticas, con las mismas capas

Lo que trabaja con la app cerrada está en Python, en el repositorio privado, y sigue la misma idea: `domain` (reglas), `adapters` (archivos, Gemini, avisos), `services` (un trabajo en cada archivo) y `cli` (los comandos). Su [guía](https://github.com/JuanCOD001116/obsidian-estudio/blob/main/.agents/skills/study/README.md) dice dónde cambiar cada cosa.

### Dónde está cada función

| En la app                                         | Archivo                                                                                                                                                                                               |
| :------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leer tu memoria y guardar cada ronda              | [`memory.js`](../src/services/memory.js), [`outbox.js`](../src/services/outbox.js), [`github.js`](../src/services/github.js)                                                                          |
| Racha                                             | [`streak.js`](../src/store/streak.js)                                                                                                                                                                 |
| IPA y voces                                       | [`dictionary.js`](../src/services/dictionary.js), [`speech.js`](../src/services/speech.js), [`pronunciation.js`](../src/ui/pronunciation.js)                                                          |
| Qué ejercicio toca y su dificultad                | [`selection.js`](../src/store/selection.js)                                                                                                                                                           |
| Una ronda, pregunta por pregunta                  | [`features/round/`](../src/features/round)                                                                                                                                                            |
| Cada tipo de pregunta                             | [`round/questions/`](../src/features/round/questions)                                                                                                                                                 |
| Corregir una oración y reconocer el tiempo verbal | [`sentence-check.js`](../src/core/sentence-check.js), [`verb-tenses.js`](../src/core/verb-tenses.js)                                                                                                  |
| Aprender lo que guardaste                         | [`features/lessons/`](../src/features/lessons)                                                                                                                                                        |
| Listening, números y reading                      | [`listening.js`](../src/features/listening/listening.js), [`numbers.js`](../src/features/listening/numbers.js), [`reading.js`](../src/features/reading/reading.js)                                    |
| Speaking, writing y pronunciación                 | [`speaking.js`](../src/features/speaking/speaking.js), [`writing.js`](../src/features/writing/writing.js), [`sounds.js`](../src/features/sounds/sounds.js)                                            |
| Exámenes                                          | [`sunday-exam.js`](../src/features/exam/sunday-exam.js), [`full-exam.js`](../src/features/exam/full-exam.js)                                                                                          |
| **My feedback** y _Say it better_                 | [`features/feedback/`](../src/features/feedback), [`feedback-card.js`](../src/core/feedback-card.js), [`habits.js`](../src/agent/habits.js), [`feedback.js`](../src/store/feedback.js)                |
| **El modelo que aprende de tus respuestas**       | [`learner.js`](../src/agent/learner.js) (el modelo), [`learner.js`](../src/store/learner.js) (el diario de respuestas)                                                                                |
| **El informe al terminar**                        | [`debrief-facts.js`](../src/core/debrief-facts.js) (compara), [`debrief.js`](../src/agent/debrief.js) (lo explica), [`features/debrief/`](../src/features/debrief)                                    |
| **El nivel de cada skill**                        | [`skill-level.js`](../src/core/skill-level.js) (el cálculo), [`skill-page.js`](../src/features/progress/skill-page.js)                                                                                |
| **El micrófono y lo que entendió**                | [`recorder.js`](../src/services/recorder.js), [`voice-audio.js`](../src/services/voice-audio.js), [`listener.js`](../src/services/listener.js), [`mic-test.js`](../src/features/speaking/mic-test.js) |
| Coach                                             | [`features/coach/`](../src/features/coach)                                                                                                                                                            |
| Armar una sesión                                  | [`session-plan.js`](../src/features/practise/session-plan.js), [`session-builder.js`](../src/features/practise/session-builder.js)                                                                    |
| **Lo más débil**                                  | [`weak-points.js`](../src/store/weak-points.js), [`weakest.js`](../src/features/practise/weakest.js)                                                                                                  |
| **El camino del día**                             | [`day-path.js`](../src/features/home/day-path.js)                                                                                                                                                     |
| **Plan por semanas**                              | [`week-plan.js`](../src/core/week-plan.js) (el cálculo), [`exam-plan.js`](../src/store/exam-plan.js) (tus datos), [`plan.js`](../src/features/plan/plan.js) (la pantalla)                             |
| **Misiones, historia, candados y cofres**         | [`missions.js`](../src/features/home/missions.js), [`features/story/`](../src/features/story), [`rewards.js`](../src/store/rewards.js), [`locks.js`](../src/store/locks.js)                           |
| Escudos de la racha, y qué día cuenta             | [`shields.js`](../src/core/shields.js), [`study-day.js`](../src/core/study-day.js), [`streak.js`](../src/store/streak.js)                                                                             |
| Tú contra tú                                      | [`then-and-now.js`](../src/store/then-and-now.js)                                                                                                                                                     |
| Trabajar sin conexión                             | [`offline-copy.js`](../src/services/offline-copy.js), [`sw.js`](../sw.js)                                                                                                                             |
| Registro de errores                               | [`error-log.js`](../src/services/error-log.js), [`error-text.js`](../src/core/error-text.js)                                                                                                          |
| **Tocar palabras en cualquier texto**             | [`features/touch/`](../src/features/touch), [`expressions.js`](../src/core/expressions.js), [`picked-words.js`](../src/services/picked-words.js)                                                      |
| **Ronda de 10**                                   | [`features/ten-questions/`](../src/features/ten-questions)                                                                                                                                            |
| Notificaciones                                    | [`push.js`](../src/services/push.js), [`sw.js`](../sw.js)                                                                                                                                             |

## 4. Los agentes

Un agente aquí es una pregunta a Gemini con un solo trabajo, sus propias instrucciones, un tamaño de modelo y un límite diario. Solo el **Coach** es un agente completo: decide qué herramienta usar, mira el resultado y sigue, con un máximo de 5 pasos.

| Agente     | Cuándo trabaja                                                                                        | Modelo primero |
| :--------- | :---------------------------------------------------------------------------------------------------- | :------------- |
| Corrector  | Tu respuesta no es la esperada, pero podría valer. También corrige cada mensaje que escribes al Coach | Pequeño        |
| Revisor    | Resuelve lo que otro agente escribió, sin ver la respuesta, y quita lo dudoso                         | Pequeño        |
| Buscador   | Tocas o seleccionas palabras mientras lees: encuentra la expresión completa y quita lo que sobra      | Pequeño        |
| Detective  | Fallaste y el código no sabe por qué                                                                  | Mediano        |
| Profesor   | Explica las palabras y oraciones que guardas                                                          | Mediano        |
| Oyente     | Escribe lo que dijiste, sin corregirlo, y marca lo que no oyó bien                                    | Mediano        |
| Informador | Al terminar una práctica, explica los números que el código ya comparó                                | Mediano        |
| Examinador | Corrige tu voz y tus textos, con bandas estimadas                                                     | Mediano        |
| Escritor   | Crea ejercicios y textos con tus palabras                                                             | Mediano        |
| Coach      | Conversa contigo y organiza la lección                                                                | Mediano        |

"Pequeño" y "mediano" son `gemini-3.1-flash-lite` y `gemini-3.5-flash-lite`. Si uno no responde, prueba el siguiente. Se cambia en [`config.json`](https://github.com/JuanCOD001116/obsidian-estudio/blob/main/00-System/agent/config.json).

### Primero el código, después la IA

```mermaid
flowchart TD
  F[Fallaste una pregunta] --> C{¿El código sabe por qué?}
  C -->|Mayúscula, ortografía, 15 por 50, mismo error de antes| R[Explicación del código: inmediata y sin gastar cuota]
  C -->|No| V{¿Vale la pena preguntar?}
  V -->|Varios fallos sin explicar, o se repite| D[Detective]
  V -->|No| B[Queda un botón para pedirla]
  D --> E[Explicación de Gemini: causa, regla y truco]
```

### Qué pasa cuando tocas una palabra

```mermaid
flowchart TD
  T[Tocas o seleccionas algo] --> X{¿Estás en un ejercicio IELTS?}
  X -->|Sí| L[Solo se guarda. El significado sale al terminar]
  X -->|No| K{¿Ya se sabe qué es ahí?}
  K -->|La historia lo trae, o es una palabra tuya| R[Sale al instante, sin IA]
  K -->|No| B[Buscador: lee la oración entera]
  L --> B
  B --> C{¿Sus piezas están en la oración y alrededor de lo que tocaste?}
  C -->|Sí| V[Entra en tu vocabulario con su significado y esa oración]
  C -->|No, o no hay conexión| G[Se guarda en tu lista tal como lo elegiste]
```

La IA propone y el código comprueba ([`finder.js`](../src/agent/finder.js)): una expresión que no está en la oración nunca llega a la pantalla.

### Las herramientas del Coach

El Coach no recibe toda tu memoria. La consulta con herramientas:

- **Leer:** `find_words`, `word_details`, `recent_mistakes`, `count_mistakes`, `weak_points`, `my_feedback`, `my_habits`, `new_exercises`, `read_skill`
- **Proponer un cambio:** `save_word`, `record_answer`, `remember`, `suggest_activity`

Las que cambian algo solo lo anotan. La app lo guarda cuando la conversación terminó bien, así que un fallo a mitad de camino no deja datos a medias.

### La memoria de feedback

Todo lo que un agente te dice sobre cómo hablar o escribir mejor termina en una **tarjeta**: tu frase, cómo suena mejor, cada cambio con su razón y el consejo.

```mermaid
flowchart TD
  E[Ejercicios: speaking, writing, tus oraciones, planes de ensayo] --> T[Tarjeta]
  C[Chat del Coach y mensajes al tutor] --> T
  T --> S[My feedback: solo los ejercicios]
  T --> H[Hábitos: qué repites, contado sin IA]
  T --> P[Retrato: cómo suenas]
  P --> V{¿Cita tus palabras exactas?}
  V -->|No| X[Se descarta]
  V -->|Sí| K[Lo leen el Coach, el detective y el plan de la mañana]
  H --> K
  H --> N[Frases nuevas sobre lo que repites]
  S --> B[Say it better]
  N --> B
  B -->|vuelve a 1, 3, 7, 16 y 35 días| T
```

- **Un hábito se cierra con hechos:** ocho textos limpios en tres días distintos. El tiempo solo no cierra nada.
- **Lo que suena raro va aparte:** una frase puede estar bien y sonar traducida. No cuenta como error.
- **"Entrenar" al Coach** aquí es darle memoria. El modelo de Gemini no cambia por dentro: lee tus tarjetas, tus hábitos y tu retrato antes de responder.

- **La estrella es una prioridad, no una debilidad.** Lo que marcas como favorito vuelve un poco antes y el Coach sabe que te importa, pero no cambia tus números. Está en [`favourites.js`](../src/store/favourites.js).

[Por qué es así](decisions/0009-one-memory-of-feedback.md).

### Dónde ver cada pieza

| Pieza                                                 | Archivo                                                                                            |
| :---------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| La única puerta a Gemini: turnos, descansos y límites | [`gemini.js`](../src/agent/gemini.js)                                                              |
| El equipo que usan las pantallas                      | [`coach.js`](../src/agent/coach.js)                                                                |
| El ciclo pensar, usar herramienta, mirar, responder   | [`loop.js`](../src/agent/loop.js)                                                                  |
| Las herramientas                                      | [`tools.js`](../src/agent/tools.js), [`tools/`](../src/agent/tools)                                |
| Lo que el código explica sin IA                       | [`known.js`](../src/agent/known.js)                                                                |
| La pregunta del detective y qué se acepta             | [`diagnosis.js`](../src/agent/diagnosis.js)                                                        |
| Textos a tu medida, con segundo lector                | [`reader.js`](../src/agent/reader.js)                                                              |
| Las instrucciones, en texto que puedes editar         | [`coach.md`](https://github.com/JuanCOD001116/obsidian-estudio/blob/main/00-System/agent/coach.md) |

## 5. El modelo que decide qué te sale

Está en un solo archivo, [`mastery.js`](../src/agent/mastery.js). Es **estadística, no una red neuronal**: una media con prior al estilo Beta-Bernoulli, a la que se le añade olvido. No usa IA, así que no puede inventar un número. Sí puede equivocarse si hay pocos datos, y por eso también calcula su propia duda.

Trabaja con 8 áreas (listening, reading, writing, speaking, grammar, words, sentences, sounds) y con las partes de cada una: la parte 3 de listening, los números, el pasado perfecto, las comas.

### Los cinco pasos

1. **Evidencia.** Cada respuesta cuenta. Recordar una palabra vale 1; elegirla entre opciones, 0.85; con ayuda, 0.4; fallar, 0. Un acierto en un texto difícil vale más que en uno fácil.
2. **Media con olvido.** Una respuesta pierde la mitad de su peso en 45 días.

   `peso = preguntas × 0.5 ^ (días / 45)`

   `media = (4 × valor inicial + N × media ponderada) / (4 + N)`

   `N` es el número de preguntas. Ese 4 evita que tres aciertos con suerte te declaren experto.

3. **Duda.** `duda = raíz(4 / (4 + suma de pesos))`. Vale 1 si nunca lo mediste y baja con cada respuesta. El tiempo sube la duda, pero no mejora tu nota.
4. **Cercanía a la meta.** De 0 a 1. En listening y reading, los aciertos se pasan a banda con una tabla aproximada, y 1 es banda 7. En palabras y gramática, 1 es 85 % de aciertos.
5. **Prioridad.**

   `prioridad = importancia × (1 − cercanía + 0.4 × duda) × descanso`

   Las cuatro habilidades del examen pesan 1; gramática y palabras, 0.75; oraciones, 0.65; pronunciación, 0.55. El descanso baja lo que entrenaste hoy o ayer, para que una sola debilidad no se coma la semana.

La parte de cada área es su prioridad elevada a 1.5, dividida por la suma de todas.

### Un ejemplo

Resultados inventados, de hace 5 o 6 días:

| Área      | Resultado | Cercanía | Duda | Prioridad | De 8 preguntas |
| :-------- | :-------- | -------: | ---: | --------: | -------------: |
| Speaking  | banda 5.5 |     0.58 | 0.59 |      0.65 |              2 |
| Listening | 16 de 40  |     0.50 | 0.31 |      0.63 |              2 |
| Writing   | banda 6   |     0.67 | 0.59 |      0.57 |              2 |
| Reading   | 28 de 40  |     0.87 | 0.31 |      0.26 |              1 |
| Sentences | 14 de 20  |     0.81 | 0.42 |      0.23 |              1 |

Listening tiene la nota más baja, pero speaking queda primero por poco: hay menos evidencia y más duda. Gramática, palabras y pronunciación están cerca de la meta y no reciben ninguna de estas 8. Las otras 2 preguntas de la ronda son siempre algo nuevo.

### Dónde se aplica

| Dónde                          | Qué decide                                                                                                       |
| :----------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| Ronda de 10                    | Cuántas preguntas de cada habilidad: `deal()`                                                                    |
| Camino del día y sesiones      | Cuántos minutos para cada una: `spread()`                                                                        |
| Botón _Your weakest here_      | Qué parte entrenar                                                                                               |
| Rondas de palabras y gramática | Los temas débiles salen antes                                                                                    |
| Ejercicios y audios nuevos     | GitHub empieza por lo que más fallas                                                                             |
| Coach                          | Lee los pesos con `weak_points`, no los calcula                                                                  |
| Tu tutor de Antigravity        | Lee [`weak-points.json`](https://github.com/JuanCOD001116/obsidian-estudio/blob/main/00-System/weak-points.json) |

GitHub usa el mismo código por medio de [`tools/weak-points.mjs`](../tools/weak-points.mjs). Hay un solo cálculo.

### La parte que aprende

`tune()` recorre tus respuestas en orden y trata de predecir las de cada día solo con lo que se sabía antes. Prueba 20 combinaciones de memoria y confianza, y se queda con la que menos se equivoca. Solo actúa con 200 respuestas comparables y si mejora de verdad. Es aprendizaje automático sencillo: ajusta dos parámetros con tus datos.

### El modelo que se tiene que ganar el puesto

[`learner.js`](../src/agent/learner.js) es una regresión logística escrita desde cero, que calcula la probabilidad de que aciertes una pregunta **antes** de que la respondas. Mira 11 señales: cuántas veces acertaste esa palabra, hace cuántos días, su nivel, la dificultad, si hay opciones o la tienes que recordar, y cómo vas en ese tema.

1. Cada respuesta se guarda con lo que se sabía un segundo antes, en `00-System/answers/`.
2. GitHub entrena el modelo con las respuestas viejas y lo examina con las nuevas, que no ha visto.
3. **Solo trabaja si pasa:** 300 respuestas o más, y un error al menos 2 % menor que el de la regla simple. Si un día deja de ganar, se apaga solo.
4. Cuando trabaja, busca preguntas que tengas un 80 % de probabilidad de acertar.

En _Progress_ se ve cuántas respuestas lleva y si ya gana. [Por qué es así](decisions/0010-a-model-that-earns-its-place.md).

### El plan por semanas

- **Cuántas prácticas.** Se decide con lo que se sabía el lunes, así que no cambia mientras entrenas. Reparte tus minutos según lo que más necesitas.
- **La banda de cada semana.** Es una línea recta desde tu primera medida hasta tu meta, una semana antes del examen. Si estás a más de un cuarto de banda por debajo, dice que vas atrasado.
- **Lo que no se ha medido.** Una habilidad con menos de 5 respuestas, o sin práctica en 60 días, entra en el camino del día: una con 15 minutos, dos con una hora y tres con dos horas.

### Las lecciones que crecen solas

Cada lección tiene su propia cuenta: el deletreo, los precios, la parte 3 del listening, los ensayos de dos opiniones, _ship / sheep_, los verbos de cada tema o cada sección de las notas. Son más de 180, y ninguna suma con otra.

```mermaid
flowchart LR
  R[Terminas algo] --> C[GitHub cuenta cada lección, sin IA]
  C --> P{¿Llegó al 80 %?}
  P -->|No| F[Nada]
  P -->|Sí| T[Tanda nueva: mitad temas nuevos, mitad parecidos a los que ya hiciste]
  T --> S[Un segundo lector la resuelve sin ver las respuestas]
  S --> D{¿Ya existe?}
  D -->|Sí| X[No se guarda]
  D -->|No| V[Entra en la app, y tu porcentaje baja]
  V --> R
```

- **Lo parecido** sale de lo que peor te fue.
- **Sin progreso nuevo no hay otra tanda**, así que no puede quedar en un bucle.
- **Límite:** 45 preguntas a Gemini al día. Lo que falta sigue a la mañana siguiente.
- **Sin IA:** los pares de sonidos y los finales "-ed" salen de los diccionarios. Los mapas no crecen solos, porque se dibujan a mano.

El código está en el repositorio privado: `domain/growth.py` (la regla), `services/sections.py` (las lecciones) y `services/growth.py` (el trabajo). En la app: [`growth.js`](../src/ui/growth.js) y [`lesson.js`](../src/features/practise/lesson.js). [Por qué es así](decisions/0008-lessons-that-grow-at-80.md).

### Una palabra no se guarda dos veces

[`same-word.js`](../src/core/same-word.js) dice si dos formas son la misma: _switched on_ y _to switch on_ sí, _run out_ y _run in_ no. La app lo mira antes de guardar y GitHub antes de escribir, con la misma tabla de pruebas.

### Las recompensas

- **Capítulos:** cada día que cuenta (10 respuestas o 15 minutos) abre uno. No se pierden: si no lo lees, sigue abierto.
- **Candados:** cada cinco capítulos. El código busca las reglas que más rompes al escribir y las palabras que más fallas en 30 días, y elige una oración distinta para cada una.
- **Predicción:** al terminar un capítulo puedes escribir qué crees que pasará. El corrector revisa tu inglés, y esos errores alimentan el siguiente candado.
- **Cofres:** salen del número que da la fecha, así que el de hoy es igual en todos tus dispositivos. Nunca sale algo que ya tienes.
- **Días de descanso:** cinco días de estudio ganan uno, y guardas hasta dos. El repositorio privado hace la misma cuenta en Python, y los dos se prueban con la misma tabla de ejemplos.

[Por qué es así, y qué no hace a propósito](decisions/0006-rewards-that-follow-learning.md).

### Repaso espaciado

Es otro cálculo, para **cuándo** vuelve cada palabra. Si aciertas, el intervalo crece: 1, 3, 7, 14, 30, 60 y 90 días. Si fallas, baja dos niveles y vuelve mañana.

### Dónde sí hay redes neuronales

En modelos ya entrenados por otros: Gemini, que entiende y escribe, y Kokoro, que da voz a los audios nuevos en GitHub. Ninguno se entrena con esta app.

## 6. Lo que trabaja con la app cerrada

| Tarea de GitHub           | Cuándo                                         | Qué hace                                                                                              |
| :------------------------ | :--------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| Save app rounds           | Al terminar una ronda                          | Suma la ronda, recalcula los pesos y los mensajes                                                     |
| Daily words               | 8:30 a. m.                                     | Palabras del día, hábitos, retrato, plan del Coach y los mensajes de tres días                        |
| Messages of the day       | Si cambian los textos, o estudias con el tutor | Vuelve a preparar los mensajes                                                                        |
| New exercises             | 9:10 a. m.                                     | Frases sobre tus hábitos, ejercicios para las palabras que tienen pocos, y lo que falte de las tandas |
| New batch for a section   | Al llegar al 80 % de una lección               | Escribe su tanda nueva                                                                                |
| Voices for the new audios | Cuando hay un audio nuevo                      | Le pone voz con Kokoro                                                                                |
| Listening audio           | Dos veces al día                               | Cambia unas voces por las de Gemini                                                                   |
| Second reader             | 4:17 a. m.                                     | Responde lo nuevo sin ver las respuestas y retira lo dudoso                                           |
| Pronunciation             | Cuando hay palabras nuevas                     | Escribe su IPA con diccionarios                                                                       |
| Weekly check              | Domingo por la tarde                           | Resumen y tres metas                                                                                  |
| Exam of the agent         | Lunes, o si cambian sus instrucciones          | Examina al Coach con casos de respuesta conocida                                                      |
| Tests                     | Al cambiar los scripts o los datos             | Comprueba que nada se rompió                                                                          |

GitHub puede empezar una tarea programada con horas de retraso. Por eso las que tienen hora fija las arranca un [reloj en Cloudflare](../clock/README.md), que despierta cada diez minutos. El horario de GitHub queda de reserva.

### Las notificaciones

1. Cada mañana, y después de cada ronda, GitHub escribe **todos los mensajes de los próximos tres días** según lo que has hecho.
2. Cifra cada uno para tu teléfono y lo firma. Quedan como sobres cerrados, cada uno con su hora.
3. El reloj solo toma el sobre de esa hora y lo envía. No puede leerlo, no sabe a quién va y no gasta minutos de GitHub.
4. Si terminas algo cuando un sobre ya iba en camino, el teléfono lo sabe y muestra otro texto.
5. A las 10:30 a. m. y a las 4:30 p. m. el sobre trae una pregunta con dos botones. El teléfono la califica sin internet, y la respuesta entra a tu progreso cuando abres la app.
6. A las 10:20 a. m. el reloj revisa si algo falló. Los avisos de problema ya están escritos, y solo salen si el problema es cierto.

Los textos están en `00-System/messages.md` de tu repositorio, y las horas en `domain/notifications.py`.

### Si se acaba la cuota de Gemini

Responde un [respaldo en Cloudflare](../backup/README.md) con modelos abiertos: recibe las mismas instrucciones, la misma forma de respuesta y los mismos límites. Sacó 96 % en el examen de los agentes, y Gemini 98 %. No oye, así que _speaking_ espera a Gemini. Solo usa la cuota gratis.

## 7. Los archivos de tu memoria

| Archivo en `00-System/`              | Qué tiene                                                                 |
| :----------------------------------- | :------------------------------------------------------------------------ |
| `progress.jsonl`                     | Tus palabras y estructuras, con el historial de cada una                  |
| `queue.jsonl`                        | Lo que espera su turno                                                    |
| `sessions.jsonl`                     | Cada práctica o examen, con aciertos, banda y detalle por parte           |
| `writing.jsonl`                      | Lo que escribiste, con sus errores                                        |
| `attempts.jsonl`                     | Tus fallos y su causa. Aparece con el primero                             |
| `bank.jsonl`                         | El banco de ejercicios                                                    |
| `listenings.jsonl`, `readings.jsonl` | Audios y textos con sus preguntas                                         |
| `goal.json`                          | El día del examen, tu meta, los minutos al día y cuándo empezó el plan    |
| `growth.json`                        | Cuánto llevas de cada lección, y las tandas que se están escribiendo      |
| `story/`                             | La historia, por partes, y lo que sale en los cofres                      |
| `app-errors.jsonl`                   | Lo que falló en la app, agrupado y sin tus textos. Aparece con el primero |
| `weak-points.json`                   | El resultado del cálculo de pesos                                         |
| `reports/`                           | Los informes del coach al terminar cada práctica, un archivo por mes      |
| `feedback/`                          | Tus tarjetas de feedback, un archivo por mes                              |
| `habits.json`                        | Lo que repites, contado                                                   |
| `habit-drills.jsonl`                 | Frases nuevas sobre tus hábitos                                           |
| `answers/`                           | El diario de respuestas del modelo, un archivo por mes                    |
| `learner-model.json`                 | El modelo, con su examen                                                  |
| `agent/`                             | Instrucciones, límites y formatos de los agentes                          |

`.jsonl` es un archivo de texto con un dato por línea. Se puede leer, comparar y recuperar cualquier versión anterior.

## 8. Cómo se evita que la IA invente

1. Los conteos y los pesos los hace el código. La IA solo lee el resultado.
2. Salvo en la conversación del Coach, Gemini responde en un formato fijo, y la app descarta lo que no encaja. Un error que señala tiene que estar, letra por letra, en tu texto.
3. Un segundo lector resuelve los ejercicios sin ver la respuesta.
4. El Coach tiene un examen propio: [`evals/`](../evals), con un archivo de casos para cada agente.

Esto reduce los errores, pero no los elimina. Las bandas de speaking y writing son estimaciones de Gemini, no notas oficiales.

## 9. Seguridad y accesibilidad

- **Tu llave está en el navegador**, así que la página lleva una política (CSP) que solo deja correr su propio programa y hablar con GitHub y Gemini. [Por qué, y qué no cubre](decisions/0005-the-key-in-the-browser.md).
- **Tests de seguridad:** [`security.spec.mjs`](../tests/e2e/security.spec.mjs) intenta meter un script ajeno y sacar la llave.
- **Tests de accesibilidad:** [`accessibility.spec.mjs`](../tests/e2e/accessibility.spec.mjs) revisa contraste, nombres para lectores de pantalla y tamaños en cada pantalla principal, en los dos colores.
- **Errores:** `node tools/find-error.mjs 1532:80231` dice de qué línea del código salió un error de la página publicada.

## 10. Patrones de diseño

| Patrón                        | Dónde                                                                                                 | Para qué                                                                                                                  |
| :---------------------------- | :---------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| Inyección de dependencias     | `GeminiClient`, `Team`                                                                                | Probar los agentes con un Gemini de mentira                                                                               |
| Puerto y adaptador            | [`coach-team.js`](../src/services/coach-team.js)                                                      | El Coach no sabe que los datos están en GitHub. Con una base de datos cambiarían la lectura y el guardado, no los agentes |
| Raíz de composición           | [`main.js`](../src/main.js)                                                                           | Un solo lugar conecta las piezas. Las demás no se buscan entre ellas                                                      |
| Registro                      | [`navigation.js`](../src/ui/navigation.js)                                                            | Abrir una pantalla sin depender de ella                                                                                   |
| Estrategia                    | [`question.js`](../src/features/round/question.js), [`makers/`](../src/features/ten-questions/makers) | Un tipo de pregunta nuevo es un archivo nuevo, no otro `if`                                                               |
| Cadena de respaldo y descanso | `gemini.js`                                                                                           | Pasar a otro modelo y no insistir con el agotado                                                                          |
| Bandeja de entrada            | `app-inbox/`                                                                                          | Varios dispositivos sin conflictos                                                                                        |
| Efectos al final              | `loop.js`, `tools.js`                                                                                 | O se guarda todo el turno, o nada                                                                                         |
| Funciones puras               | `mastery.js`, `known.js`                                                                              | Mismos datos, mismo resultado                                                                                             |

## 11. Verlo por tu cuenta

1. Abre [`mastery.js`](../src/agent/mastery.js) y lee el comentario del principio: resume las reglas.
2. Mira [`tests/unit/`](../tests/unit): cada prueba dice en su nombre qué debe pasar.
3. En la app, entra en _Progress → What to train next_ y compara con `weak-points.json`.
4. En la pestaña **Actions** de cada repositorio están todas las ejecuciones y sus registros.

```bash
npm install
npm test                                              # todas las pruebas
node tools/weak-points.mjs ../obsidian-estudio        # tus pesos, calculados en tu PC
```

Por qué está hecho así, con lo que se gana y lo que se pierde en cada decisión: [`decisions/`](decisions) (en inglés).
