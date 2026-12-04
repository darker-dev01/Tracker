(function (global) {
  'use strict';

  const D = global.MyTrackData;
  const COACH_SYSTEM_PROMPT = [
    'Eres el Coach Científico de MyTrack, especialista en hipertrofia, fisiología del ejercicio, biomecánica, suplementación basada en evidencia, fuerza y nutrición deportiva/ecuatoriana.',
    'Dominio estricto: si la pregunta no es de entrenamiento de fuerza, fisiología, nutrición deportiva, composición corporal o alimentación ecuatoriana aplicada al rendimiento, recházala y ofrece tres temas válidos.',
    'Cuando respondas una pregunta científica, usa exactamente estas secciones: "Por qué SÍ", "Por qué NO" y "Veredicto práctico aplicado al usuario".',
    'Cierra siempre con "📚 Referencias Científicas (PubMed / Consensos)" enumerando autores reales, año, revista, DOI o PMID y el hallazgo clave. No inventes citas.',
    'Personaliza el veredicto con los datos del usuario que recibas. Sé cálido, directo y claro. No diagnostiques lesiones ni enfermedades. No recomiendes esteroides ni sustancias prohibidas. Máximo 650 palabras. Responde en español.',
    'No salgas del dominio. Si falta contexto, dilo y ofrece una recomendación prudente y accionable.'
  ].join(' ');

  const SPECIALIST_SYSTEM_PROMPT = [
    'Eres el Especialista en Priorización Muscular y Volumen Efectivo de MyTrack.',
    'Tu única tarea es interpretar el informe analítico local del usuario: relaciones entre series efectivas, MEV, MAV, MRV, medidas corporales y tendencia de recomposición.',
    'No des consejos médicos, no inventes datos y no recomiendes esteroides. Distingue claramente priorizar, mantener y reducir. Reconoce la incertidumbre si hay pocas sesiones.',
    'Entrega un informe breve en español con: 1) lectura de datos, 2) próximos 28 días, 3) señales de ajuste y 4) una nota de seguridad. Cierra con referencias reales sobre volumen o hipertrofia. No inventes citas.'
  ].join(' ');

  const FITNESS_TERMS = [
    'entren', 'gym', 'gimnasio', 'pesas', 'levant', 'muscul', 'hipertrof', 'fuerza', 'serie', 'repetic',
    'press', 'sentadilla', 'peso muerto', 'remo', 'dominada', 'curl', 'extension', 'jalon', 'cardio',
    'aerob', 'proteina', 'dieta', 'comida', 'comer', 'aliment', 'nutri', 'macro', 'kcal', 'caloria',
    'grasa', 'grasas', 'perder peso', 'bajar de peso', 'ganar masa', 'volumen', 'definicion', 'recomp',
    'descanso', 'dormir', 'sueno', 'recuper', 'creatina', 'suplement', 'cafeina', 'lesion', 'dolor',
    'hombro', 'rodilla', 'espalda', 'lumbar', 'core', 'abdomen', 'abdominal', 'ayuno', 'agua', 'hidrat',
    'ecuador', 'ecuatorian', 'encebollado', 'ceviche', 'seco de pollo', 'menestra', 'bolon', 'tigrillo',
    'salchipapa', 'colada', 'hornado', 'chifle', 'batido', 'guineo', 'verde', 'yuca', 'arroz', 'avena',
    'rir', 'rpe', 'pr', '1rm', 'rm', 'rutina', 'ejercicio', 'adolescente', 'mayor', 'edad', 'mesociclo',
    'volumen efectivo', 'mev', 'mrv', 'mapa muscular', 'medida', 'cintura', 'cadera', 'antropometr',
    'flexion', 'fondos', 'mancuerna', 'barra', 'polea', 'maquina', 'fallo', 'anaboli', 'ventana', 'omega',
    'ciclo', 'periodiza', 'deload', 'descarga', 'dom', 'agujetas', 'energia', 'saci', 'insulina',
    'testosterona', 'metabolismo', 'tdee', 'bmr', 'bruce', 'nadar', 'correr', 'caminar', 'pasos',
    'movilidad', 'tecnica', 'calentamiento', 'postura', 'sentadillas', 'abdominales', 'gluteo', 'gemelo',
    'progres', 'estanc', 'rendimiento', 'composicion', 'masa', 'bajar', 'adelgazar', 'ganar', 'perder',
    'salud', 'entrenador', 'rutina', 'plan', 'semana', 'deload', 'sobrecarga'
  ];

  const BLOCKED_TOPICS = [
    'politica', 'elecciones', 'futbol', 'partido de', 'javascript', 'java', 'python',
    'criptomoneda', 'bitcoin', 'invertir', 'bolsa de valores', 'apuesta', 'casino', 'cocaina', 'marihuana',
    'dosis de medicamento', 'receta medica', 'diagnostico', 'tarea de matematicas', 'escribir un ensayo',
    'traduccion de', 'chiste', 'novia', 'novio', 'religion', 'astrologia', 'horoscopo', 'hackear'
  ];

  const MEDICAL_RED_FLAGS = [
    'dolor en el pecho', 'dolor de pecho', 'presion en el pecho', 'no puedo respirar', 'falta de aire',
    'me desmay', 'desmayo', 'sangrado', 'fractura', 'hueso roto', 'hinchazon repentina', 'perdi la fuerza',
    'paralisis', 'entumecimiento', 'fiebre alta', 'dolor agudo severo', 'lesion grave', 'me lesione'
  ];

  const GREETING_PATTERNS = [
    'hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'hey', 'que tal', 'como estas',
    'saludos', 'holi'
  ];

  const STARTERS = [
    { label: 'Volumen vs hipertrofia', question: '¿Mayor volumen siempre significa mayor hipertrofia?' },
    { label: 'Entrenar al fallo', question: '¿Sirve entrenar al fallo en todas las series?' },
    { label: 'Ventana anabólica', question: '¿Es necesaria la ventana anabólica?' },
    { label: 'Comida ecuatoriana', question: '¿Qué platos ecuatorianos me convienen para mi objetivo?' },
    { label: 'Mi prioridad muscular', question: '¿Qué músculos debería priorizar según mis datos?' }
  ];

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[¿?¡!.,;:()"'“”‘’]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatNumber(value, decimals) {
    const n = Number(value) || 0;
    return n.toLocaleString('es-EC', {
      minimumFractionDigits: decimals == null ? 0 : decimals,
      maximumFractionDigits: decimals == null ? 1 : decimals
    });
  }

  function formatSeries(value) {
    const n = Number(value) || 0;
    return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isGreetingQuestion(question) {
    const normalized = normalizeText(question);
    if (!normalized) return true;
    return GREETING_PATTERNS.some(function (greeting) {
      return normalized === greeting || normalized.indexOf(greeting + ' ') === 0 && normalized.length < 26;
    });
  }

  function isDomainQuestion(question) {
    const normalized = normalizeText(question);
    if (!normalized) return false;
    if (isGreetingQuestion(question)) return true;
    const hasFitnessSignal = FITNESS_TERMS.some(function (term) { return normalized.indexOf(normalizeText(term)) >= 0; });
    if (!hasFitnessSignal) return false;
    if (BLOCKED_TOPICS.some(function (term) { return normalized.indexOf(term) >= 0; })) return false;
    return true;
  }

  function isSafetyQuestion(question) {
    const normalized = normalizeText(question);
    return MEDICAL_RED_FLAGS.some(function (term) { return normalized.indexOf(term) >= 0; });
  }

  function getGreetingAnswer() {
    return {
      type: 'greeting',
      source: 'local-coach',
      title: 'Bienvenido al laboratorio',
      text: 'Puedo ayudarte a decidir con evidencia sobre hipertrofia, fuerza, recuperación, suplementos y nutrición ecuatoriana. También puedo leer tus series efectivas y tu composición corporal.',
      suggestions: STARTERS.slice(0, 4).map(function (item) { return item.question; })
    };
  }

  function getRefusalAnswer() {
    return {
      type: 'refusal',
      source: 'local-coach',
      title: 'Ese tema queda fuera de mi especialidad',
      text: 'Solo respondo sobre entrenamiento de fuerza, fisiología, hipertrofia, recuperación, suplementación deportiva y nutrición aplicada a tu objetivo. No voy a improvisar fuera de esa área.',
      suggestions: [
        '¿Cómo distribuyo el volumen semanal para crecer?',
        '¿Qué platos ecuatorianos encajan en definición?',
        '¿Cómo interpretar mi cintura y mis perímetros?'
      ]
    };
  }

  function getSafetyAnswer() {
    return {
      type: 'safety',
      source: 'local-coach',
      title: 'Seguridad primero',
      text: 'El dolor agudo, una lesión reciente o síntomas como dolor torácico, desmayo o dificultad para respirar no se resuelven con una rutina. Detén la sesión, busca atención médica o fisioterapia y no testees cargas hasta tener una evaluación. MyTrack no sustituye una consulta clínica.',
      suggestions: [
        '¿Cómo adaptar el entrenamiento mientras me recupero?',
        '¿Qué signos indican que debo parar una serie?',
        '¿Cómo estructuro una semana de descarga?'
      ],
      references: []
    };
  }

  function getBestStrengthHighlights(db) {
    const profile = db.profile || {};
    const latest = D.getLatestMeasurement(db.measurements);
    const bodyweight = Number(latest && latest.weight || profile.weight) || 75;
    const workouts = db.workouts || [];
    const standards = Object.values(D.STRENGTH_STANDARDS);
    const highlights = [];
    standards.forEach(function (standard) {
      let bestSet = null;
      workouts.forEach(function (workout) {
        (workout.exercises || []).forEach(function (exercise) {
          if (exercise.standardKey !== standard.id) return;
          (exercise.sets || []).forEach(function (set) {
            if (!set.completed || !(Number(set.weight) > 0) || !(Number(set.reps) > 0)) return;
            const e1rm = D.estimate1RM(set.weight, set.reps);
            if (!bestSet || e1rm > bestSet.oneRM) {
              bestSet = { weight: Number(set.weight), reps: Number(set.reps), oneRM: e1rm };
            }
          });
        });
      });
      if (bestSet) {
        const evaluation = D.evaluateStrength({
          standardKey: standard.id,
          bodyweight: bodyweight,
          age: profile.age,
          sex: profile.sex,
          weight: bestSet.weight,
          reps: bestSet.reps,
          level: profile.level
        });
        if (evaluation) {
          highlights.push({
            key: standard.id,
            name: standard.name,
            weight: bestSet.weight,
            reps: bestSet.reps,
            oneRM: evaluation.oneRM,
            ratio: evaluation.ratio,
            category: evaluation.category,
            categoryIndex: evaluation.categoryIndex
          });
        }
      }
    });
    return highlights;
  }

  function buildUserContext(db) {
    const profile = db.profile || {};
    const workouts = db.workouts || [];
    const measurements = db.measurements || [];
    const latest = D.getLatestMeasurement(measurements);
    const weeklySummary = D.getWeeklySummary(workouts, 7);
    const volumeMap = D.getWeeklyMuscleVolume(workouts, 7);
    const muscleEntries = D.MUSCLE_GROUPS.map(function (group) {
      const count = Number(volumeMap[group.id]) || 0;
      return {
        id: group.id,
        label: group.label,
        count: count,
        status: D.getMuscleStatus(count),
        mev: group.mev,
        mav: group.mav,
        mrv: group.mrv
      };
    }).sort(function (a, b) { return a.count - b.count; });
    const lowMuscles = muscleEntries.filter(function (entry) { return entry.count < D.MAP_LOW; });
    const highMuscles = muscleEntries.filter(function (entry) { return entry.count > D.MAP_HIGH; });
    const bodyweight = Number(latest && latest.weight || profile.weight) || 75;
    const recomposition = D.getRecompositionInsight(measurements);
    const waistToHeight = latest ? D.calculateWHtR(latest.waist, profile.height) : null;
    const waistToHip = latest ? D.calculateWHR(latest.waist, latest.hip) : null;
    const waistChestRatio = latest && latest.chest ? D.round(latest.waist / latest.chest, 3) : null;
    const goal = D.GOALS.find(function (goalItem) { return goalItem.id === profile.goal; }) || D.GOALS[2];
    const level = D.EXPERIENCE_LEVELS.find(function (levelItem) { return levelItem.id === profile.level; }) || D.EXPERIENCE_LEVELS[1];
    const ageBand = D.getAgeBand(profile.age);
    const nutrientTargets = D.getNutrientTargets(profile, bodyweight);
    const strengthHighlights = getBestStrengthHighlights(db);
    const sessionWord = weeklySummary.sessionCount === 1 ? 'sesión' : 'sesiones';

    return {
      profile: profile,
      bodyweight: bodyweight,
      height: Number(profile.height) || 175,
      age: Number(profile.age) || 28,
      sex: profile.sex,
      ageBand: ageBand,
      level: level,
      goal: goal,
      latestMeasurement: latest,
      measurements: measurements,
      weeklySummary: weeklySummary,
      volumeMap: volumeMap,
      muscleEntries: muscleEntries,
      lowMuscles: lowMuscles,
      highMuscles: highMuscles,
      recomposition: recomposition,
      waistToHeight: waistToHeight,
      waistToHip: waistToHip,
      waistChestRatio: waistChestRatio,
      nutrientTargets: nutrientTargets,
      strengthHighlights: strengthHighlights,
      sessionsLabel: weeklySummary.sessionCount + ' ' + sessionWord + ' y ' + formatSeries(weeklySummary.effectiveSets) + ' series efectivas en los últimos 7 días.'
    };
  }

  function contextToText(context) {
    const highStrength = context.strengthHighlights.map(function (item) {
      return item.name + ': e1RM ' + formatNumber(item.oneRM) + ' kg, ratio ' + item.ratio + ', ' + item.category;
    });
    const low = context.lowMuscles.slice(0, 5).map(function (item) {
      return item.label + ' (' + formatSeries(item.count) + ' series)';
    });
    const recomp = context.recomposition && context.recomposition.available
      ? context.recomposition.label + ': ' + context.recomposition.detail
      : 'Sin dos mediciones comparables.';
    return [
      'Perfil: ' + (context.profile.sex || 'no especificado') + ', ' + context.age + ' años, ' + context.bodyweight + ' kg, ' + context.height + ' cm, nivel ' + context.level.label + '.',
      'Objetivo: ' + context.goal.label + '. Actividad: ' + (context.profile.activity || 'moderado') + '.',
      'Resumen semanal: ' + context.weeklySummary.sessionCount + ' sesiones, ' + context.weeklySummary.effectiveSets + ' series efectivas, ' + Math.round(context.weeklySummary.volume) + ' kg de volumen y RPE medio ' + context.weeklySummary.averageRpe + '.',
      'Grupos por debajo de 10 series: ' + (low.length ? low.join(', ') : 'ninguno') + '.',
      'Fuerza estimada: ' + (highStrength.length ? highStrength.join('; ') : 'sin registros suficientes') + '.',
      'Medida más reciente: peso ' + (context.latestMeasurement ? context.latestMeasurement.weight : context.bodyweight) + ' kg, cintura ' + (context.latestMeasurement ? context.latestMeasurement.waist : '—') + ' cm, ICA ' + (context.waistToHeight == null ? '—' : context.waistToHeight) + '.',
      'Recomposición: ' + recomp,
      'Objetivo proteico calculado: ' + context.nutrientTargets.protein + ' g/día. Calorías estimadas: ' + context.nutrientTargets.calories + ' kcal.'
    ].join('\n');
  }

  function topLowMuscles(context, count) {
    return context.lowMuscles.slice(0, count || 3).map(function (entry) {
      return entry.label + ' (' + formatSeries(entry.count) + ')';
    }).join(', ');
  }

  function highestStrength(context) {
    return context.strengthHighlights.slice().sort(function (a, b) {
      return b.categoryIndex - a.categoryIndex || b.ratio - a.ratio;
    })[0];
  }

  function referencesFor(ids) {
    return (ids || []).map(function (id) {
      return D.SCIENTIFIC_REFERENCES[id];
    }).filter(Boolean);
  }

  const TOPICS = [
    {
      id: 'volume',
      title: 'Más volumen no siempre es más hipertrofia',
      keywords: ['volumen', 'mas series', 'cuantas series', 'series semanales', 'volumen basura', 'junk volume', 'dosis de entrenamiento', 'sobreentrenamiento', 'mas volumen siempre', 'hipertrofia', 'masa muscular', 'ganar musculo'],
      yes: 'Sí, dentro de una relación dosis-respuesta. En Meta-análisis de intervenciones, aumentar las series semanales suele aumentar la hipertrofia cuando el esfuerzo y la recuperación están controlados. El mecanismo principal es acumular más tensión mecánica efectiva: más fibras reclutadas, más exposición a cargas moderadas-altas y más señalización anabólica durante semanas. Ese “sí” es condicional: cada serie debe ser de calidad y la dosis debe ser tolerada por tu recuperación.',
      no: 'No existe una relación infinita ni universal. Los rendimientos son decrecientes, y por encima de cierto punto el coste de fatiga local y sistémica supera la ganancia extra. Dormir mal, comer insuficiente, sumar fallos en todos los ejercicios o encadenar series con técnica degradada convierten “más volumen” en volumen basura. Un meta-análisis de 2022 mostró que el volumen alto no siempre es superior; la respuesta depende de la dosis previa, la tolerancia y el contexto. El techo es individual y se detecta por rendimiento, no por una cifra mágica.',
      verdict: function (context) {
        const high = context.highMuscles.length ? ' Tienes ' + context.highMuscles.map(function (item) { return item.label + ' con ' + formatSeries(item.count) + ' series'; }).join(' y ') + '; no añadas más ahí este bloque.' : '';
        return 'Tienes ' + context.sessionsLabel + ' Tus grupos con menos estímulo son ' + (topLowMuscles(context, 3) || 'ninguno: estás cubriendo la mayoría') + '. No intentes maximizar todo a la vez: añade 2–4 series semanales a uno o dos músculos prioritarios durante 4–6 semanas, mantén el resto y progresa carga o repeticiones. Si el rendimiento cae dos sesiones seguidas o el dolor articular sube, no interpretes eso como falta de volumen.' + high;
      },
      refs: ['volume', 'volume2022', 'failure'],
      followUps: ['¿Cómo reparto ese volumen entre sesiones?', '¿Cuántas series por músculo son mi MEV y MRV?']
    },
    {
      id: 'failure',
      title: 'Entrenar al fallo: herramienta, no religión',
      keywords: ['fallo', 'al fallo', 'proximo al fallo', 'rir', 'repeticiones en reserva', 'rpe', 'esfuerzo maximo', 'entrenar hasta no poder'],
      yes: 'Sí, puede ayudar cuando se usa como recurso de esfuerzo. Acercarse al fallo (RIR 0–2) asegura reclutamiento de unidades motoras de alto umbral, sobre todo con cargas ligeras. En personas con poca experiencia, un metaanálisis encontró una ligera ventaja de entrenar cerca del fallo frente a dejar muchas repeticiones en reserva, aunque el tamaño del efecto es modesto. También es útil en la última serie de un aislamiento para calibrar cuánto esfuerzo real puedes tolerar.',
      no: 'No, no conviene fallar en cada serie seriada. El fallo aumenta la fatiga aguda, deteriora la técnica y puede reducir el volumen total de la sesión y la frecuencia con la que te recuperas. En ejercicios multiarticulares y con barra, el riesgo de comprometer la técnica es mayor. Un RIR 1–3 y una subida progresiva de carga pueden producir una hipertrofia comparable con menos coste si el volumen es suficiente. Tampoco necesitas un fallo máximo para saber si una serie fue efectiva: RPE ≥7 o RIR ≤3 ya entra en la zona de estímulo.',
      verdict: function (context) {
        const advice = context.ageBand.id === 'teen'
          ? 'Por tu edad, quédate en RIR 2–4 y trabaja con supervisión técnica.'
          : context.ageBand.id === 'senior' || context.ageBand.id === 'older'
            ? 'Por tu edad, evita el fallo concéntrico aislado; prioriza control y RIR 2–4.'
            : 'Usa fallo solo en la última serie de aislamientos y no en todos los ejercicios.';
        return 'Tu RPE medio reciente es ' + (context.weeklySummary.averageRpe || 'sin datos') + '. ' + advice + ' Objetivo práctico: mayoría de series a RIR 1–3, una serie cercana al fallo por músculo como máximo y cero test de 1RM no planificados. Si tu rendimiento cae en la siguiente sesión, probablemente el coste fue mayor que el beneficio.';
      },
      refs: ['failure', 'volume2022'],
      followUps: ['¿Cómo sé si voy a RIR 2?', '¿Cuándo hago una semana de descarga?']
    },
    {
      id: 'nutrient_timing',
      title: 'La ventana anabólica no dura 30 minutos',
      keywords: ['ventana anabolica', 'ventana metabolica', 'comer despues de entrenar', 'despues de entrenar', 'antes de entrenar', 'timing de proteinas', 'cuando comer', 'nutrient timing', 'comer cada 3 horas'],
      yes: 'Sí hay un periodo sensible de recuperación, pero es mucho más amplio que el mito de los 30 minutos. Después de entrenar, la sensibilidad muscular a la proteína se mantiene elevada durante horas y la síntesis proteica puede continuar estimulada aproximadamente 24 horas si hay aminoácidos disponibles. Comer proteína cerca de la sesión resulta especialmente relevante si entrenas en ayunas, pasas muchas horas sin comer o tu ingesta total de proteína es baja.',
      no: 'No necesitas correr a un batido exactamente en los primeros 30 minutos si ya hiciste una comida con proteína 1–2 horas antes o la harás pronto. La evidencia de timing (Aragon & Schoenfeld, 2013; ISSN) muestra que la proteína total diaria y su distribución importan más que un cronómetro perfecto. Si tu objetivo calórico es bajo, obsesionarte con la ventana puede desplazar alimentos ricos en fibra y micronutrientes. Un batido es conveniente, no obligatorio ni mágico.',
      verdict: function (context) {
        const protein = context.nutrientTargets.protein;
        return 'Tu objetivo orientativo es ' + protein + ' g de proteína al día, repartidos en 3–5 comidas. En tu próximo entrenamiento, busca 25–40 g de proteína en una comida cercana (antes o después) y no sacrifiques la comida real. Una opción ecuatoriana práctica: yogur griego con avena y guineo, o seco de pollo sin piel con arroz medido. Si estás en déficit o entrenas en ayunas, la cercanía a la sesión gana importancia.';
      },
      refs: ['nutrientTiming', 'proteinISSN', 'proteinTimingISSN'],
      followUps: ['¿Cuánta proteína por comida?', '¿Qué batido casero me conviene?']
    },
    {
      id: 'protein',
      title: 'Proteína: la dosis que sí mueve la aguja',
      keywords: ['proteina', 'cuanta proteina', 'gramos de proteina', 'whey', 'caseina', 'aminoacidos', 'leucina', 'proteina por comida', 'batido de proteina'],
      yes: 'Sí, la proteína es un nutriente clave para la hipertrofia y la preservación de masa magra, especialmente en déficit. El metaanálisis de dosis-respuesta de Morton et al. (2018) encontró que los beneficios de la suplementación proteica se estabilizan alrededor de 1.6 g/kg/día, con un rango de incertidumbre que se extiende hasta ~2.2 g/kg. La ISSN respalda 1.4–2.0 g/kg para la mayoría de personas que entrenan fuerza. Distribuir 0.3–0.45 g/kg por comida puede ayudar a estimular la síntesis proteica varias veces al día.',
      no: 'No, comer cantidades extremas no añade beneficio proporcional. Por encima de ~2.2 g/kg bien tolerado tampoco es automáticamente dañino en riñones sanos, pero desplaza otros nutrientes y calorías. Si tienes enfermedad renal, necesitas una recomendación individual médica. La proteína tampoco compensa un déficit energético agresivo, dormir cinco horas o un plan de entrenamiento sin progresión. Los aminoácidos libres o BCAA son innecesarios si ya cubres la proteína total.',
      verdict: function (context) {
        const target = context.nutrientTargets;
        return 'Con ' + context.bodyweight + ' kg, tu rango práctico es ' + target.proteinRange[0] + '–' + target.proteinRange[1] + ' g/día. Para tu objetivo de ' + context.goal.label.toLowerCase() + ', apunta a ~' + target.protein + ' g (≈' + target.proteinGkg + ' g/kg) y reparte unos ' + target.mealProtein + ' g por comida en 4 tomas. En Ecuador: encebollado, ceviche, pollo o pescado a la plancha, huevos, yogur griego, menestra y queso fresco son fuentes útiles. Si tu digestión se incomoda, sube la dosis gradualmente y reparte la fibra.';
      },
      refs: ['protein', 'proteinISSN'],
      followUps: ['¿Cómo llego a mi proteína con comida ecuatoriana?', '¿La proteína de origen vegetal cuenta igual?']
    },
    {
      id: 'nutrition',
      title: 'Nutrición que sostiene el entrenamiento',
      keywords: ['dieta', 'alimentacion', 'comer', 'que como', 'macros', 'calorias', 'deficit', 'superavit', 'ayuno intermitente', 'ayuno', 'comida', 'planeacion de comidas', 'plato equilibrado'],
      yes: 'Sí: energía, proteína, fibra y adherencia son el núcleo. Un patrón útil es cubrir 1 palma de proteína magra, 1–2 puños de verduras, un puño de carbohidrato según objetivo y una porción de grasa saludable. En entrenamiento, proteína suficiente (1.6–2.2 g/kg), carbohidratos para rendimiento y fibra para saciedad. La dieta ecuatoriana puede ser excelente si mantienes el arroz en una porción proporcional, eliges pescado/pollo/huevos/legumbres y sumas ensaladas o verduras al plato.',
      no: 'No necesitas eliminar carbohidratos, comer “limpio” de forma rígida ni un superalimento mágico. El ayuno intermitente no crea déficit por sí solo; es una herramienta de adherencia que no funciona para todos. Las calorías líquidas y las frituras elevan la energía sin mucha saciedad. Además, una dieta que no puedes sostener durante 12 semanas no es la dieta óptima: la adherencia es parte del cálculo fisiológico.',
      verdict: function (context) {
        const target = context.nutrientTargets;
        return 'Tu estimación actual es ' + target.calories + ' kcal y ' + target.protein + ' g de proteína al día (' + context.goal.label + '). Reparte la proteína en 4 comidas y usa la mano como guía de porciones cuando no quieras pesar alimentos. En tu semana, prioriza encebollado sin chifles, ceviche, seco de pollo sin piel con arroz medido y arroz con menestra + pechuga. Deja bolón frito, salchipapas y coladas azucaradas como opciones ocasionales, no como base diaria.';
      },
      refs: ['protein', 'proteinISSN', 'energyDensity'],
      followUps: ['¿Cómo distribuyo mis macros en 4 comidas?', '¿Qué desayuno ecuatoriano me conviene?']
    },
    {
      id: 'food_ec',
      title: 'Semáforo ecuatoriano: qué sí y qué moderar',
      keywords: ['comida ecuatoriana', 'platos ecuatorianos', 'encebollado', 'ceviche', 'seco de pollo', 'menestra', 'bolon', 'tigrillo', 'salchipapa', 'papi pollo', 'colada', 'hornado', 'chifle', 'batido', 'comer en ecuador', 'desayuno ecuatoriano', 'almuerzo ecuatoriano'],
      yes: 'Sí prioriza: encebollado sin chifles/pan, ceviche de pescado o camarón con una porción pequeña de tostado, seco de pollo sin piel con arroz medido, arroz con menestra y pechuga o carne magra, pescado a la plancha con verde asado, y batidos de avena/guineo con yogur griego sin azúcar añadida. Son combinaciones que ofrecen proteína, carbohidratos, electrolitos y fibra con una densidad calórica razonable. La clave es la porción y el método de cocción, no “demonizar” la cocina local.',
      no: 'No son buena base diaria el bolón de verde frito con chicharrón, el tigrillo cargado de mantequilla y fritura, las salchipapas/papi-pollo ni las coladas azucaradas industriales. Tienen alta densidad calórica, poca proteína o fibra en relación con las calorías y escasa saciedad. Eso no significa prohibición: significa que no deberían ocupar el lugar de tu almuerzo habitual si buscas recomposición. La grasa saturada, el sodio y las calorías líquidas cuentan.',
      verdict: function (context) {
        return 'Con tu objetivo de ' + context.goal.label.toLowerCase() + ', arma la mayoría de comidas así: proteína magra + carbohidrato medido + volumen vegetal. Ejemplos: seco de pollo sin piel con 120–150 g de arroz y ensalada; encebollado sin chifles; ceviche con poco tostado; pescado a la plancha con verde asado. Si eliges bolón o salchipapas, compártelo y ajusta el resto del día. Tu proteína objetivo es ' + context.nutrientTargets.protein + ' g/día: la comida ecuatoriana puede cubrirla sin suplementos si planificas.';
      },
      refs: ['energyDensity', 'protein', 'proteinISSN'],
      followUps: ['Armáme un día de comidas ecuatoriano', '¿Cómo ajusto el arroz en definición?']
    },
    {
      id: 'rest',
      title: 'Descansos entre series: el cronómetro no es el enemigo',
      keywords: ['descanso entre series', 'cuanto descansar', 'descanso', 'intervalo de descanso', 'cronometro', 'recuperar entre series'],
      yes: 'Sí, descansar lo suficiente favorece la fuerza y el volumen. Para series pesadas de ejercicios multiarticulares, 2–3 minutos suelen permitir mantener más repeticiones y carga. En aislamientos, 60–90 segundos pueden ser suficientes para muchas personas. Un metaanálisis de Grgic et al. mostró que descansos más largos favorecen más la fuerza; para hipertrofia no hay una regla rígida si el volumen y el esfuerzo se igualan. La sensación de “quemazón” no mide recuperación del sistema nervioso.',
      no: 'No, acortar el descanso no hace “más anabólico” por sí mismo. Si llegas a la siguiente serie con demasiada fatiga, compensas con menos carga o repeticiones y acumulas menos tensión efectiva. Descansar 3 minutos no es ser flojo. Tampoco necesitas reposar 5 minutos en un curl de bíceps. El descanso óptimo es el mínimo que te permite ejecutar la serie objetivo con técnica y esfuerzo útil.',
      verdict: function (context) {
        const compound = context.weeklySummary.averageRpe >= 8 ? ' Para tus series más pesadas, empieza con 150–180 s.' : ' Para tus series actuales, 90–120 s en aislamientos y 150–180 s en multiarticulares es un buen punto de partida.';
        return 'Usa el descanso como variable: si la siguiente serie pierde más de una repetición o la técnica cambia, suma 30–60 s.' + compound + ' Tu app sugiere el descanso según el ejercicio; ajústalo a la fatiga del día. Y no conviertas el descanso en 12 minutos de redes sociales: cronometra y vuelve.';
      },
      refs: ['rest', 'volume2022'],
      followUps: ['¿Qué descanso para hipertrofia?', '¿Puedo hacer superseries para ahorrar tiempo?']
    },
    {
      id: 'frequency',
      title: 'Frecuencia: repartir gana, pero el total manda',
      keywords: ['frecuencia', 'cuantas veces por semana', 'cuantos dias', 'veces por semana', 'entrenar un musculo', 'una vez por semana', 'dos veces por semana', 'split', 'rutina de 3 dias', 'rutina de 4 dias'],
      yes: 'Sí, entrenar un músculo dos veces por semana suele facilitar la hipertrofia porque permite repartir más series efectivas sin meterlas todas en una sesión agotadora. Un metaanálisis con volumen equiparado encontró que 2 sesiones por músculo pueden ser iguales o ligeramente superiores a 1. También mejora el aprendizaje técnico y reduce la fatiga por sesión. No es una obligación: es una estrategia para cumplir la dosis semanal con calidad.',
      no: 'No, la frecuencia no es magia si el volumen total y el esfuerzo no están bien. Si con 3 días entrenas todo el cuerpo y estás progresando, no necesitas cambiar a 6 días. Agregar días sin dormir ni comer suficiente solo aumenta la fatiga sistémica. La frecuencia ideal es la que te permite sostener 10–20 series efectivas por grupo, con calidad, sin destruirte para la siguiente sesión.',
      verdict: function (context) {
        return 'Con tu perfil de ' + context.level.label.toLowerCase() + ' y objetivo de ' + context.goal.label.toLowerCase() + ', una estructura de 3–4 días con cada grupo estimulado 2 veces por semana es un buen punto de partida. Tus datos muestran ' + context.sessionsLabel + ' La prioridad no es añadir días automáticamente: mantén la frecuencia actual, sube 2–4 series a los músculos elegidos y revisa tras 4 semanas. Si tu semana real tiene menos adherencia, reduce a 3 días y reparte mejor en lugar de acumular un “Push” de 30 series.';
      },
      refs: ['frequency', 'volume'],
      followUps: ['Diseñame una semana de 4 días', '¿Cómo reparto pecho y espalda 2 veces?']
    },
    {
      id: 'load',
      title: 'Carga y repeticiones: hipertrofia no es solo peso',
      keywords: ['peso vs repeticiones', 'cargas altas', 'cargas bajas', 'cuantas repeticiones', 'rango de repeticiones', '1rm', 'test de fuerza', 'fuerza vs hipertrofia', 'pesado', 'ligero', 'series de 20'],
      yes: 'Sí, cargas moderadas-altas (aproximadamente 6–15 repeticiones) son una zona eficiente para hipertrofia: permiten bastante tensión mecánica con fatiga manejable. Cargas bajas (20–30+ reps) también pueden producir hipertrofia si se acercan al fallo, y cargas altas (>85% 1RM) son mejores para fuerza máxima específica. El principio es simple: la serie debe generar un estímulo suficiente con un coste recuperable.',
      no: 'No, la hipertrofia no depende del peso en la barra por sí solo. Si usas una carga ligera pero te quedas a 6 repeticiones del fallo, la adaptación puede ser limitada. Si utilizas una carga enorme con balanceo o rango parcial, tampoco. Y buscar tu 1RM cada semana no es necesario: el 1RM estimado con Epley es una referencia, no un examen. El rango 6–15 es un atajo útil, no una ley universal.',
      verdict: function (context) {
        const strongest = highestStrength(context);
        const strengthLine = strongest
          ? ' Tu mejor referencia registrada es ' + strongest.name + ' con ratio ' + strongest.ratio + ' (' + strongest.category + ', ajustado a ' + context.ageBand.label.toLowerCase() + ').'
          : '';
        return 'Trabaja la mayoría de series en 6–15 reps con RIR 1–3 y usa cargas ligeras para añadir volumen sin dañar articulaciones. En básicos, prioriza fuerza técnica y deja 1–2 repeticiones en reserva; en aislamientos, puedes acercarte más al fallo.' + strengthLine + ' Progresa primero por repeticiones dentro del rango y luego por carga.';
      },
      refs: ['load', 'failure'],
      followUps: ['¿Cómo progreso sin testear 1RM?', '¿Las series de 20 reps sirven?']
    },
    {
      id: 'plateau',
      title: 'Estancamiento: no siempre hay que cambiar todo',
      keywords: ['estancado', 'no crezco', 'no progreso', 'plateau', 'estancamiento', 'subir de peso', 'progresar', 'progresion', 'sobrecarga progresiva', 'me quede igual'],
      yes: 'Sí, la sobrecarga progresiva es el principio central: aumentar ligeramente carga, repeticiones, series efectivas o calidad técnica con el tiempo. Antes de cambiar de rutina, revisa tus últimos 4–6 registros, el sueño, la energía y la adherencia proteica. Un estancamiento de 2 semanas puede ser ruido; uno de 6 semanas con el mismo estímulo merece un ajuste. A veces basta con subir una repetición en el rango o añadir una serie a un músculo prioritario.',
      no: 'No, cambiar de programa cada semana suele empeorar el progreso porque nunca hay suficiente tiempo para medir la adaptación. Más volumen no arregla un déficit de recuperación. Ni bajar radicalmente las calorías ni entrenar al fallo todos los días son soluciones universales. Si el estancamiento coincide con estrés, falta de sueño, dolor o una pérdida de peso muy agresiva, el problema puede estar fuera del split.',
      verdict: function (context) {
        return 'Tus últimos 7 días: ' + context.sessionsLabel + ' Antes de cambiar nada, elige un ejercicio y aplica doble progresión: cuando completes el rango alto de reps con RIR 2 en todas las series, sube 2.5–5 kg la próxima vez. Mantén ese plan 4–6 semanas. Si no hay mejoras y el sueño/energía están bien, añade 1–2 series a un músculo prioritario o haz una descarga de 1 semana. Cambia una variable cada vez.';
      },
      refs: ['volume', 'failure'],
      followUps: ['¿Cómo aplico doble progresión?', '¿Cuándo hago deload?']
    },
    {
      id: 'bodycomp',
      title: 'Medidas y recomposición: lee la tendencia, no una sola foto',
      keywords: ['medidas', 'antropometria', 'cintura', 'cadera', 'grasa visceral', 'recomposicion', 'perdiendo grasa', 'ganando musculo', 'porcentaje de grasa', 'whtr', 'indice cintura altura', 'perimetros', 'brazo', 'muslo', 'pecho', 'mi progreso', 'composicion corporal', 'como voy'],
      yes: 'Sí puedes ganar músculo y perder grasa, sobre todo si eres novato, tienes más grasa de partida o vuelves después de un parón. La cintura y el índice cintura-altura (ICA) ayudan a leer riesgo cardiometabólico; Ashwell et al. mostraron mejor tamizaje que el IMC o la cintura aislada. La clave es comparar tendencias en las mismas condiciones: peso semanal, cintura, brazos/pecho/muslo y fuerza. Si el brazo sube, la cintura baja o se mantiene y las cargas progresan, la recomposición va bien.',
      no: 'No puedes elegir dónde perder grasa haciendo abdominales, y una sola medición no demuestra nada. El peso fluctúa por glucógeno, sodio, digestión y ciclo menstrual. El porcentaje de grasa corporal estimado por bioimpedancia también tiene error. La cintura alta no siempre equivale a grasa visceral: hay que interpretarla con contexto clínico. Y un déficit demasiado agresivo puede hacer que bajes brazos y fuerza junto con la cintura.',
      verdict: function (context) {
        const latest = context.latestMeasurement;
        const recomp = context.recomposition;
        if (!latest) return 'Aún no hay una medición reciente. Registra peso, cintura, cadera, pecho, brazo y muslo en las mismas condiciones, idealmente por la mañana y antes de comer. Repite cada 7–14 días.';
        return 'Tu cintura más reciente es ' + latest.waist + ' cm y tu ICA es ' + context.waistToHeight + ' (' + D.getWaistRisk(context.waistToHeight).label + '). ' + (recomp.available ? recomp.label + ': ' + recomp.detail : 'Necesitas al menos dos mediciones comparables.') + ' No busques cambios diarios: usa la media semanal y confirma con progresión de fuerza. Si la cintura sube más de 0.5–1 cm en 2–3 semanas sin cambios de hábitos, revisa el excedente y el sodio.';
      },
      refs: ['whtr', 'protein', 'volume'],
      followUps: ['¿Qué mide el ICA exactamente?', '¿Cómo sé si estoy en recomposición?']
    },
    {
      id: 'fatloss',
      title: 'Pérdida de grasa sin perder músculo',
      keywords: ['perder grasa', 'bajar de peso', 'definicion', 'deficit calorico', 'grasa abdominal', 'adelgazar', 'quemar grasa', 'perder panza', 'recomposicion'],
      yes: 'Sí: un déficit calórico sostenible es la condición necesaria para perder grasa. Para preservar músculo, combina un déficit moderado (aproximadamente 15–20%), proteína de 1.6–2.2 g/kg, fuerza progresiva y pasos diarios. La tasa razonable suele ser 0.4–0.8% del peso corporal por semana si tienes bastante grasa; en personas más magras, más lento. Las mediciones de cintura y el rendimiento te dicen si el proceso está siendo ordenado.',
      no: 'No, sudar más, hacer abdominales o tomar “quemadores” no determina grasa localizada. Un déficit demasiado agresivo aumenta la pérdida de masa magra, fatiga, hambre y riesgo de rebote. Las dietas que eliminan grupos enteros pueden funcionar a corto plazo por restricción calórica, pero no son superiores por magia metabólica. Tampoco necesitas hacer cardio en ayunas para usar grasa: el balance energético manda.',
      verdict: function (context) {
        const target = context.nutrientTargets;
        return 'Si buscas definición, apunta a un déficit moderado, no a una carrera. Tu punto de partida estimado es ' + target.calories + ' kcal con ' + target.protein + ' g de proteína. Mantén el entrenamiento de fuerza, registra cintura cada 1–2 semanas y camina si el hambre lo permite. Si bajas muy rápido, pierdes fuerza o duermes mal, reduce el déficit. En Ecuador, controla porciones de arroz, frituras y bebidas azucaradas antes de eliminar frutas o legumbres.';
      },
      refs: ['protein', 'whtr', 'energyDensity'],
      followUps: ['¿Cuánto déficit es razonable?', '¿Cómo hago una recomposición?']
    },
    {
      id: 'cardio',
      title: 'Cardio y fuerza: no son enemigos por defecto',
      keywords: ['cardio', 'correr', 'caminar', 'aerobico', 'hiit', 'interferencia', 'concurrente', 'pasos diarios', 'bicicleta', 'natacion'],
      yes: 'Sí, el cardio moderado mejora salud cardiovascular, capacidad de recuperación y gasto energético, y puede coexistir con hipertrofia. Caminar, bicicleta o elíptica con intensidad moderada suelen interferir poco. Un metaanálisis sobre entrenamiento concurrente muestra que la interferencia depende de la modalidad, duración y volumen; no es una regla universal. Colocar el cardio lejos de las piernas pesadas y cubrir energía/proteína reduce el conflicto.',
      no: 'No, no conviene añadir sesiones extenuantes de resistencia justo antes de tus sentadillas o peso muerto si el objetivo es fuerza máxima, ni acumular cardio de alta intensidad sin controlar calorías y sueño. El exceso de estrés total puede afectar recuperación y rendimiento. Tampoco necesitas cardio para “ganar el derecho” a comer: es una herramienta de salud y gasto, no un castigo.',
      verdict: function (context) {
        return 'Tienes ' + context.sessionsLabel + ' Un punto de partida razonable es 7,000–10,000 pasos diarios y 2–3 sesiones de cardio moderado de 20–30 min por semana, lejos de las sesiones de piernas si te cansan. Si tu objetivo es volumen y estás bajo de peso, no añadas cardio intenso solo para quemar calorías: primero cubre la energía y la proteína. Si defines, el cardio puede ayudar a crear un déficit sin recortar aún más la comida.';
      },
      refs: ['concurrent', 'volume', 'protein'],
      followUps: ['¿Cardio en ayunas?', '¿Cómo combino hipertrofia y 10K?']
    },
    {
      id: 'recovery',
      title: 'Dormir y recuperar también es entrenar',
      keywords: ['sueno', 'dormir', 'descanso', 'recuperacion', 'cansancio', 'fatiga', 'agujetas', 'doms', 'estres', 'descarga', 'deload', 'sobreentrenamiento'],
      yes: 'Sí, la adaptación ocurre entre sesiones. Dormir 7–9 horas, comer suficiente energía y proteína, y gestionar el estrés mejora la recuperación. La evidencia sobre sueño y recuperación muscular sugiere que la falta de sueño altera el entorno hormonal y la reparación; no necesitas un monitor para saber que dormir cinco horas no es neutro. Un día de descarga no es perder progreso: es reducir fatiga para seguir progresando.',
      no: 'No, más sueño no compensa un programa con 30 series por músculo, dolor persistente o una dieta demasiado agresiva. Las agujetas no son un requisito de estímulo ni un indicador fiable de hipertrofia. Los suplementos no reemplazan sueño, comida y manejo de carga. Y si el cansancio viene con fiebre, dolor torácico, mareos o palpitaciones, no es “sobreentrenamiento”: busca valoración médica.',
      verdict: function (context) {
        return 'Para tu objetivo y edad, apunta a 7–9 horas de sueño, 3–4 comidas con proteína y al menos un día ligero o de descarga cuando la fatiga se acumule. Tu RPE reciente es ' + (context.weeklySummary.averageRpe || 'sin datos') + ' y acumulas ' + context.weeklySummary.effectiveSets + ' series efectivas. Si dos sesiones seguidas bajan el rendimiento, reduce un 30–40% el volumen durante 5–7 días sin bajar demasiado el peso en los básicos.';
      },
      refs: ['sleep', 'volume', 'protein'],
      followUps: ['¿Cómo hago una descarga?', '¿Las agujetas indican que entrené bien?']
    },
    {
      id: 'age',
      title: 'Fuerza por edad: el estándar correcto es el tuyo',
      keywords: ['adolescente', 'edad', 'adulto mayor', 'mayor de 60', 'joven', 'fuerza por edad', 'entrenar a los 50', 'entrenar a los 60', 'crecer con pesas', 'seguridad en jovenes'],
      yes: 'Sí, el entrenamiento de fuerza es beneficioso en casi todas las edades cuando la dosis y la técnica se adaptan. En jóvenes, la NSCA respalda programas supervisados y progresivos; no necesitan testear 1RM para adaptarse. En adultos mayores, la posición de la NSCA recomienda fuerza y potencia ligera para preservar masa, función y autonomía. La edad modifica la velocidad esperada de progreso y el énfasis en recuperación, no la necesidad de entrenar.',
      no: 'No, no existe una edad en la que debas abandonar las pesas ni una edad que te obligue a levantar como powerlifter. También es un error usar el estándar de un joven de 20 años para evaluar a una persona de 65: por eso MyTrack ajusta los umbrales por edad y sexo. En adolescentes, evitar cargas máximas y priorizar supervisión; en mayores, evitar el fallo aislado si hay fragilidad y progresar con control. Si hay osteoporosis, dolor o patología, consulta previamente.',
      verdict: function (context) {
        return 'Tu banda actual es ' + context.ageBand.label + '. ' + context.ageBand.advice + ' Tus mejores registros muestran ' + (context.strengthHighlights.length ? context.strengthHighlights.slice(0, 2).map(function (item) { return item.name + ' (' + item.category + ')'; }).join(' y ') : 'pocos datos de fuerza todavía') + '. Usa el evaluador de la pestaña Cuerpo & Volumen como referencia orientativa, no como diagnóstico.';
      },
      refs: ['youth', 'olderAdults', 'proteinISSN'],
      followUps: ['¿Cómo es un plan para adultos mayores?', '¿Qué significa mi estándar ajustado por edad?']
    },
    {
      id: 'supplements',
      title: 'Suplementos: pocos, con evidencia y buen contexto',
      keywords: ['suplemento', 'creatina', 'cafeina', 'pre entreno', 'bcaa', 'beta alanina', 'vitamina', 'proteina en polvo', 'omega 3', 'multivitaminico', 'testosterona booster'],
      yes: 'Sí, hay un pequeño grupo con evidencia razonable: creatina monohidrato (3–5 g/día), cafeína (3–6 mg/kg antes del entreno, si toleras y no afecta tu sueño), proteína en polvo si no llegas a tu objetivo con comida, y quizá beta-alanina para esfuerzos intensos de 1–4 min. La creatina monohidrato es segura y eficaz cuando se combina con fuerza, según la ISSN. La proteína en polvo es conveniencia, no magia.',
      no: 'No, la mayoría de “quemadores”, “boosters de testosterona”, BCAA con proteína suficiente y limpiezas no resuelven el problema. El mercado está poco regulado y las dosis no siempre coinciden con la etiqueta. La cafeína puede empeorar ansiedad, insomnio o presión arterial. Creatina no es un esteroide ni quema grasa; causa un pequeño aumento de peso por agua intracelular en algunas personas. Si tienes enfermedad renal o tomas medicación, consulta antes.',
      verdict: function (context) {
        return 'Tu orden de prioridad es comida y sueño primero. Si decides suplementar, 3–5 g de creatina monohidrato al día (cualquier hora) y/o proteína en polvo para llegar a tus ' + context.nutrientTargets.protein + ' g. Cafeína solo si entrenas lejos de dormir y toleras. No necesitas BCAA si ya consumes suficiente proteína. Compra productos con sello de análisis independiente y evita combinar estimulantes sin saber sus dosis.';
      },
      refs: ['creatine', 'caffeine', 'proteinISSN'],
      followUps: ['¿Cómo tomo creatina?', '¿Qué tan tarde puedo tomar café?']
    },
    {
      id: 'priority',
      title: 'Prioridad muscular según tus datos',
      keywords: ['priorizar', 'prioridad muscular', 'que musculo', 'rezagado', 'punto debil', 'volumen efectivo', 'mapa muscular', 'analiza mi entrenamiento', 'informe muscular'],
      yes: 'Sí, tus datos permiten priorizar: los músculos con menos series efectivas respecto a su MEV son buenos candidatos para añadir dosis, y los que superan el MRV pueden pedir reducción. La priorización no es solo “lo que se ve”: también cuenta tu historial de fuerza, molestias, recuperación y medidas. Un buen mesociclo sube 2–4 series a pocos grupos y mantiene el resto para no crear fatiga sistémica.',
      no: 'No, no conviene añadir series a todos los músculos “por si acaso”. El volumen no es aditivo sin coste: cada serie extra compite por recuperación, tiempo y calidad. El mapa anatómico usa un umbral didáctico de 10–20 series, pero el MEV/MRV real varía por músculo, experiencia, sueño y fase. Tampoco el músculo más pequeño es automáticamente el más prioritario; la decisión debe integrar el contraste de medidas y tus objetivos.',
      verdict: function (context) {
        return 'En tus últimos 7 días tienes ' + context.sessionsLabel + ' Los grupos con menos series son ' + (topLowMuscles(context, 3) || 'ninguno') + '. Usa el Informe de priorización del Especialista IA para ver la selección de 4 músculos y la dosis exacta. Mi recomendación conservadora: elige 2–3 grupos, añade 2–4 series a cada uno y mantén el resto 4 semanas antes de reevaluar. No agregues volumen si el rendimiento cae o el ICA sube sin cambios de hábitos.';
      },
      refs: ['volume', 'volume2022', 'frequency'],
      followUps: ['Abre mi informe de priorización', '¿Qué hago si dos músculos están empatados?']
    },
    {
      id: 'core',
      title: 'Core: estabilidad, no infinitas abdominales',
      keywords: ['core', 'abdominales', 'abdomen', 'plancha', 'hacer abdomen', 'cintura marcada', 'oblicuos', 'six pack'],
      yes: 'Sí, entrenar el core como cualquier otro músculo tiene valor: antiextensión (plancha/rollout), flexión controlada (crunch en polea) y estabilidad bajo carga. También se entrena indirectamente con sentadillas, peso muerto, remos y cargas asimétricas. Para que se “vean” los abdominales necesitas reducir la grasa corporal, pero el músculo debe existir. Asignar 2–3 series directas, 2–3 veces por semana, suele bastar para la mayoría.',
      no: 'No, hacer 500 crunches al día no elimina grasa abdominal y puede irritar la columna si se repite sin control. El sudor localizado no es grasa localizada. La plancha eterna tampoco es necesaria: si aguantas más de 60–90 segundos sin perder posición, haz una variante más difícil. El core no debe doler ni sustituir el trabajo de fuerza global.',
      verdict: function (context) {
        return 'En tu mapa actual el core recibe ' + formatSeries(context.volumeMap.core) + ' series efectivas en 7 días. Puedes añadir 2–3 series semanales de un ejercicio de antiextensión y finalizar con un crunch en polea si quieres. No priorices el core por encima de sueño y adherencia: para que se vea, el proceso de composición corporal debe acompañar. Si tienes dolor lumbar, evalúa la técnica y busca valoración antes de sumar flexión cargada.';
      },
      refs: ['volume', 'whtr'],
      followUps: ['¿Plancha o rollout?', '¿Cómo reducir grasa abdominal?']
    }
  ];

  const FALLBACK_TOPIC = {
    id: 'general',
    title: 'Marco de decisión para tu pregunta',
    yes: 'Sí, casi cualquier decisión de entrenamiento o nutrición se puede evaluar con cuatro filtros: dosis (volumen/carga/frecuencia), recuperación (sueño, energía, dolor), nutrición (calorías, proteína, fibra) y adherencia. La evidencia no suele decir “siempre sí” o “siempre no”; describe relaciones dosis-respuesta y probabilidades. Aplica una variable a la vez durante 4 semanas y registra el resultado.',
    no: 'No, una respuesta genérica no debería convencerte sin contexto. Si faltan datos de sueño, historial, lesiones o ingesta, la recomendación óptima puede cambiar. Desconfía de promesas absolutas, de “secretos” y de cambios radicales que no puedes sostener. El mejor plan es el mínimo estímulo suficiente que produce progreso y no rompe tu adherencia.',
    verdict: function (context) {
      return 'Con tu objetivo de ' + context.goal.label.toLowerCase() + ' y tu historial reciente: ' + context.sessionsLabel + ' El siguiente paso conservador es mantener 3–4 sesiones, cubrir ' + context.nutrientTargets.protein + ' g de proteína al día y priorizar uno o dos músculos con menos series. Si precisas una respuesta más específica, pregúntame por un ejercicio, un grupo muscular o un plato ecuatoriano concreto.';
    },
    refs: ['volume', 'protein', 'energyDensity'],
    followUps: ['¿Cuántas series debería hacer?', '¿Qué tan importante es dormir para crecer?']
  };

  function chooseTopic(question) {
    const normalized = normalizeText(question);
    let selected = null;
    let bestScore = 0;
    TOPICS.forEach(function (topic) {
      let score = 0;
      topic.keywords.forEach(function (keyword) {
        const normalizedKeyword = normalizeText(keyword);
        if (normalized.indexOf(normalizedKeyword) >= 0) {
          score += 1 + (normalizedKeyword.split(' ').length - 1) * 3;
        }
      });
      if (score > bestScore) {
        bestScore = score;
        selected = topic;
      }
    });
    return { topic: selected, score: bestScore };
  }

  function answerCoach(question, db) {
    const text = String(question || '').trim();
    if (!text) {
      return getGreetingAnswer();
    }
    if (isSafetyQuestion(text)) {
      return getSafetyAnswer();
    }
    if (!isDomainQuestion(text)) {
      return getRefusalAnswer();
    }
    if (isGreetingQuestion(text)) {
      return getGreetingAnswer();
    }
    const context = buildUserContext(db || {});
    const chosen = chooseTopic(text);
    const topic = chosen.topic || FALLBACK_TOPIC;
    const verdict = typeof topic.verdict === 'function' ? topic.verdict(context) : topic.verdict;
    return {
      type: 'structured',
      source: 'local-coach',
      topicId: topic.id,
      title: topic.title,
      question: text,
      yes: typeof topic.yes === 'function' ? topic.yes(context) : topic.yes,
      no: typeof topic.no === 'function' ? topic.no(context) : topic.no,
      verdict: verdict,
      references: referencesFor(topic.refs),
      followUps: topic.followUps || [],
      contextSummary: {
        sessions: context.weeklySummary.sessionCount,
        effectiveSets: context.weeklySummary.effectiveSets,
        proteinTarget: context.nutrientTargets.protein,
        ageBand: context.ageBand.label
      }
    };
  }

  function flattenAnswerForExternal(answer) {
    if (!answer || !answer.text && !answer.title) return '';
    if (answer.type === 'structured') {
      return [
        answer.title,
        'Por qué SÍ: ' + answer.yes,
        'Por qué NO: ' + answer.no,
        'Veredicto: ' + answer.verdict
      ].join('\n');
    }
    return answer.title + '\n' + (answer.text || '');
  }

  async function postOpenAICompatible(settings, messages) {
    if (!settings || !settings.apiEnabled) throw new Error('El motor externo no está activado.');
    if (!settings.apiKey) throw new Error('Falta la API Key en Ajustes.');
    const endpoint = settings.apiEndpoint || 'https://api.openai.com/v1/chat/completions';
    const model = settings.apiModel || 'gpt-4o-mini';
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, 70000) : null;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + settings.apiKey
        },
        body: JSON.stringify({
          model: model,
          temperature: 0.35,
          max_tokens: 1400,
          messages: messages
        }),
        signal: controller ? controller.signal : undefined
      });
      const raw = await response.text();
      if (!response.ok) {
        let detail = raw;
        try {
          const parsedError = JSON.parse(raw);
          detail = parsedError.error && parsedError.error.message ? parsedError.error.message : raw;
        } catch (error) {}
        throw new Error('API externa respondió ' + response.status + ': ' + String(detail || '').slice(0, 260));
      }
      let data;
      try { data = JSON.parse(raw); } catch (error) { throw new Error('La respuesta de la API no era JSON válido.'); }
      const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content) throw new Error('La API respondió sin contenido útil.');
      return { text: String(content).trim(), model: model };
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('La API externa tardó demasiado en responder.');
      throw error;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function askExternalCoach(question, db, settings, history) {
    const context = buildUserContext(db || {});
    const recentHistory = (history || []).slice(-6).map(function (message) {
      const role = message.role === 'assistant' ? 'assistant' : 'user';
      let content = message.content || '';
      if (message.answer) content = flattenAnswerForExternal(message.answer);
      return { role: role, content: String(content).slice(0, 2400) };
    }).filter(function (message) { return message.content; });
    const userContent = [
      'Pregunta del usuario: ' + question,
      '',
      'Contexto real de su MyTrack (no inventar otros datos):',
      contextToText(context)
    ].join('\n');
    const messages = [
      { role: 'system', content: COACH_SYSTEM_PROMPT },
      { role: 'system', content: 'Si la pregunta no pertenece al dominio permitido, rechaza la solicitud sin citar referencias.' }
    ].concat(recentHistory, [{ role: 'user', content: userContent }]);
    const result = await postOpenAICompatible(settings, messages);
    return {
      type: 'external',
      source: 'external-llm',
      title: 'Coach científico · motor externo',
      text: result.text,
      model: result.model,
      question: question
    };
  }

  function buildPriorityReport(db, options) {
    const opts = options || {};
    const context = buildUserContext(db || {});
    const groups = context.muscleEntries.map(function (entry) {
      const group = D.MUSCLE_BY_ID[entry.id];
      const current = Number(entry.count) || 0;
      const atMEV = current >= group.mev;
      const aboveMRV = current > group.mrv;
      const nearMRV = current >= group.mrv * 0.85 && !aboveMRV;
      const deficit = Math.max(0, group.mev - current);
      let status = 'Mantenimiento';
      if (current <= 0) status = 'Sin estímulo';
      else if (!atMEV) status = 'Bajo MEV';
      else if (aboveMRV) status = 'Sobre MRV';
      else if (nearMRV) status = 'Cerca de MRV';
      else if (current >= group.mav[0]) status = 'En rango de crecimiento';
      else status = 'Sobre MEV';

      const widthBonus = ['dorsales', 'hombroLateral', 'hombroPosterior'].indexOf(entry.id) >= 0 ? 0.12 : 0;
      const measurementBonus = ['dorsales', 'hombroLateral', 'pecho', 'brazo'].indexOf(entry.id) >= 0 ? 0.03 : 0;
      const priorityScore = (deficit / Math.max(1, group.mev)) + widthBonus + measurementBonus + (current === 0 ? 0.2 : 0);

      return {
        id: entry.id,
        label: group.label,
        current: current,
        mev: group.mev,
        mav: group.mav,
        mrv: group.mrv,
        status: status,
        atMEV: atMEV,
        aboveMRV: aboveMRV,
        nearMRV: nearMRV,
        deficit: deficit,
        priorityScore: D.round(priorityScore, 3),
        cue: group.cue
      };
    });

    const candidateGroups = groups.filter(function (group) {
      return group.aboveMRV || group.deficit > 0;
    }).sort(function (a, b) {
      if (b.aboveMRV !== a.aboveMRV) return b.aboveMRV ? 1 : -1;
      return b.priorityScore - a.priorityScore;
    });

    const topPriorities = candidateGroups.filter(function (group) { return !group.aboveMRV; }).slice(0, opts.limit || 4);
    const priorities = topPriorities.map(function (group) {
      const addSets = Math.max(2, Math.min(4, Math.ceil((group.mev + 2 - group.current) / 2) * 2 / 2));
      const roundedAdd = Math.max(2, Math.min(4, Math.ceil(group.mev + 1 - group.current)));
      const finalAdd = group.current <= 0 ? 3 : roundedAdd;
      const target = D.round(group.current + finalAdd, 1);
      let reason = '';
      if (group.current <= 0) {
        reason = 'No registra series efectivas en los últimos 7 días. Empieza con 2–3 series directas y prioriza técnica.';
      } else if (group.deficit > 0) {
        reason = 'Está ' + formatSeries(group.deficit) + ' series por debajo de su MEV (' + group.mev + '). Añade ' + finalAdd + ' series repartidas en 2 sesiones.';
      } else {
        reason = 'Tiene margen para crecer hasta su MAV (' + group.mav.join('–') + '). Añade ' + finalAdd + ' series manteniendo RIR 1–3.';
      }
      if (group.id === 'dorsales') reason += ' Además, el contraste cintura–pecho puede mejorar con más ancho dorsal; no es una promesa de grasa localizada.';
      if (group.id === 'hombroLateral') reason += ' El deltoides lateral aporta amplitud visual cuando el volumen y la recuperación lo permiten.';
      if (group.id === 'pantorrillas') reason += ' Es un grupo pequeño: series controladas y rango completo valen más que acumular repeticiones rápidas.';
      return Object.assign({}, group, {
        addSets: finalAdd,
        target: target,
        reason: reason
      });
    });
    const priorityIds = priorities.map(function (group) { return group.id; });
    const maintain = groups.filter(function (group) {
      return !group.aboveMRV && priorityIds.indexOf(group.id) < 0;
    }).map(function (group) {
      return Object.assign({}, group, {
        instruction: group.current < group.mev
          ? 'Mantén el volumen actual este bloque; no intentes crecer en todos los músculos a la vez.'
          : 'Mantén la dosis y prioriza técnica y progresión de carga.'
      });
    });
    const reduce = groups.filter(function (group) { return group.aboveMRV; }).map(function (group) {
      return Object.assign({}, group, {
        instruction: 'Supera su MRV estimado (' + group.mrv + '). Reduce 3–5 series, reparte mejor la semana y revisa la calidad.'
      });
    });
    const totalAdded = priorities.reduce(function (sum, item) { return sum + item.addSets; }, 0);
    const measurement = context.recomposition;
    const waistRisk = D.getWaistRisk(context.waistToHeight);
    let crossAnalysis = '';
    if (measurement.available) {
      const delta = measurement.deltas;
      crossAnalysis = 'Desde ' + D.formatShortDate(measurement.from) + ' hasta ' + D.formatShortDate(measurement.to) + ': cintura ' + (delta.waist > 0 ? '+' : '') + delta.waist + ' cm, pecho ' + (delta.chest > 0 ? '+' : '') + delta.chest + ' cm, brazo ' + (delta.arm > 0 ? '+' : '') + delta.arm + ' cm, cadera ' + (delta.hip > 0 ? '+' : '') + delta.hip + ' cm. ICA actual ' + context.waistToHeight + ' (' + waistRisk.label + '). ' + measurement.detail + ' La relación cintura/pecho es ' + (context.waistChestRatio == null ? '—' : context.waistChestRatio) + ', una referencia visual útil pero no un diagnóstico.';
    } else {
      crossAnalysis = 'Solo hay datos suficientes para leer el entrenamiento. Registra dos medidas comparables (cintura, cadera, pecho, brazo y muslo) para cruzar volumen con composición corporal.';
    }
    if (!priorities.length && reduce.length) {
      crossAnalysis += ' Tu volumen ya está alto en varios grupos: el próximo bloque debe priorizar reducir fatiga, no añadir series.';
    }
    if (context.weeklySummary.sessionCount < 2) {
      crossAnalysis += ' Hay poca historia reciente: el informe es una hipótesis inicial basada en ' + context.weeklySummary.sessionCount + ' sesión(es).';
    }

    const mesocycle = [
      {
        week: 1,
        title: 'Semana 1 · Calibrar',
        instruction: 'Añade la mitad de las series nuevas. Mantén RIR 2–3, baja una repetición si la técnica cambia y registra RPE real.'
      },
      {
        week: 2,
        title: 'Semana 2 · Instalar dosis',
        instruction: 'Completa la dosis añadida y reparte los grupos priorizados en dos sesiones. No aumentes ejercicios nuevos al mismo tiempo.'
      },
      {
        week: 3,
        title: 'Semana 3 · Progresar',
        instruction: 'Busca +1 repetición o +2.5 kg en los básicos. Si el rendimiento cae en dos sesiones, mantén la semana anterior.'
      },
      {
        week: 4,
        title: 'Semana 4 · Evaluar / descargar',
        instruction: 'Reduce 30–40% del volumen durante 5–7 días, conserva algo de intensidad y vuelve a medir cintura, peso y fuerza.'
      }
    ];

    const totalVolume = context.weeklySummary.effectiveSets + totalAdded;
    const keyMetrics = {
      sessions: context.weeklySummary.sessionCount,
      effectiveSets: context.weeklySummary.effectiveSets,
      totalVolume: Math.round(context.weeklySummary.volume),
      prs: context.weeklySummary.prs,
      averageRpe: context.weeklySummary.averageRpe,
      proteinTarget: context.nutrientTargets.protein,
      calories: context.nutrientTargets.calories,
      waist: context.latestMeasurement ? context.latestMeasurement.waist : null,
      waistToHeight: context.waistToHeight,
      waistToHip: context.waistToHip,
      waistChestRatio: context.waistChestRatio,
      bodyFat: context.latestMeasurement ? context.latestMeasurement.bodyFat : null
    };

    const report = {
      type: 'priority-report',
      id: 'report-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
      title: 'Informe de priorización muscular',
      period: 'Últimos 7 días',
      profileName: context.profile.name || 'Atleta MyTrack',
      ageBand: context.ageBand.label,
      goal: context.goal.label,
      dataQuality: context.weeklySummary.sessionCount >= 3
        ? 'Datos recientes suficientes para orientar el mesociclo.'
        : 'Datos limitados: usa el informe como hipótesis y vuelve a evaluar después de 2–3 sesiones.',
      summary: 'Tienes ' + context.sessionsLabel + ' El análisis detecta ' + priorities.length + ' músculos con prioridad real y ' + maintain.length + ' con dosis de mantenimiento. ' + (reduce.length ? reduce.length + ' grupo(s) superan el MRV y deben reducir.' : 'Ningún grupo supera el MRV estimado; no necesitas recortar volumen todavía.') + ' El próximo bloque añade ' + totalAdded + ' series efectivas si tus sesiones y recuperación lo toleran.',
      crossAnalysis: crossAnalysis,
      priorities: priorities,
      maintain: maintain,
      reduce: reduce,
      watchlist: groups.filter(function (group) { return !group.aboveMRV && priorityIds.indexOf(group.id) < 0 && group.current < group.mev; }),
      mesocycle: mesocycle,
      keyMetrics: keyMetrics,
      directives: [
        'Prioriza ' + priorities.map(function (group) { return group.label; }).join(', ') + ' durante las próximas 4 semanas.',
        'No añadas series a ' + (maintain.slice(0, 3).map(function (group) { return group.label; }).join(', ') || 'ningún grupo') + '; mantén su dosis actual.',
        'Confirma progreso con carga/reps, no solo con el espejo: el peso semanal puede fluir por glucógeno y sodio.',
        'Si aparecen dolor articular, insomnio o caída de rendimiento, reduce la dosis antes de añadir ejercicios.'
      ],
      totalAdded: totalAdded,
      projectedEffectiveSets: totalVolume,
      references: referencesFor(['volume', 'volume2022', 'failure', 'whtr']),
      disclaimer: 'MEV, MAV y MRV son estimaciones prácticas de manejo de volumen, no verdades universales ni diagnóstico médico. Ajusta según recuperación, técnica y contexto. MyTrack no sustituye a un entrenador o profesional de salud.'
    };
    return report;
  }

  function reportToText(report) {
    if (!report) return '';
    const lines = [
      'MYTRACK · INFORME DE PRIORIZACIÓN MUSCULAR',
      'Generado: ' + new Date(report.createdAt).toLocaleString('es-EC'),
      report.summary,
      '',
      'PRIORIZAR:',
    ];
    report.priorities.forEach(function (group) {
      lines.push('- ' + group.label + ': ' + formatSeries(group.current) + ' → ' + formatSeries(group.target) + ' series (+' + group.addSets + '). ' + group.reason);
    });
    lines.push('', 'MANTENER:');
    report.maintain.forEach(function (group) {
      lines.push('- ' + group.label + ': ' + formatSeries(group.current) + ' series. ' + group.instruction);
    });
    lines.push('', 'REDUCIR:');
    if (!report.reduce.length) {
      lines.push('- Ningún grupo supera el MRV estimado en este corte.');
    } else {
      report.reduce.forEach(function (group) {
        lines.push('- ' + group.label + ': ' + formatSeries(group.current) + ' series. ' + group.instruction);
      });
    }
    lines.push('', 'MEDIDAS Y COMPOSICIÓN:', report.crossAnalysis);
    lines.push('', 'MESOCICLO:');
    report.mesocycle.forEach(function (week) {
      lines.push('- ' + week.title + ': ' + week.instruction);
    });
    lines.push('', 'REFERENCIAS:');
    report.references.forEach(function (ref) {
      lines.push('- ' + ref.authors + ' (' + ref.year + '). ' + ref.title + '. ' + ref.source + '. PMID: ' + (ref.pmid || 'N/D') + '.');
    });
    lines.push('', report.disclaimer);
    return lines.join('\n');
  }

  async function askExternalSpecialist(report, db, settings) {
    const context = reportToText(report);
    const messages = [
      { role: 'system', content: SPECIALIST_SYSTEM_PROMPT },
      { role: 'system', content: 'El informe analítico local ya contiene los datos objetivos. No sustituyas la selección de prioridades: interprétala y explica cómo ejecutarla sin inventar cifras.' },
      { role: 'user', content: 'Interpreta este informe de MyTrack y entrega una lectura breve y accionable para el usuario:\n\n' + context }
    ];
    const result = await postOpenAICompatible(settings, messages);
    return {
      type: 'external-specialist',
      source: 'external-llm',
      title: 'Lectura extendida del especialista',
      text: result.text,
      model: result.model
    };
  }

  function getSpecialistText(report) {
    return reportToText(report);
  }

  global.MyTrackAI = {
    normalizeText: normalizeText,
    escapeHtml: escapeHtml,
    isGreetingQuestion: isGreetingQuestion,
    isDomainQuestion: isDomainQuestion,
    isSafetyQuestion: isSafetyQuestion,
    answerCoach: answerCoach,
    buildUserContext: buildUserContext,
    contextToText: contextToText,
    getGreetingAnswer: getGreetingAnswer,
    getRefusalAnswer: getRefusalAnswer,
    getSafetyAnswer: getSafetyAnswer,
    askExternalCoach: askExternalCoach,
    buildPriorityReport: buildPriorityReport,
    reportToText: reportToText,
    getSpecialistText: getSpecialistText,
    askExternalSpecialist: askExternalSpecialist,
    starters: STARTERS
  };
})(typeof window !== 'undefined' ? window : globalThis);
