(function (global) {
  'use strict';

  const APP_VERSION = '1.2.0';
  const STORAGE_KEY = 'mytrack.state.v1';
  const USERS_KEY = 'mytrack_users';
  const SESSION_KEY = 'mytrack_session';
  const USER_DATA_PREFIX = 'mytrack_data_';
  const GUEST_USER_ID = 'guest';
  const MAP_LOW = 10;
  const MAP_HIGH = 20;

  const MUSCLE_GROUPS = [
    { id: 'pecho', label: 'Pecho', short: 'PECHO', view: 'front', region: 'Torso', mev: 8, mav: [12, 18], mrv: 22, cue: 'Pectoral mayor, porción esternocostal y clavicular.' },
    { id: 'espaldaAlta', label: 'Espalda alta', short: 'ESP. ALTA', view: 'back', region: 'Torso', mev: 8, mav: [12, 20], mrv: 24, cue: 'Trapecios medios e inferiores, romboides y erectores.' },
    { id: 'dorsales', label: 'Dorsales', short: 'DORSALES', view: 'back', region: 'Torso', mev: 8, mav: [12, 20], mrv: 22, cue: 'Latissimus dorsi, redondo mayor y teres major.' },
    { id: 'hombroAnterior', label: 'Hombro anterior', short: 'DELT. ANT.', view: 'front', region: 'Hombros', mev: 4, mav: [8, 14], mrv: 18, cue: 'Deltoides anterior; recibe mucha carga en presses.' },
    { id: 'hombroLateral', label: 'Hombro lateral', short: 'DELT. LAT.', view: 'front', region: 'Hombros', mev: 6, mav: [10, 18], mrv: 22, cue: 'Deltoides medio; clave para la amplitud visual.' },
    { id: 'hombroPosterior', label: 'Hombro posterior', short: 'DELT. POST.', view: 'back', region: 'Hombros', mev: 6, mav: [10, 20], mrv: 22, cue: 'Deltoides posterior; equilibrio frente-posterior.' },
    { id: 'biceps', label: 'Bíceps', short: 'BÍCEPS', view: 'front', region: 'Brazos', mev: 5, mav: [8, 16], mrv: 20, cue: 'Bíceps braquial y braquial anterior.' },
    { id: 'triceps', label: 'Tríceps', short: 'TRÍCEPS', view: 'back', region: 'Brazos', mev: 5, mav: [8, 16], mrv: 20, cue: 'Tríceps braquial: cabezas larga, lateral y medial.' },
    { id: 'cuadriceps', label: 'Cuádriceps', short: 'CUÁDRIC.', view: 'front', region: 'Piernas', mev: 8, mav: [12, 20], mrv: 24, cue: 'Recto femoral, vasto lateral, medial e intermedio.' },
    { id: 'isquios', label: 'Isquiosurales', short: 'ISQUIOS', view: 'back', region: 'Piernas', mev: 6, mav: [10, 16], mrv: 20, cue: 'Bíceps femoral, semitendinoso y semimembranoso.' },
    { id: 'gluteos', label: 'Glúteos', short: 'GLÚTEOS', view: 'back', region: 'Piernas', mev: 6, mav: [10, 18], mrv: 22, cue: 'Glúteo mayor, medio y menor; extensión y abducción.' },
    { id: 'pantorrillas', label: 'Pantorrillas', short: 'PANTORR.', view: 'back', region: 'Piernas', mev: 6, mav: [10, 16], mrv: 20, cue: 'Gastrocnemio y sóleo; rango completo y pausa.' },
    { id: 'core', label: 'Core', short: 'CORE', view: 'front', region: 'Torso', mev: 4, mav: [8, 16], mrv: 18, cue: 'Recto abdominal, oblicuos, transverso y estabilizadores.' }
  ];

  const MUSCLE_BY_ID = Object.fromEntries(MUSCLE_GROUPS.map(function (group) { return [group.id, group]; }));

  const EQUIPMENT_FILTERS = [
    { id: 'barra', label: 'Barra', short: 'Barra', icon: 'Dumbbell' },
    { id: 'mancuernas', label: 'Mancuernas', short: 'Mancuernas', icon: 'Dumbbell' },
    { id: 'maquinas', label: 'Máquinas de placas/palanca', short: 'Máquinas', icon: 'Cog' },
    { id: 'poleas', label: 'Poleas', short: 'Poleas', icon: 'Cable' },
    { id: 'peso-corporal', label: 'Peso corporal', short: 'Peso corporal', icon: 'PersonStanding' }
  ];

  function getEquipmentGroup(equipment) {
    const raw = String(equipment || '').toLowerCase();
    if (raw.indexOf('barra') >= 0) return 'barra';
    if (raw.indexOf('mancuerna') >= 0 || raw.indexOf('kettlebell') >= 0 || raw.indexOf('maza') >= 0) return 'mancuernas';
    if (raw.indexOf('polea') >= 0 || raw.indexOf('cable') >= 0) return 'poleas';
    if (raw.indexOf('corporal') >= 0 || raw.indexOf('rueda') >= 0 || raw.indexOf('banda') >= 0 || raw.indexOf('barra fija') >= 0) return 'peso-corporal';
    return 'maquinas';
  }

  function getEquipmentLabel(equipment) {
    const id = getEquipmentGroup(equipment);
    const match = EQUIPMENT_FILTERS.find(function (item) { return item.id === id; });
    return match ? match.short : 'Máquinas';
  }

  const EXPERIENCE_LEVELS = [
    { id: 'novato', label: 'Novato', detail: 'Menos de 12 meses entrenando de forma constante.' },
    { id: 'intermedio', label: 'Intermedio', detail: '12 a 36 meses con progresión y técnica consolidada.' },
    { id: 'avanzado', label: 'Avanzado', detail: 'Más de 36 meses; progreso más lento y planificado.' }
  ];

  const GOALS = [
    { id: 'volumen', label: 'Volumen / hipertrofia', short: 'Volumen', detail: 'Superávit calórico controlado para maximizar tejido muscular.' },
    { id: 'definicion', label: 'Definición / pérdida de grasa', short: 'Definición', detail: 'Déficit moderado preservando fuerza y masa magra.' },
    { id: 'recomposicion', label: 'Recomposición', short: 'Recomp.', detail: 'Energía cercana al mantenimiento con proteína y fuerza altas.' }
  ];

  const ACTIVITY_LEVELS = [
    { id: 'sedentario', label: 'Sedentario', factor: 1.2, detail: 'Trabajo de escritorio y poco movimiento fuera del gimnasio.' },
    { id: 'ligero', label: 'Ligero', factor: 1.375, detail: '1–2 sesiones de entrenamiento por semana.' },
    { id: 'moderado', label: 'Moderado', factor: 1.55, detail: '3–4 sesiones por semana y actividad diaria normal.' },
    { id: 'alto', label: 'Alto', factor: 1.725, detail: '5–6 sesiones intensas o trabajo físicamente activo.' },
    { id: 'muyAlto', label: 'Muy alto', factor: 1.9, detail: 'Doble sesión, deporte de competición o trabajo físico pesado.' }
  ];

  const EXERCISES = [
    { id: 'barbell-bench-press', name: 'Press banca con barra', muscle: 'pecho', secondary: ['triceps', 'hombroAnterior'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 180, standardKey: 'bench', cue: 'Escápulas retraídas, pies firmes y barra en línea con el esternón bajo.' },
    { id: 'incline-dumbbell-press', name: 'Press inclinado con mancuernas', muscle: 'pecho', secondary: ['hombroAnterior', 'triceps'], type: 'compound', equipment: 'Mancuernas', level: 'Intermedio', rest: 120, cue: 'Banco a 25–35°, codos a 45–60° del torso y rango sin dolor.' },
    { id: 'dumbbell-fly', name: 'Aperturas con mancuernas', muscle: 'pecho', secondary: ['hombroAnterior'], type: 'isolation', equipment: 'Mancuernas', level: 'Principiante', rest: 90, cue: 'Codos semiflexionados fijos; busca estiramiento, no choque de mancuernas.' },
    { id: 'cable-crossover', name: 'Cruce de poleas', muscle: 'pecho', secondary: ['hombroAnterior'], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 75, cue: 'Torso estable y un pequeño cruce de manos al final de la fase concéntrica.' },
    { id: 'push-up', name: 'Flexiones', muscle: 'pecho', secondary: ['triceps', 'hombroAnterior'], type: 'compound', equipment: 'Peso corporal', level: 'Principiante', rest: 60, cue: 'Cuerpo en línea, glúteos activos y codos orientados hacia atrás.' },
    { id: 'parallel-bar-dips', name: 'Fondos en paralelas', muscle: 'pecho', secondary: ['triceps', 'hombroAnterior'], type: 'compound', equipment: 'Peso corporal', level: 'Avanzado', rest: 120, cue: 'Inclina ligeramente el torso; no desciendas más allá de tu rango cómodo de hombro.' },
    { id: 'machine-chest-press', name: 'Press de pecho en máquina', muscle: 'pecho', secondary: ['triceps', 'hombroAnterior'], type: 'compound', equipment: 'Máquina', level: 'Principiante', rest: 120, cue: 'Ajusta el asiento para que las empuñaduras queden a la altura del pecho.' },
    { id: 'cable-fly-high-to-low', name: 'Cruce de polea alto a bajo', muscle: 'pecho', secondary: ['hombroAnterior'], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 75, cue: 'Trayectoria descendente y controlada; evita encoger los hombros.' },
    { id: 'low-to-high-cable-fly', name: 'Cruce de polea bajo a alto', muscle: 'pecho', secondary: ['hombroAnterior'], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 75, cue: 'Cierra hacia la altura del pecho; mantén las costillas abajo.' },
    { id: 'overhead-press', name: 'Press militar de pie', muscle: 'hombroAnterior', secondary: ['triceps'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 180, standardKey: 'ohp', cue: 'Glúteos y core activos; saca la cabeza al pasar la barra y termina encima de ella.' },
    { id: 'dumbbell-shoulder-press', name: 'Press de hombros con mancuernas', muscle: 'hombroAnterior', secondary: ['triceps'], type: 'compound', equipment: 'Mancuernas', level: 'Principiante', rest: 120, cue: 'Codos ligeramente al frente y rango sin compensar con la lumbar.' },
    { id: 'lateral-raise', name: 'Elevaciones laterales', muscle: 'hombroLateral', secondary: [], type: 'isolation', equipment: 'Mancuernas', level: 'Principiante', rest: 60, cue: 'Guía con los codos, no con las manos; evita balanceo y eleva hasta el hombro.' },
    { id: 'cable-lateral-raise', name: 'Elevación lateral en polea', muscle: 'hombroLateral', secondary: [], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 60, cue: 'Tensión constante en todo el arco; pausa breve arriba.' },
    { id: 'upright-row', name: 'Remo al mentón', muscle: 'hombroLateral', secondary: ['espaldaAlta'], type: 'isolation', equipment: 'Barra', level: 'Intermedio', rest: 90, cue: 'Agarre ancho y rango sin dolor; no fuerces la rotación interna del hombro.' },
    { id: 'reverse-pec-deck', name: 'Posterior en pec deck', muscle: 'hombroPosterior', secondary: ['espaldaAlta'], type: 'isolation', equipment: 'Máquina', level: 'Principiante', rest: 60, cue: 'Pecho apoyado, codos guían el movimiento y escápulas se juntan al final.' },
    { id: 'face-pull', name: 'Face pull en polea', muscle: 'hombroPosterior', secondary: ['espaldaAlta'], type: 'isolation', equipment: 'Polea', level: 'Principiante', rest: 60, cue: 'Tira hacia la frente separando la cuerda; rota externamente los hombros.' },
    { id: 'pull-up', name: 'Dominadas', muscle: 'dorsales', secondary: ['biceps', 'espaldaAlta'], type: 'compound', equipment: 'Peso corporal', level: 'Avanzado', rest: 180, cue: 'Inicia con las escápulas hacia abajo; pecho hacia la barra sin balanceo.' },
    { id: 'lat-pulldown', name: 'Jalón al pecho', muscle: 'dorsales', secondary: ['biceps'], type: 'compound', equipment: 'Polea', level: 'Principiante', rest: 120, cue: 'Pecho alto y codos hacia las costillas; no lleves la barra detrás del cuello.' },
    { id: 'barbell-row', name: 'Remo con barra', muscle: 'espaldaAlta', secondary: ['dorsales', 'biceps', 'hombroPosterior'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 180, standardKey: 'row', cue: 'Torso estable a 30–45°, barra al abdomen y sin tirones lumbares.' },
    { id: 'chest-supported-row', name: 'Remo en banco inclinado', muscle: 'espaldaAlta', secondary: ['dorsales', 'biceps'], type: 'compound', equipment: 'Mancuernas', level: 'Intermedio', rest: 120, cue: 'Pecho apoyado para aislar la espalda y llevar los codos atrás.' },
    { id: 'seated-cable-row', name: 'Remo sentado en polea', muscle: 'espaldaAlta', secondary: ['dorsales', 'biceps'], type: 'compound', equipment: 'Polea', level: 'Principiante', rest: 120, cue: 'Columna neutra; imagina llevar los codos hacia atrás, no solo jalar con manos.' },
    { id: 't-bar-row', name: 'Remo en T', muscle: 'espaldaAlta', secondary: ['dorsales', 'biceps'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 150, cue: 'Agarre neutro, pecho orgulloso y control excéntrico de 2 segundos.' },
    { id: 'straight-arm-pulldown', name: 'Jalón a brazos rectos', muscle: 'dorsales', secondary: ['triceps'], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 90, cue: 'Codos casi fijos; inicia el movimiento llevando los brazos hacia el cuerpo.' },
    { id: 'shrug', name: 'Encogimientos de hombros', muscle: 'espaldaAlta', secondary: [], type: 'isolation', equipment: 'Mancuernas', level: 'Principiante', rest: 90, cue: 'Eleva directamente los hombros y evita rotar la articulación.' },
    { id: 'conventional-deadlift', name: 'Peso muerto convencional', muscle: 'isquios', secondary: ['gluteos', 'espaldaAlta'], type: 'compound', equipment: 'Barra', level: 'Avanzado', rest: 240, standardKey: 'deadlift', cue: 'Barra pegada a la pierna, espalda neutra y empuje del piso con el mediopié.' },
    { id: 'romanian-deadlift', name: 'Peso muerto rumano', muscle: 'isquios', secondary: ['gluteos', 'espaldaAlta'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 180, cue: 'Bisagra de cadera, rodillas semiflexionadas y estiramiento sin curvar la columna.' },
    { id: 'back-squat', name: 'Sentadilla trasera', muscle: 'cuadriceps', secondary: ['gluteos', 'isquios', 'core'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 240, standardKey: 'squat', cue: 'Respira y bracea; rodillas siguen la dirección de los pies durante todo el recorrido.' },
    { id: 'front-squat', name: 'Sentadilla frontal', muscle: 'cuadriceps', secondary: ['gluteos', 'core'], type: 'compound', equipment: 'Barra', level: 'Avanzado', rest: 180, cue: 'Codos altos, torso vertical y profundidad controlada.' },
    { id: 'leg-press', name: 'Prensa de piernas', muscle: 'cuadriceps', secondary: ['gluteos', 'isquios'], type: 'compound', equipment: 'Máquina', level: 'Principiante', rest: 120, cue: 'Lumbar y cadera apoyadas; no bloquees las rodillas con un golpe al final.' },
    { id: 'bulgarian-split-squat', name: 'Sentadilla búlgara', muscle: 'cuadriceps', secondary: ['gluteos', 'isquios'], type: 'compound', equipment: 'Mancuernas', level: 'Intermedio', rest: 120, cue: 'Pie trasero elevado y torso estable; distribuye la carga sin perder el equilibrio.' },
    { id: 'leg-extension', name: 'Extensión de cuádriceps', muscle: 'cuadriceps', secondary: [], type: 'isolation', equipment: 'Máquina', level: 'Principiante', rest: 75, cue: 'Alinea la rodilla con el eje de la máquina y controla la bajada.' },
    { id: 'lying-leg-curl', name: 'Curl femoral tumbado', muscle: 'isquios', secondary: [], type: 'isolation', equipment: 'Máquina', level: 'Principiante', rest: 75, cue: 'Mantén la cadera pegada al banco y evita arquear la lumbar.' },
    { id: 'seated-leg-curl', name: 'Curl femoral sentado', muscle: 'isquios', secondary: [], type: 'isolation', equipment: 'Máquina', level: 'Principiante', rest: 75, cue: 'Ajusta el respaldo y lleva los talones hacia abajo y atrás sin impulso.' },
    { id: 'hip-thrust', name: 'Hip thrust con barra', muscle: 'gluteos', secondary: ['isquios'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 120, cue: 'Barbilla al pecho, costillas abajo y extensión de cadera sin hiperextender la lumbar.' },
    { id: 'glute-bridge', name: 'Puente de glúteo', muscle: 'gluteos', secondary: ['isquios'], type: 'compound', equipment: 'Peso corporal', level: 'Principiante', rest: 60, cue: 'Empuja con los pies, aprieta glúteos arriba y mantén la pelvis neutra.' },
    { id: 'cable-kickback', name: 'Patada de glúteo en polea', muscle: 'gluteos', secondary: [], type: 'isolation', equipment: 'Polea', level: 'Principiante', rest: 60, cue: 'Torso quieto y movimiento desde la cadera; no arquees la espalda.' },
    { id: 'standing-calf-raise', name: 'Elevación de talones de pie', muscle: 'pantorrillas', secondary: [], type: 'isolation', equipment: 'Máquina', level: 'Principiante', rest: 60, cue: 'Rango completo con pausa de 1 segundo arriba y estiramiento abajo.' },
    { id: 'seated-calf-raise', name: 'Elevación de talones sentado', muscle: 'pantorrillas', secondary: [], type: 'isolation', equipment: 'Máquina', level: 'Principiante', rest: 60, cue: 'Rodillas a 90° para enfatizar el sóleo; controla cada repetición.' },
    { id: 'hanging-leg-raise', name: 'Elevación de piernas colgado', muscle: 'core', secondary: [], type: 'isolation', equipment: 'Peso corporal', level: 'Intermedio', rest: 75, cue: 'Enrolla la pelvis, no solo levantes las piernas; evita balanceo.' },
    { id: 'cable-crunch', name: 'Crunch en polea', muscle: 'core', secondary: [], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 75, cue: 'Flexiona la columna desde el abdomen; cadera estable y rango controlado.' },
    { id: 'ab-wheel-rollout', name: 'Rollout con rueda abdominal', muscle: 'core', secondary: [], type: 'isolation', equipment: 'Rueda', level: 'Avanzado', rest: 90, cue: 'Costillas abajo y pelvis neutra; extiende solo hasta donde controles la lumbar.' },
    { id: 'plank', name: 'Plancha frontal', muscle: 'core', secondary: [], type: 'isolation', equipment: 'Peso corporal', level: 'Principiante', rest: 60, cue: 'Aprieta glúteos y empuja el suelo; una línea recta vale más que diez minutos arqueados.' },
    { id: 'barbell-curl', name: 'Curl con barra', muscle: 'biceps', secondary: [], type: 'isolation', equipment: 'Barra', level: 'Principiante', rest: 75, cue: 'Codos cerca del torso y sin balanceo; controla la fase de bajada.' },
    { id: 'incline-dumbbell-curl', name: 'Curl inclinado con mancuernas', muscle: 'biceps', secondary: [], type: 'isolation', equipment: 'Mancuernas', level: 'Intermedio', rest: 75, cue: 'Hombros atrás en el banco para estirar la cabeza larga del bíceps.' },
    { id: 'hammer-curl', name: 'Curl martillo', muscle: 'biceps', secondary: [], type: 'isolation', equipment: 'Mancuernas', level: 'Principiante', rest: 60, cue: 'Agarre neutro y muñeca firme; trabaja bíceps y braquial.' },
    { id: 'cable-triceps-pushdown', name: 'Extensión de tríceps en polea', muscle: 'triceps', secondary: [], type: 'isolation', equipment: 'Polea', level: 'Principiante', rest: 60, cue: 'Codos fijos al costado y extensión completa sin mover los hombros.' },
    { id: 'overhead-triceps-extension', name: 'Extensión de tríceps sobre la cabeza', muscle: 'triceps', secondary: [], type: 'isolation', equipment: 'Mancuernas', level: 'Principiante', rest: 75, cue: 'Codos apuntan al frente y cerca de la cabeza; estira la cabeza larga.' },
    { id: 'skull-crusher', name: 'Rompecráneos', muscle: 'triceps', secondary: [], type: 'isolation', equipment: 'Barra EZ', level: 'Intermedio', rest: 75, cue: 'Codos estables y bajada controlada detrás de la frente.' },
    { id: 'close-grip-bench-press', name: 'Press banca agarre cerrado', muscle: 'triceps', secondary: ['pecho', 'hombroAnterior'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 120, cue: 'Agarre a la anchura de los hombros y codos cerca del torso.' },
    { id: 'farmer-carry', name: 'Paseo del granjero', muscle: 'core', secondary: ['espaldaAlta'], type: 'compound', equipment: 'Mancuernas', level: 'Principiante', rest: 120, cue: 'Camina alto, mirada al frente y abdomen activo; pasos cortos y firmes.' },
    { id: 'incline-barbell-bench-press', name: 'Press inclinado con barra', muscle: 'pecho', secondary: ['hombroAnterior', 'triceps'], type: 'compound', equipment: 'Barra', level: 'Intermedio', rest: 150, cue: 'Banco a 30°, escápulas retraídas y barra hacia la línea clavicular; no rebotes en el pecho.' },
    { id: 'pec-deck-fly', name: 'Pec deck en máquina', muscle: 'pecho', secondary: ['hombroAnterior'], type: 'isolation', equipment: 'Máquina de placas', level: 'Principiante', rest: 75, cue: 'Codos a la altura del pecho, espalda apoyada y cierre sin choque de placas.' },
    { id: 'dumbbell-pullover', name: 'Pullover con mancuerna', muscle: 'pecho', secondary: ['dorsales', 'triceps'], type: 'isolation', equipment: 'Mancuernas', level: 'Intermedio', rest: 90, cue: 'Codos semiflexionados y costillas abajo; siente el estiramiento sin arquearte.' },
    { id: 'arnold-press', name: 'Press Arnold', muscle: 'hombroAnterior', secondary: ['hombroLateral', 'triceps'], type: 'compound', equipment: 'Mancuernas', level: 'Intermedio', rest: 120, cue: 'Rota las palmas mientras subes; evita arquear la lumbar y controla la bajada.' },
    { id: 'cable-front-raise', name: 'Elevación frontal en polea', muscle: 'hombroAnterior', secondary: [], type: 'isolation', equipment: 'Polea', level: 'Principiante', rest: 60, cue: 'Torso firme y elevación hasta la altura de los ojos; no uses impulso de cadera.' },
    { id: 'machine-lateral-raise', name: 'Elevación lateral en máquina', muscle: 'hombroLateral', secondary: [], type: 'isolation', equipment: 'Máquina de placas', level: 'Principiante', rest: 60, cue: 'Ajusta el asiento y empuja con el codo; evita encoger los hombros al final.' },
    { id: 'reverse-cable-fly', name: 'Apertura posterior en polea', muscle: 'hombroPosterior', secondary: ['espaldaAlta'], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 60, cue: 'Codos casi extendidos, pecho alto y apertura hasta la línea del torso.' },
    { id: 'chin-up', name: 'Dominadas supinas', muscle: 'dorsales', secondary: ['biceps', 'espaldaAlta'], type: 'compound', equipment: 'Peso corporal', level: 'Avanzado', rest: 180, cue: 'Agarre supino al ancho de hombros; inicia bajando las escápulas y evita balancearte.' },
    { id: 'machine-row', name: 'Remo en máquina de placas', muscle: 'espaldaAlta', secondary: ['dorsales', 'biceps'], type: 'compound', equipment: 'Máquina de placas', level: 'Principiante', rest: 120, cue: 'Pecho apoyado, codos hacia atrás y pausa de un segundo en la contracción.' },
    { id: 'single-arm-cable-row', name: 'Remo unilateral en polea', muscle: 'espaldaAlta', secondary: ['dorsales', 'biceps'], type: 'compound', equipment: 'Polea', level: 'Intermedio', rest: 90, cue: 'Costillas abajo y torso quieto; lleva el codo hacia la cadera sin rotar de más.' },
    { id: 'meadows-row', name: 'Remo Meadows', muscle: 'espaldaAlta', secondary: ['dorsales', 'biceps'], type: 'compound', equipment: 'Barra', level: 'Avanzado', rest: 150, cue: 'Barra en esquina, cadera estable y tirón en arco; evita convertirlo en un peso muerto unilateral.' },
    { id: 'rack-pull', name: 'Peso muerto desde soporte', muscle: 'espaldaAlta', secondary: ['isquios', 'gluteos', 'dorsales'], type: 'compound', equipment: 'Barra', level: 'Avanzado', rest: 210, cue: 'Barra a media espinilla, espalda neutra y empuje del piso; no rebotes la barra en los topes.' },
    { id: 'hack-squat', name: 'Sentadilla en hack', muscle: 'cuadriceps', secondary: ['gluteos'], type: 'compound', equipment: 'Máquina de placas', level: 'Intermedio', rest: 150, cue: 'Espalda completa apoyada, rodillas siguiendo los pies y profundidad sin despegar la cadera.' },
    { id: 'pendulum-squat', name: 'Sentadilla pendular', muscle: 'cuadriceps', secondary: ['gluteos', 'isquios'], type: 'compound', equipment: 'Máquina de palanca', level: 'Intermedio', rest: 150, cue: 'Ajusta el respaldo para que la cadera tenga apoyo; baja controlado y empuja con el mediopié.' },
    { id: 'dumbbell-step-up', name: 'Subida al cajón con mancuernas', muscle: 'cuadriceps', secondary: ['gluteos', 'isquios'], type: 'compound', equipment: 'Mancuernas', level: 'Intermedio', rest: 90, cue: 'Altura de rodilla estable, empuja con la pierna de arriba y baja sin dejarte caer.' },
    { id: 'good-morning', name: 'Buenos días con barra', muscle: 'isquios', secondary: ['gluteos', 'espaldaAlta'], type: 'compound', equipment: 'Barra', level: 'Avanzado', rest: 150, cue: 'Bisagra pura de cadera con rodillas suaves; detén el descenso cuando la espalda quiera redondearse.' },
    { id: 'nordic-curl', name: 'Curl nórdico', muscle: 'isquios', secondary: ['gluteos'], type: 'isolation', equipment: 'Peso corporal', level: 'Avanzado', rest: 120, cue: 'Cadera extendida y descenso lento; usa las manos para frenar solo si es necesario.' },
    { id: 'hip-abduction-machine', name: 'Abducción de cadera en máquina', muscle: 'gluteos', secondary: [], type: 'isolation', equipment: 'Máquina de placas', level: 'Principiante', rest: 60, cue: 'Pelvis estable, abre con control y evita echar el torso atrás para hacer palanca.' },
    { id: 'donkey-calf-raise', name: 'Elevación de talones donkeys', muscle: 'pantorrillas', secondary: [], type: 'isolation', equipment: 'Máquina de placas', level: 'Intermedio', rest: 60, cue: 'Cadera flexionada y rodillas casi extendidas; pausa arriba y estiramiento completo abajo.' },
    { id: 'tibialis-raise', name: 'Elevación de tibial anterior', muscle: 'pantorrillas', secondary: [], type: 'isolation', equipment: 'Peso corporal', level: 'Principiante', rest: 60, cue: 'Talones apoyados y punta de pies hacia arriba; sube lento y controla la bajada.' },
    { id: 'hanging-knee-raise', name: 'Elevación de rodillas colgado', muscle: 'core', secondary: [], type: 'isolation', equipment: 'Peso corporal', level: 'Intermedio', rest: 75, cue: 'Enrolla la pelvis y evita balanceo; si cuelgas con lumbar arqueada, regresa a una variante más fácil.' },
    { id: 'pallof-press', name: 'Press Pallof', muscle: 'core', secondary: ['espaldaAlta'], type: 'isolation', equipment: 'Polea', level: 'Principiante', rest: 60, cue: 'Polea a la altura del pecho, abdomen firme y brazos que resisten la rotación.' },
    { id: 'dead-bug', name: 'Dead bug', muscle: 'core', secondary: [], type: 'isolation', equipment: 'Peso corporal', level: 'Principiante', rest: 45, cue: 'Lumbar pegada al suelo y respiración lenta; extiende solo hasta donde no se despegue la pelvis.' },
    { id: 'cable-woodchop', name: 'Leñador en polea', muscle: 'core', secondary: ['hombroPosterior'], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 60, cue: 'Cadera y torso rotan juntos; no tires solo con los brazos ni bloquees la respiración.' },
    { id: 'preacher-curl', name: 'Curl predicador', muscle: 'biceps', secondary: [], type: 'isolation', equipment: 'Barra EZ', level: 'Principiante', rest: 75, cue: 'Axilas cerca del pad y extensión sin perder tensión; no rebotes en la parte baja.' },
    { id: 'cable-curl', name: 'Curl en polea', muscle: 'biceps', secondary: [], type: 'isolation', equipment: 'Polea', level: 'Principiante', rest: 60, cue: 'Codos fijos, muñecas neutras y tensión continua; evita llevar los hombros adelante.' },
    { id: 'rope-hammer-curl', name: 'Curl martillo en polea', muscle: 'biceps', secondary: [], type: 'isolation', equipment: 'Polea', level: 'Principiante', rest: 60, cue: 'Agarre neutro y codos quietos; separa la cuerda solo si mantienes la muñeca alineada.' },
    { id: 'assisted-dip-machine', name: 'Fondos asistidos en máquina', muscle: 'triceps', secondary: ['pecho', 'hombroAnterior'], type: 'compound', equipment: 'Máquina de placas', level: 'Principiante', rest: 120, cue: 'Torso casi vertical, codos hacia atrás y descenso sin dolor de hombro.' },
    { id: 'cable-overhead-triceps-extension', name: 'Extensión de tríceps sobre la cabeza en polea', muscle: 'triceps', secondary: [], type: 'isolation', equipment: 'Polea', level: 'Intermedio', rest: 75, cue: 'Codos apuntando al frente, costillas abajo y extensión completa sin mover los hombros.' },
    { id: 'dumbbell-skull-crusher', name: 'Rompecráneos con mancuernas', muscle: 'triceps', secondary: [], type: 'isolation', equipment: 'Mancuernas', level: 'Intermedio', rest: 75, cue: 'Codos estables y bajada detrás de la frente; no abras los codos para completar la repetición.' }
  ];

  const EXERCISE_BY_ID = Object.fromEntries(EXERCISES.map(function (exercise) { return [exercise.id, exercise]; }));

  const TECHNIQUE_PATTERNS = {
    'horizontal-press': {
      label: 'Empuje horizontal',
      start: 'Apoya la cabeza, la pelvis y los omóplatos en el banco. Retrae las escápulas, lleva el pecho arriba y mantén los pies firmes. Agarre ligeramente más ancho que los hombros.',
      path: 'Desciende la carga en 2–3 segundos hacia la línea del pecho, con codos a 45–60° del torso. Empuja el suelo con los pies y extiende sin perder la retracción escapular.',
      error: 'Rebotar en el pecho, abrir los codos a 90° o despegar la cadera del banco para mover más peso.',
      tempo: '3 s abajo · 1 s de pausa · 1–2 s arriba',
      videoQuery: 'técnica correcta press banca'
    },
    'vertical-press': {
      label: 'Empuje vertical',
      start: 'De pie o sentado con el core activo, costillas abajo y muñecas alineadas con los codos. La carga parte a la altura de los hombros.',
      path: 'Empuja hacia arriba dejando que la cabeza pase ligeramente atrás cuando la carga cruza la frente. Termina con los brazos extendidos sobre la cabeza y baja con control.',
      error: 'Arquear la lumbar, encoger los hombros o empujar la carga por delante de la cabeza en lugar de sobre ella.',
      tempo: '2–3 s abajo · 1 s arriba',
      videoQuery: 'técnica correcta press militar'
    },
    'fly': {
      label: 'Apertura / aducción',
      start: 'Codos semiflexionados y fijos, hombros abajo y lejos de las orejas. Elige una carga que permita sentir el estiramiento sin perder el control.',
      path: 'Abre el arco hasta un estiramiento cómodo y cierra en 1–2 segundos imaginando que abrazas un tronco. No busques juntar las manos a costa de rotar el hombro.',
      error: 'Convertir la apertura en un press, encoger los hombros o dejar que los codos se extiendan y flexionen durante el recorrido.',
      tempo: '3 s apertura · 1–2 s cierre',
      videoQuery: 'técnica correcta aperturas pecho'
    },
    'lateral-raise': {
      label: 'Elevación lateral',
      start: 'Torso firme, costillas abajo, codos ligeramente flexionados y carga a los costados. Piensa en empujar el peso lejos del cuerpo con el codo.',
      path: 'Eleva hasta la altura del hombro aproximadamente, con la muñeca alineada. Pausa breve arriba y baja en 2–3 segundos sin dejar caer la carga.',
      error: 'Balancear el torso, encoger el trapecio o subir por encima del hombro perdiendo la tensión del deltoides.',
      tempo: '2 s arriba · 1 s pausa · 2–3 s abajo',
      videoQuery: 'técnica correcta elevaciones laterales'
    },
    'rear-delt': {
      label: 'Deltoides posterior',
      start: 'Pecho abierto, hombros abajo y codos casi extendidos. La carga debe quedar delante, no detrás, para mantener tensión.',
      path: 'Abre los brazos hacia atrás y afuera en un arco corto, apretando la parte posterior del hombro. Regresa lento sin perder la postura.',
      error: 'Encoger los trapecios, usar impulso de cadera o abrir más allá del rango en el que el hombro permanece cómodo.',
      tempo: '2 s apertura · 1 s pausa · 2 s regreso',
      videoQuery: 'técnica correcta deltoides posterior polea'
    },
    row: {
      label: 'Tirón horizontal',
      start: 'Torso estable, columna neutra y hombros activos. Escápulas ligeramente hacia abajo y atrás, sin perder la curvatura natural.',
      path: 'Lleva los codos hacia atrás y hacia la cadera en 2 segundos, sin encoger el cuello. Pausa en la máxima contracción y regresa con control.',
      error: 'Tirar solo con las manos, redondear la espalda o balancear el torso para completar la repetición.',
      tempo: '2 s tirón · 1 s pausa · 2–3 s regreso',
      videoQuery: 'técnica correcta remo espalda'
    },
    'vertical-pull': {
      label: 'Tirón vertical',
      start: 'Agarre firme, hombros lejos de las orejas y pecho alto. Antes de flexionar los codos, baja las escápulas.',
      path: 'Lleva los codos hacia las costillas y el pecho hacia la barra o el jalón en 1–2 segundos. Regresa hasta un estiramiento controlado sin perder la postura.',
      error: 'Balancearse, llevar la barra detrás del cuello o iniciar el movimiento solo con los brazos sin depresión escapular.',
      tempo: '1–2 s arriba · 2–3 s bajada',
      videoQuery: 'técnica correcta dominadas o jalón al pecho'
    },
    pullover: {
      label: 'Pullover',
      start: 'Apoya la cabeza y la pelvis, costillas abajo y carga sobre el pecho con codos semiflexionados.',
      path: 'Lleva la carga atrás y arriba en un arco hasta sentir estiramiento en pecho y dorsales. Regresa por el mismo camino sin arquear la lumbar.',
      error: 'Abrir los codos, arquear la espalda para ganar rango o usar una carga que fuerce el hombro.',
      tempo: '3 s atrás · 1 s pausa · 2 s regreso',
      videoQuery: 'técnica correcta pullover mancuerna'
    },
    squat: {
      label: 'Sentadilla / empuje de piernas',
      start: 'Pies estables, rodillas alineadas con la punta de los pies y core firme. Respira y bracea antes de iniciar.',
      path: 'Desciende controlando la cadera y las rodillas, manteniendo el pie completo en el suelo. Empuja para subir sin bloquear la respiración ni perder la trayectoria.',
      error: 'Rodillas colapsando hacia dentro, talones despegados o profundidad que hace redondear la lumbar.',
      tempo: '2–3 s abajo · 1 s pausa · 1–2 s arriba',
      videoQuery: 'técnica correcta sentadilla'
    },
    hinge: {
      label: 'Bisagra de cadera',
      start: 'Pies al ancho de cadera, rodillas suaves y carga cerca del cuerpo. Espalda neutra y abdomen activo.',
      path: 'Lleva la cadera hacia atrás mientras la carga desciende pegada a las piernas. Siente el estiramiento de isquios y sube empujando la cadera hacia adelante.',
      error: 'Convertirlo en sentadilla, redondear la espalda o hiperextender la lumbar arriba.',
      tempo: '3 s bajada · 1 s pausa · 1–2 s subida',
      videoQuery: 'técnica correcta peso muerto rumano'
    },
    lunge: {
      label: 'Zancada / unilateral',
      start: 'Paso estable, pelvis cuadrada y torso firme. La mayor parte del peso debe quedar en la pierna delantera.',
      path: 'Desciende de forma controlada manteniendo la rodilla delantera siguiendo el pie. Empuja con el mediopié para volver sin perder el equilibrio.',
      error: 'Dar un paso demasiado corto, colapsar la rodilla hacia dentro o empujar con la pierna trasera en exceso.',
      tempo: '2–3 s bajada · 1 s pausa · 1–2 s subida',
      videoQuery: 'técnica correcta sentadilla búlgara'
    },
    'leg-extension': {
      label: 'Extensión de rodilla',
      start: 'Alinea la rodilla con el eje de la máquina y ajusta el respaldo para que la cadera quede estable.',
      path: 'Extiende la rodilla en 1–2 segundos hasta cerca del bloqueo, pausa breve y baja en 2–3 segundos sin dejar caer el peso.',
      error: 'Golpear el tope, despegar la cadera o usar un rango que produzca dolor en la rodilla.',
      tempo: '2 s extensión · 1 s pausa · 3 s bajada',
      videoQuery: 'técnica correcta extensión de cuádriceps'
    },
    'leg-curl': {
      label: 'Flexión de rodilla',
      start: 'Ajusta el eje de la máquina a la rodilla y mantén la cadera pegada al apoyo.',
      path: 'Lleva el talón hacia el glúteo en 1–2 segundos, aprieta isquios y regresa lento hasta el estiramiento controlado.',
      error: 'Arquear la lumbar, despegar la cadera o usar impulso para completar la flexión.',
      tempo: '2 s flexión · 1 s pausa · 3 s regreso',
      videoQuery: 'técnica correcta curl femoral'
    },
    'hip-extension': {
      label: 'Extensión de cadera',
      start: 'Apoya la espalda alta, coloca los pies firmes y mantén las costillas abajo con la barbilla ligeramente recogida.',
      path: 'Empuja con los talones y extiende la cadera hasta alinear tronco y muslos. Aprieta glúteos sin arquear la lumbar y baja con control.',
      error: 'Hiperextender la columna, empujar con la punta de los pies o buscar más rango con la lumbar.',
      tempo: '1–2 s arriba · 1 s pausa · 2–3 s abajo',
      videoQuery: 'técnica correcta hip thrust'
    },
    abduction: {
      label: 'Abducción de cadera',
      start: 'Pelvis neutra y espalda apoyada. Ajusta el rango para que la apertura no te obligue a inclinarte.',
      path: 'Abre las piernas contra la resistencia en 2 segundos, pausa y regresa lento sin dejar que el peso golpee.',
      error: 'Echar el torso atrás, despegar la pelvis o usar impulso para abrir más.',
      tempo: '2 s apertura · 1 s pausa · 2 s cierre',
      videoQuery: 'técnica correcta abducción de cadera máquina'
    },
    calf: {
      label: 'Pantorrilla',
      start: 'Pies estables, rodillas alineadas y talones libres para permitir el descenso. Usa un rango sin dolor.',
      path: 'Sube los talones lo más alto posible en 1–2 segundos, pausa arriba y baja en 2–3 segundos hasta el estiramiento completo.',
      error: 'Rebotar, usar un rango parcial o doblar las rodillas para convertir el ejercicio en un empuje de piernas.',
      tempo: '2 s arriba · 1 s pausa · 3 s abajo',
      videoQuery: 'técnica correcta elevación de talones'
    },
    'core-flexion': {
      label: 'Flexión de tronco',
      start: 'Costillas abajo, pelvis neutra y abdomen activo. Evita tirar del cuello o compensar con la cadera.',
      path: 'Flexiona la columna llevando las costillas hacia la pelvis, exhala y regresa controlando el arco.',
      error: 'Tirar con las manos, usar impulso o buscar rango con la lumbar en lugar del abdomen.',
      tempo: '2 s flexión · 1 s pausa · 2 s regreso',
      videoQuery: 'técnica correcta crunch en polea'
    },
    'anti-extension': {
      label: 'Anti-extensión / estabilidad',
      start: 'Costillas abajo, glúteos activos y pelvis neutra. Respira sin perder la posición.',
      path: 'Resiste la extensión lumbar mientras extiendes brazos o piernas. Mantén el abdomen firme y vuelve sin colapsar.',
      error: 'Arquear la lumbar, aguantar la respiración o avanzar más allá del rango que puedes controlar.',
      tempo: '3–4 s de ida · 2–3 s de vuelta',
      videoQuery: 'técnica correcta plancha abdominal'
    },
    curl: {
      label: 'Flexión de codo',
      start: 'Codos cerca del torso o apoyados, hombros abajo y muñecas neutras. Elige una carga que no obligue a balancearse.',
      path: 'Flexiona los codos en 1–2 segundos sin mover los hombros, aprieta el bíceps y baja en 2–3 segundos hasta extender casi por completo.',
      error: 'Balancear el torso, adelantar los codos o rebotar en la parte baja para iniciar la repetición.',
      tempo: '1–2 s subida · 1 s pausa · 2–3 s bajada',
      videoQuery: 'técnica correcta curl bíceps'
    },
    triceps: {
      label: 'Extensión de codo',
      start: 'Codos apuntando al frente o pegados al torso, hombros estables y core activo.',
      path: 'Extiende los codos sin mover los hombros, aprieta el tríceps y regresa lento hasta el estiramiento controlado.',
      error: 'Abrir los codos, mover los hombros o usar impulso para terminar la extensión.',
      tempo: '1–2 s extensión · 1 s pausa · 2–3 s regreso',
      videoQuery: 'técnica correcta tríceps'
    },
    carry: {
      label: 'Acarreo',
      start: 'Carga a los costados, hombros sobre la cadera y abdomen activo. Mirada al frente.',
      path: 'Camina con pasos cortos y firmes, manteniendo el tronco vertical y la carga sin balanceo.',
      error: 'Inclinarte hacia un lado, encoger los hombros o contener la respiración durante todo el recorrido.',
      tempo: '30–45 s de caminata controlada',
      videoQuery: 'técnica correcta farmer carry'
    },
    shrug: {
      label: 'Elevación escapular',
      start: 'Torso alto, brazos extendidos y hombros abajo antes de iniciar.',
      path: 'Eleva los hombros hacia las orejas en 1–2 segundos, pausa y baja lento sin rotar la articulación.',
      error: 'Doblar los codos, usar impulso o hacer círculos con los hombros.',
      tempo: '1–2 s arriba · 1 s pausa · 2 s abajo',
      videoQuery: 'técnica correcta encogimientos de hombros'
    },
    'upright-row': {
      label: 'Tirón vertical corto',
      start: 'Agarre cómodo, hombros abajo y core activo. Si hay molestia en el hombro, reduce el rango.',
      path: 'Eleva los codos hacia arriba y afuera hasta la altura del pecho, sin forzar rotación interna.',
      error: 'Subir demasiado con las manos juntas, encoger el cuello o usar impulso de cadera.',
      tempo: '2 s subida · 1 s pausa · 2 s bajada',
      videoQuery: 'técnica correcta remo al mentón'
    },
    generic: {
      label: 'Patrón de movimiento',
      start: 'Coloca una base estable: pies firmes, core activo y articulaciones alineadas. Empieza con un rango que puedas controlar.',
      path: 'Mueve la carga de forma controlada, con 1–2 segundos en la fase de esfuerzo y una vuelta lenta. Mantén la misma trayectoria en cada repetición.',
      error: 'Aumentar la carga antes de dominar la técnica, usar impulso o sacrificar el rango por más repeticiones.',
      tempo: '2 s esfuerzo · 1 s pausa · 2–3 s regreso',
      videoQuery: 'técnica correcta ejercicio'
    }
  };

  function inferTechniquePattern(exercise) {
    const id = String(exercise && exercise.id || '').toLowerCase();
    const name = String(exercise && exercise.name || '').toLowerCase();
    const muscle = String(exercise && exercise.muscle || '');
    if (id.indexOf('leg-curl') >= 0 || id.indexOf('nordic-curl') >= 0) return 'leg-curl';
    if (id.indexOf('leg-extension') >= 0) return 'leg-extension';
    if (id.indexOf('calf-raise') >= 0 || id.indexOf('tibialis') >= 0) return 'calf';
    if (id.indexOf('hip-thrust') >= 0 || id.indexOf('glute-bridge') >= 0 || id.indexOf('kickback') >= 0) return 'hip-extension';
    if (id.indexOf('abduction') >= 0) return 'abduction';
    if (id.indexOf('deadlift') >= 0 || id.indexOf('good-morning') >= 0 || id.indexOf('rack-pull') >= 0) return 'hinge';
    if (id.indexOf('split-squat') >= 0 || id.indexOf('step-up') >= 0 || id.indexOf('lunge') >= 0) return 'lunge';
    if (id.indexOf('squat') >= 0 || id.indexOf('leg-press') >= 0 || id.indexOf('hack') >= 0 || id.indexOf('pendulum') >= 0) return 'squat';
    if (id.indexOf('pull-up') >= 0 || id.indexOf('chin-up') >= 0 || id.indexOf('pulldown') >= 0) return 'vertical-pull';
    if (id.indexOf('row') >= 0) return 'row';
    if (id.indexOf('pullover') >= 0) return 'pullover';
    if (id.indexOf('shrug') >= 0) return 'shrug';
    if (id.indexOf('upright-row') >= 0) return 'upright-row';
    if (id.indexOf('lateral-raise') >= 0 || id.indexOf('front-raise') >= 0) return 'lateral-raise';
    if (id.indexOf('face-pull') >= 0 || id.indexOf('reverse') >= 0 || muscle === 'hombroPosterior') return 'rear-delt';
    if (id.indexOf('fly') >= 0 || id.indexOf('crossover') >= 0 || id.indexOf('pec-deck') >= 0) return 'fly';
    if (id.indexOf('bench') >= 0 || id.indexOf('push-up') >= 0 || id.indexOf('chest-press') >= 0 || id.indexOf('dip') >= 0) return 'horizontal-press';
    if (id.indexOf('overhead-press') >= 0 || id.indexOf('shoulder-press') >= 0 || id.indexOf('arnold') >= 0) return 'vertical-press';
    if (id.indexOf('curl') >= 0) return 'curl';
    if (id.indexOf('triceps') >= 0 || id.indexOf('skull') >= 0 || id.indexOf('pushdown') >= 0) return 'triceps';
    if (id.indexOf('plank') >= 0 || id.indexOf('rollout') >= 0 || id.indexOf('dead-bug') >= 0 || id.indexOf('pallof') >= 0) return 'anti-extension';
    if (id.indexOf('crunch') >= 0 || id.indexOf('leg-raise') >= 0 || id.indexOf('knee-raise') >= 0 || id.indexOf('woodchop') >= 0) return 'core-flexion';
    if (id.indexOf('farmer') >= 0) return 'carry';
    if (name.indexOf('sentadilla') >= 0) return 'squat';
    if (name.indexOf('remo') >= 0) return 'row';
    return 'generic';
  }

  function getExerciseTechnique(exercise) {
    const pattern = inferTechniquePattern(exercise || {});
    const base = TECHNIQUE_PATTERNS[pattern] || TECHNIQUE_PATTERNS.generic;
    const override = exercise && exercise.technique ? exercise.technique : {};
    return {
      pattern: pattern,
      label: override.label || base.label,
      start: override.start || base.start,
      path: override.path || base.path,
      error: override.error || base.error,
      tempo: override.tempo || base.tempo,
      videoQuery: override.videoQuery || (String(exercise && exercise.name || 'Ejercicio') + ' · ' + base.videoQuery)
    };
  }

  const STRENGTH_STANDARDS = {
    bench: {
      id: 'bench',
      name: 'Press banca',
      short: 'Banca',
      male: { average: 0.70, intermediate: 1.05, advanced: 1.40 },
      female: { average: 0.42, intermediate: 0.65, advanced: 0.90 },
      note: '1RM relativo al peso corporal. Valores orientativos para personas con experiencia básica de fuerza.'
    },
    squat: {
      id: 'squat',
      name: 'Sentadilla trasera',
      short: 'Sentadilla',
      male: { average: 0.90, intermediate: 1.35, advanced: 1.80 },
      female: { average: 0.60, intermediate: 0.95, advanced: 1.30 },
      note: 'Se asume profundidad paralela o inferior con técnica controlada.'
    },
    deadlift: {
      id: 'deadlift',
      name: 'Peso muerto convencional',
      short: 'Peso muerto',
      male: { average: 1.10, intermediate: 1.65, advanced: 2.10 },
      female: { average: 0.70, intermediate: 1.15, advanced: 1.60 },
      note: 'Carga total de la barra; no incluye el peso corporal.'
    },
    ohp: {
      id: 'ohp',
      name: 'Press militar de pie',
      short: 'Press militar',
      male: { average: 0.45, intermediate: 0.65, advanced: 0.85 },
      female: { average: 0.27, intermediate: 0.42, advanced: 0.58 },
      note: 'De pie, sin impulso de piernas (estricto).'
    },
    row: {
      id: 'row',
      name: 'Remo con barra',
      short: 'Remo',
      male: { average: 0.55, intermediate: 0.80, advanced: 1.10 },
      female: { average: 0.35, intermediate: 0.55, advanced: 0.80 },
      note: 'Torso estable y recorrido completo; evita usar inercia.'
    }
  };

  const AGE_BANDS = [
    { id: 'teen', min: 13, max: 17, factor: 0.80, label: 'Adolescente (13–17)', advice: 'Prioriza técnica, control y progresión gradual. Evita testear 1RM reales y mantén 2–4 repeticiones en reserva.' },
    { id: 'young', min: 18, max: 29, factor: 1.00, label: 'Joven adulto (18–29)', advice: 'Buena ventana para construir fuerza y masa muscular con progresión sostenida y recuperación suficiente.' },
    { id: 'adult', min: 30, max: 39, factor: 0.94, label: 'Adulto (30–39)', advice: 'Sostén la técnica y prioriza constancia; puedes necesitar más atención a la recuperación que a los 20.' },
    { id: 'mid', min: 40, max: 49, factor: 0.87, label: 'Adulto (40–49)', advice: 'Mantén trabajo de fuerza y potencia; calienta más y ajusta el volumen según molestias articulares.' },
    { id: 'mature', min: 50, max: 59, factor: 0.78, label: 'Adulto (50–59)', advice: 'La fuerza se conserva con dosis regulares. Progresa en pequeños pasos y conserva 2 repeticiones en reserva.' },
    { id: 'senior', min: 60, max: 69, factor: 0.67, label: 'Adulto mayor (60–69)', advice: 'Incluye fuerza y potencia ligera para preservar masa, equilibrio y autonomía. Evita llegar al fallo.' },
    { id: 'older', min: 70, max: 120, factor: 0.56, label: 'Adulto mayor (70+)', advice: 'La seguridad y la técnica son la prioridad. Series de 5–12 reps con RIR 2–4 y supervisión si hay fragilidad.' }
  ];

  const SCIENTIFIC_REFERENCES = {
    volume: {
      authors: 'Schoenfeld, B. J., Ogborn, D. & Krieger, J. W.',
      year: 2017,
      title: 'Dose-response relationship between weekly resistance training volume and increases in muscle mass: A systematic review and meta-analysis',
      source: 'Journal of Sports Sciences, 35(11), 1073–1082',
      doi: '10.1080/02640414.2016.1210197',
      pmid: '27433992',
      finding: 'Más series semanales se asociaron con mayor hipertrofia, con rendimientos decrecientes y un techo individual.'
    },
    volume2022: {
      authors: 'Baz-Valle, E., Balsalobre-Fernández, C., Alix-Fages, C. & Santos-Concejero, J.',
      year: 2022,
      title: 'A Systematic Review of The Effects of Different Resistance Training Volumes on Muscle Hypertrophy',
      source: 'Journal of Human Kinetics, 81, 199–210',
      doi: '10.2478/hukin-2022-0017',
      pmid: '35291645',
      finding: 'El volumen alto no siempre es superior; la respuesta depende de la tolerancia, el déficit de recuperación y la proximidad al fallo.'
    },
    protein: {
      authors: 'Morton, R. W., Murphy, K. T., McKellar, S. R., et al.',
      year: 2018,
      title: 'A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults',
      source: 'British Journal of Sports Medicine, 52(6), 376–384',
      doi: '10.1136/bjsports-2017-097608',
      pmid: '28698222',
      finding: 'La suplementación proteica aumentó masa y fuerza; el beneficio se estabilizó alrededor de 1.6 g/kg/día, con incertidumbre hasta ~2.2 g/kg.'
    },
    proteinISSN: {
      authors: 'Jäger, R., Kerksick, C. M., Campbell, B. I., et al.',
      year: 2017,
      title: 'International Society of Sports Nutrition Position Stand: protein and exercise',
      source: 'Journal of the International Society of Sports Nutrition, 14, 20',
      doi: '10.1186/s12970-017-0177-8',
      pmid: '28642676',
      finding: 'Recomienda 1.4–2.0 g/kg/día para la mayoría de personas que entrenan fuerza, ajustando según objetivo y contexto.'
    },
    failure: {
      authors: 'Refalo, M. C., Helms, E. R., Trexler, E. T., Hamilton, D. L. & Fyfe, J. J.',
      year: 2023,
      title: 'Influence of Resistance Training Proximity-to-Failure on Skeletal Muscle Hypertrophy: A Systematic Review with Meta-analysis',
      source: 'Sports Medicine, 53(3), 649–665',
      doi: '10.1007/s40279-022-01784-y',
      pmid: '36334240',
      finding: 'Entrenar cerca del fallo puede aumentar hipertrofia en personas no avanzadas, pero el efecto es pequeño y con mayor fatiga.'
    },
    nutrientTiming: {
      authors: 'Aragon, A. A. & Schoenfeld, B. J.',
      year: 2013,
      title: 'Nutrient timing revisited: is there a post-exercise anabolic window?',
      source: 'Journal of the International Society of Sports Nutrition, 10, 5',
      doi: '10.1186/1550-2783-10-5',
      pmid: '23360586',
      finding: 'La ventana metabólica es más amplia de lo que se popularizó; la proteína total y distribuida importa más que los minutos exactos.'
    },
    rest: {
      authors: 'Grgic, J., Schoenfeld, B. J., Skrepnik, M., Davies, T. B. & Mikulic, P.',
      year: 2018,
      title: 'Effects of Rest Interval Duration in Resistance Training on Measures of Muscular Strength: A Systematic Review',
      source: 'Sports Medicine, 48(1), 137–151',
      doi: '10.1007/s40279-017-0788-x',
      pmid: '28933024',
      finding: 'Descansos más largos favorecen la fuerza y el volumen en series pesadas; los cortos no son obligatorios para hipertrofia.'
    },
    whtr: {
      authors: 'Ashwell, M., Gunn, P. & Gibson, S.',
      year: 2012,
      title: 'Waist-to-height ratio is a better screening tool than waist circumference and BMI for adult cardiometabolic risk factors: systematic review and meta-analysis',
      source: 'Obesity Reviews, 13(3), 275–286',
      doi: '10.1111/j.1467-789X.2011.00952.x',
      pmid: '22106927',
      finding: 'El índice cintura-altura mostró mejor capacidad de tamizaje de riesgo cardiometabólico que el IMC o la cintura aislada.'
    },
    creatine: {
      authors: 'Kreider, R. B., Kalman, D. S., Antonio, J., et al.',
      year: 2017,
      title: 'International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine',
      source: 'Journal of the International Society of Sports Nutrition, 14, 18',
      doi: '10.1186/s12970-017-0173-z',
      pmid: '28615996',
      finding: 'La creatina monohidrato es segura y eficaz para aumentar fuerza y masa magra cuando se combina con entrenamiento de resistencia.'
    },
    youth: {
      authors: 'Faigenbaum, A. D., Kraemer, W. J., Blimkie, C. J., et al.',
      year: 2009,
      title: 'Youth resistance training: updated position statement paper from the national strength and conditioning association',
      source: 'Journal of Strength and Conditioning Research, 23(5 Suppl), S60–S79',
      doi: '10.1519/JSC.0b013e31819df407',
      pmid: '19620931',
      finding: 'El entrenamiento de fuerza supervisado y técnicamente progresivo es seguro y beneficioso en jóvenes; no debe centrarse en 1RM.'
    },
    proteinTimingISSN: {
      authors: 'Kerksick, C. M., Arent, S., Schoenfeld, B. J., et al.',
      year: 2017,
      title: 'International society of sports nutrition position stand: nutrient timing',
      source: 'Journal of the International Society of Sports Nutrition, 14, 33',
      doi: '10.1186/s12970-017-0189-4',
      pmid: '28919842',
      finding: 'La distribución de proteína a lo largo del día y la adherencia energética son prioridades por encima del timing preciso.'
    },
    load: {
      authors: 'Schoenfeld, B. J., Grgic, J., Ogborn, D. & Krieger, J. W.',
      year: 2017,
      title: 'Strength and Hypertrophy Adaptations Between Low- vs. High-Load Resistance Training: A Systematic Review and Meta-analysis',
      source: 'Journal of Strength and Conditioning Research, 31(12), 3508–3523',
      doi: '10.1519/JSC.0000000000002200',
      pmid: '28834797',
      finding: 'Cargas bajas y altas pueden producir hipertrofia similar cuando el esfuerzo es cercano al fallo; las cargas altas favorecen más la fuerza máxima.'
    },
    energyDensity: {
      authors: 'Rolls, B. J.',
      year: 2009,
      title: 'The relationship between dietary energy density and energy intake',
      source: 'Physiology & Behavior, 97(5), 609–615',
      doi: '10.1016/j.physbeh.2009.03.011',
      pmid: '19303034',
      finding: 'Los alimentos con menor densidad energética y mayor volumen/fibra tienden a promover mayor saciedad por caloría.'
    },
    frequency: {
      authors: 'Schoenfeld, B. J., Grgic, J. & Krieger, J.',
      year: 2019,
      title: 'How many times per week should a muscle be trained to maximize muscle hypertrophy? A systematic review and meta-analysis of studies examining the effects of resistance training frequency',
      source: 'Journal of Sports Sciences, 37(11), 1286–1295',
      doi: '10.1080/02640414.2018.1555906',
      pmid: '30558493',
      finding: 'Con el volumen semanal equiparado, distribuir el trabajo en 2 sesiones por músculo suele ser igual o algo superior a 1 sesión.'
    },
    sleep: {
      authors: 'Dattilo, M., Antunes, H. K., Medeiros, A., et al.',
      year: 2011,
      title: 'Sleep and muscle recovery: endocrinological and molecular basis for a new and promising hypothesis',
      source: 'Medical Hypotheses, 77(2), 220–222',
      doi: '10.1016/j.mehy.2011.04.017',
      pmid: '21550729',
      finding: 'El sueño insuficiente altera el entorno hormonal y reduce las condiciones para reparar y adaptar el músculo.'
    },
    concurrent: {
      authors: 'Wilson, J. M., Marin, P. J., Rhea, M. R., et al.',
      year: 2012,
      title: 'Concurrent training: a meta-analysis examining interference of aerobic and resistance exercises',
      source: 'Journal of Strength and Conditioning Research, 26(8), 2293–2307',
      doi: '10.1519/JSC.0b013e31823a3e2d',
      pmid: '22002517',
      finding: 'La interferencia del cardio es dependiente de la modalidad, frecuencia y volumen; cantidades moderadas no impiden la hipertrofia cuando la energía y recuperación son suficientes.'
    },
    olderAdults: {
      authors: 'Fragala, M. S., Cadore, E. L., Dorgo, S., et al.',
      year: 2019,
      title: 'Resistance Training for Older Adults: Position Statement From the National Strength and Conditioning Association',
      source: 'Journal of Strength and Conditioning Research, 33(8), 2019–2052',
      doi: '10.1519/JSC.0000000000003230',
      finding: 'El entrenamiento de fuerza progresivo y la potencia ligera preservan masa, fuerza y función física en adultos mayores.'
    },
    caffeine: {
      authors: 'Guest, N. S., VanDusseldorp, T. A., Nelson, M. T., et al.',
      year: 2021,
      title: 'International society of sports nutrition position stand: caffeine and exercise performance',
      source: 'Journal of the International Society of Sports Nutrition, 18, 1',
      doi: '10.1186/s12970-020-00383-4',
      pmid: '33388079',
      finding: 'La cafeína (3–6 mg/kg) puede mejorar rendimiento y percepción del esfuerzo; la respuesta individual y el sueño deben considerarse.'
    }
  };

  const FOODS = [
    {
      id: 'encebollado',
      name: 'Encebollado',
      category: 'Plato fuerte',
      serving: '1 plato grande (~450 g), sin chifles ni pan extra',
      macros: { kcal: 430, protein: 36, carbs: 48, fat: 10, fiber: 5 },
      verdict: 'recomendado',
      meal: 'Almuerzo o post-entreno',
      why: 'Pescado magro con proteína completa, yuca como carbohidrato y caldo con electrolitos. Es una base saciante y útil para recuperar tras entrenar.',
      physiology: 'El pescado aporta aminoácidos esenciales y grasas omega-3; el sodio y potasio del caldo contribuyen a la rehidratación. La fibra de la cebolla y el tomate aumenta la saciedad.',
      adjust: 'Pide poco chifle y evita añadir pan. Si el caldo es muy salado, alterna con agua y limita salsas industriales.',
      evidence: 'Densidad calórica moderada + alto contenido proteico.'
    },
    {
      id: 'ceviche-pescado',
      name: 'Ceviche de pescado o camarón',
      category: 'Plato fuerte',
      serving: '1 plato (~300 g) + 1 porción pequeña de choclo o tostado',
      macros: { kcal: 310, protein: 32, carbs: 26, fat: 8, fiber: 4 },
      verdict: 'recomendado',
      meal: 'Almuerzo ligero',
      why: 'Proteína magra de alta digestibilidad con limón, cebolla y tomate. Bien elegido, es uno de los almuerzos más eficientes de la cultura costeña.',
      physiology: 'El camarón y el pescado blanco ofrecen proteína densa con poca grasa. El limón no “quema grasa”, pero ayuda al sabor y permite reducir salsas calóricas.',
      adjust: 'Vigila el exceso de tostado, chifles y salsas. Si tienes sensibilidad digestiva al limón, acompáñalo con arroz y verduras.',
      evidence: 'Alta saciedad proteica; cuidado con los acompañamientos.'
    },
    {
      id: 'seco-pollo',
      name: 'Seco de pollo sin piel',
      category: 'Plato fuerte',
      serving: '120 g de pollo + 150 g de arroz + ensalada',
      macros: { kcal: 545, protein: 40, carbs: 58, fat: 16, fiber: 3 },
      verdict: 'recomendado',
      meal: 'Almuerzo',
      why: 'El pollo sin piel es una fuente proteica muy eficiente. El arroz aporta glucógeno y la ensalada suma volumen, fibra y micronutrientes.',
      physiology: 'La proteína del pollo contiene leucina suficiente para estimular la síntesis proteica. La porción de arroz debe ajustarse a tu gasto y objetivo, no eliminarse por moda.',
      adjust: 'Mide el arroz si buscas definición. Pide la salsa aparte y evita doblar la porción de carbohidrato.',
      evidence: 'Proteína magra + carbohidrato medido para recuperación.'
    },
    {
      id: 'arroz-menestra-pollo',
      name: 'Arroz con menestra y pechuga asada',
      category: 'Plato fuerte',
      serving: '150 g de arroz + 150 g de menestra + 140 g de pechuga',
      macros: { kcal: 590, protein: 38, carbs: 76, fat: 14, fiber: 9 },
      verdict: 'recomendado',
      meal: 'Almuerzo',
      why: 'La combinación cereal + legumbre aporta un perfil de aminoácidos complementario, fibra y carbohidratos de digestión lenta. La pechuga eleva la proteína total.',
      physiology: 'La legumbre aporta lisina, mientras el arroz destaca en metionina; juntos mejoran el perfil aminoacídico. La fibra ralentiza la digestión y mejora la saciedad.',
      adjust: 'Pide media menestra extra si hay mucha grasa añadida. Usa pechuga o carne magra, no embutidos, para no disparar el aporte de sodio y grasa saturada.',
      evidence: 'Sinergia proteica legumbre-cereal + fibra fermentable.'
    },
    {
      id: 'batido-local',
      name: 'Batido de avena, guineo y yogur griego',
      category: 'Bebida / snack',
      serving: '350 ml, sin azúcar añadida',
      macros: { kcal: 390, protein: 26, carbs: 56, fat: 8, fiber: 7 },
      verdict: 'recomendado',
      meal: 'Desayuno o post-entreno',
      why: 'Combina carbohidrato de rápida y lenta disponibilidad con proteína y fibra. Es una opción práctica cuando no hay apetito o falta tiempo.',
      physiology: 'El guineo aporta potasio y carbohidratos; la avena, betaglucanos; el yogur griego, caseína y leucina. La licuadora facilita consumir calorías en superávit.',
      adjust: 'En definición, usa 200–250 ml, media avena y yogur descremado. Evita sumar leche condensada, azúcar o galletas.',
      evidence: 'Alta adherencia y recuperación; ojo con el tamaño de la porción.'
    },
    {
      id: 'pescado-verde',
      name: 'Pescado a la plancha con verde asado y ensalada',
      category: 'Plato fuerte',
      serving: '180 g de pescado + 1 verde asado + ensalada libre',
      macros: { kcal: 415, protein: 40, carbs: 34, fat: 12, fiber: 8 },
      verdict: 'recomendado',
      meal: 'Almuerzo o cena',
      why: 'Proteína magra, potasio y fibra en un plato con volumen alto y buena saciedad. El verde asado es una base más favorable que el plátano frito.',
      physiology: 'El pescado entrega aminoácidos y ácidos grasos esenciales. La ensalada añade agua y fibra, aumentando la saciedad por caloría sin desplazar la proteína.',
      adjust: 'Usa poco aceite para la plancha y evita bañarlo en salsa. Si necesitas más energía, añade una porción medida de arroz.',
      evidence: 'Alta densidad de nutrientes y baja densidad energética.'
    },
    {
      id: 'caldo-gallina',
      name: 'Caldo de gallina con verduras',
      category: 'Plato fuerte',
      serving: '1 plato, sin piel, 1 papa pequeña y muchas verduras',
      macros: { kcal: 350, protein: 31, carbs: 31, fat: 11, fiber: 4 },
      verdict: 'recomendado',
      meal: 'Cena o recuperación',
      why: 'Es una preparación hidratante con proteína y electrolitos. Quitar la piel y controlar la papa lo vuelve un plato útil también en definición.',
      physiology: 'El caldo contribuye a la ingesta de líquidos y electrolitos. La proteína y el almidón de la papa ayudan a reponer energía; la fibra de las verduras suma saciedad.',
      adjust: 'Evita doblar papas y pan. Si hipertensión, controla el salado; el sabor puede construirse con cebolla, ajo y hierbas.',
      evidence: 'Hidratación + proteína, con porción de almidón controlada.'
    },
    {
      id: 'frutas-locales',
      name: 'Bowl de frutas locales',
      category: 'Snack',
      serving: '250 g de papaya, piña, mora y 1 cda de semillas',
      macros: { kcal: 210, protein: 5, carbs: 40, fat: 5, fiber: 9 },
      verdict: 'recomendado',
      meal: 'Snack o desayuno',
      why: 'Aporta agua, fibra, vitamina C y potasio con una densidad calórica baja. Añadir semillas mejora el perfil de grasas y la saciedad.',
      physiology: 'El contenido de agua y fibra reduce la ingesta energética espontánea. La vitamina C participa en la síntesis de colágeno y la mora aporta polifenoles.',
      adjust: 'Limita el azúcar o la leche condensada. Si buscas superávit, acompáñalo con yogur griego o proteína en polvo.',
      evidence: 'Baja densidad energética y micronutrientes.'
    },
    {
      id: 'locro',
      name: 'Locro de papa con queso y aguacate',
      category: 'Plato fuerte',
      serving: '1 plato mediano, queso moderado, 1/4 de aguacate',
      macros: { kcal: 455, protein: 16, carbs: 45, fat: 25, fiber: 6 },
      verdict: 'ajustes',
      meal: 'Almuerzo ocasional',
      why: 'Tiene ingredientes nobles, pero la combinación de papa, queso y aguacate eleva la grasa y la densidad calórica. Se vuelve muy fácil comer de más.',
      physiology: 'El almidón de la papa y la grasa del aguacate/queso retrasan el vaciamiento gástrico. La proteína (16 g) es insuficiente para una comida post-entreno.',
      adjust: 'Añade pechuga, huevo o atún para subir la proteína; usa menos queso y sirve una porción de papa medida. Evita empanadas fritas al lado.',
      evidence: 'Densidad calórica alta con proteína moderada.'
    },
    {
      id: 'humita',
      name: 'Humita con queso',
      category: 'Acompañamiento',
      serving: '1 humita mediana, sin mantequilla extra',
      macros: { kcal: 270, protein: 8, carbs: 38, fat: 9, fiber: 5 },
      verdict: 'ajustes',
      meal: 'Desayuno o snack',
      why: 'El maíz aporta almidón y fibra; el queso agrega grasa y proteína. No es un alimento “prohibido”, pero necesita una porción explícita.',
      physiology: 'El maíz nixtamalizado aporta fibra y algo de calcio. La mantequilla y el queso son los principales vectores de calorías añadidas.',
      adjust: 'Acompaña con huevo o yogur griego para completar proteína. Evita freírla o añadir mantequilla encima.',
      evidence: 'Alimento nutritivo pero calóricamente fácil de sobrepasar.'
    },
    {
      id: 'empanada-viento',
      name: 'Empanada de viento',
      category: 'Snack',
      serving: '1 unidad mediana',
      macros: { kcal: 300, protein: 6, carbs: 28, fat: 18, fiber: 1 },
      verdict: 'ajustes',
      meal: 'Ocasional',
      why: 'La fritura concentra grasa y calorías en una porción pequeña. Aporta poca proteína y poca fibra, por lo que no satisface como una comida completa.',
      physiology: 'La baja saciedad por caloría favorece el consumo excesivo. Si el aceite de fritura se reutiliza, también aumentan productos de oxidación y compuestos no deseados.',
      adjust: 'Disfrútala de forma puntual, con una fuente de proteína y agua. No la conviertas en el almuerzo habitual.',
      evidence: 'Alta densidad energética, baja saciedad y proteína limitada.'
    },
    {
      id: 'bolon',
      name: 'Bolón de verde con chicharrón',
      category: 'Desayuno',
      serving: '1 bolón grande frito',
      macros: { kcal: 680, protein: 19, carbs: 62, fat: 40, fiber: 5 },
      verdict: 'evitar',
      meal: 'Ocasional / moderar',
      why: 'La fritura del verde y el chicharrón elevan mucho la grasa saturada y la densidad calórica. La proteína total no compensa el tamaño de la porción.',
      physiology: 'La grasa aporta 9 kcal/g y el plátano frito suma almidón y aceite absorbido. El resultado tiene baja saciedad por caloría y puede facilitar un superávit involuntario.',
      adjust: 'Si lo eliges, comparte la porción, elige verde asado y añade huevo. La versión frita con chicharrón no debería ser la base diaria.',
      evidence: 'Muy alta densidad energética y grasa saturada.'
    },
    {
      id: 'tigrillo',
      name: 'Tigrillo cargado con mantequilla y fritura',
      category: 'Desayuno',
      serving: '1 porción grande con queso y huevo',
      macros: { kcal: 590, protein: 21, carbs: 52, fat: 32, fiber: 4 },
      verdict: 'evitar',
      meal: 'Ocasional / moderar',
      why: 'La base de verde puede ser nutritiva, pero la fritura, la mantequilla y el queso acumulan grasa muy rápido. Es fácil superar las calorías necesarias sin notarlo.',
      physiology: 'Los carbohidratos del plátano más la grasa añadida crean una carga calórica alta y una digestión lenta. La respuesta de saciedad depende mucho de la cantidad de grasa y del acompañamiento.',
      adjust: 'Pide la versión con menos mantequilla y añade huevo para proteína. Compártelo o guárdalo para un día de alta demanda, no como rutina diaria.',
      evidence: 'Densidad calórica elevada y moderada calidad proteica.'
    },
    {
      id: 'salchipapas',
      name: 'Salchipapas / papi-pollo',
      category: 'Comida rápida',
      serving: '1 porción individual (~400 g)',
      macros: { kcal: 850, protein: 22, carbs: 78, fat: 50, fiber: 4 },
      verdict: 'evitar',
      meal: 'Muy ocasional',
      why: 'Combina fritura, embutidos y salsas: alta densidad calórica, poca fibra y una relación proteína/calorías desfavorable. No es una comida de recuperación.',
      physiology: 'La grasa saturada y el sodio elevan la carga cardiometabólica; la baja fibra reduce la saciedad. Puede aparecer hambre temprana después de un pico de glucosa e insulina.',
      adjust: 'Si la eliges, comparte y pide una proteína magra y ensalada al lado. No la uses como recompensa post-entreno.',
      evidence: 'Ultraprocesados, fritura y baja saciedad por caloría.'
    },
    {
      id: 'coladas',
      name: 'Coladas azucaradas industriales',
      category: 'Bebida',
      serving: '500 ml',
      macros: { kcal: 290, protein: 2, carbs: 66, fat: 1, fiber: 1 },
      verdict: 'evitar',
      meal: 'Ocasional',
      why: 'Las calorías líquidas se consumen rápido y sacian poco. Si son industriales, además pueden sumar azúcares libres y aditivos sin micronutrientes relevantes.',
      physiology: 'El azúcar libre se absorbe rápido; la respuesta de insulina puede facilitar hambre posterior. La saciedad es mucho menor que si se consumiera la misma energía en comida sólida.',
      adjust: 'Cambia por agua, infusión sin azúcar, fruta entera o un batido con yogur y avena. Si tomas colada, reduce la porción y evita añadir azúcar.',
      evidence: 'Calorías líquidas y baja saciedad; prioridad a bebidas sin azúcar.'
    },
    {
      id: 'chifles',
      name: 'Chifles fritos industriales',
      category: 'Snack',
      serving: '1 bolsa pequeña (50 g)',
      macros: { kcal: 270, protein: 2, carbs: 28, fat: 17, fiber: 2 },
      verdict: 'moderar',
      meal: 'Ocasional',
      why: 'Es un snack de grasa y almidón con muy poca proteína. La bolsa se termina sin señales claras de saciedad y facilita el exceso calórico.',
      physiology: 'La combinación grasa + sal + textura crujiente es muy apetecible; el aceite concentra energía y la baja proteína no activa señales de saciedad duraderas.',
      adjust: 'Sirve una porción en un plato, acompáñala con fruta o yogur y no comas directamente de la funda. Prefiere verde asado o palomitas sin aceite.',
      evidence: 'Snack ultraprocesado con ultra-palatable energy density.'
    },
    {
      id: 'hornado',
      name: 'Hornado con mote y llapingacho',
      category: 'Plato fuerte',
      serving: '180 g de carne magra + mote + 1 llapingacho',
      macros: { kcal: 780, protein: 42, carbs: 62, fat: 41, fiber: 7 },
      verdict: 'moderar',
      meal: 'Almuerzo ocasional',
      why: 'La proteína del cerdo puede ser valiosa, pero la piel, la grasa y los acompañamientos fritos o con queso elevan mucho las calorías. Necesita una porción explícita.',
      physiology: 'La grasa saturada y el aporte energético alto pueden dificultar un déficit. La proteína y el almidón ayudan a la saciedad si eliges cortes magros y controlas la guarnición.',
      adjust: 'Pide carne sin piel, una sola guarnición almidonada y doble ensalada. Comparte el llapingacho o elige mote en lugar de papas fritas.',
      evidence: 'Plato tradicional de alta densidad calórica; la porción lo cambia todo.'
    }
  ];

  const NUTRITION_FOODS = [
    { id: 'chicken', name: 'Pechuga de pollo cocida', category: 'Proteína', per100: { kcal: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 } },
    { id: 'beef', name: 'Carne de res magra cocida', category: 'Proteína', per100: { kcal: 190, protein: 27, carbs: 0, fat: 8, fiber: 0 } },
    { id: 'pork', name: 'Lomo de cerdo magro cocido', category: 'Proteína', per100: { kcal: 180, protein: 27, carbs: 0, fat: 7, fiber: 0 } },
    { id: 'white-fish', name: 'Pescado blanco a la plancha', category: 'Proteína', per100: { kcal: 96, protein: 20, carbs: 0, fat: 1.5, fiber: 0 } },
    { id: 'tuna', name: 'Atún en agua', category: 'Proteína', per100: { kcal: 116, protein: 26, carbs: 0, fat: 1, fiber: 0 } },
    { id: 'shrimp', name: 'Camarón cocido', category: 'Proteína', per100: { kcal: 99, protein: 24, carbs: 0.2, fat: 0.3, fiber: 0 } },
    { id: 'egg', name: 'Huevo entero', category: 'Proteína', per100: { kcal: 143, protein: 13, carbs: 0.7, fat: 9.5, fiber: 0 } },
    { id: 'greek-yogurt', name: 'Yogur griego natural sin azúcar', category: 'Lácteo', per100: { kcal: 97, protein: 9, carbs: 3.6, fat: 4.5, fiber: 0 } },
    { id: 'natural-yogurt', name: 'Yogur natural sin azúcar', category: 'Lácteo', per100: { kcal: 61, protein: 3.5, carbs: 4.7, fat: 3.3, fiber: 0 } },
    { id: 'milk', name: 'Leche semidescremada', category: 'Lácteo', per100: { kcal: 42, protein: 3.4, carbs: 5, fat: 1, fiber: 0 } },
    { id: 'fresh-cheese', name: 'Queso fresco', category: 'Lácteo', per100: { kcal: 264, protein: 18, carbs: 4, fat: 20, fiber: 0 } },
    { id: 'whey', name: 'Proteína de suero (opcional)', category: 'Suplemento', per100: { kcal: 400, protein: 80, carbs: 8, fat: 5, fiber: 0 } },
    { id: 'oats', name: 'Avena en hojuelas', category: 'Cereal', per100: { kcal: 389, protein: 17, carbs: 66, fat: 7, fiber: 10 } },
    { id: 'rice', name: 'Arroz blanco cocido', category: 'Cereal', per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: 0.4 } },
    { id: 'brown-rice', name: 'Arroz integral cocido', category: 'Cereal', per100: { kcal: 123, protein: 2.7, carbs: 26, fat: 1, fiber: 1.8 } },
    { id: 'quinoa', name: 'Quinoa cocida', category: 'Cereal', per100: { kcal: 120, protein: 4.4, carbs: 21, fat: 1.9, fiber: 2.8 } },
    { id: 'yuca', name: 'Yuca cocida', category: 'Tubérculo', per100: { kcal: 160, protein: 1.4, carbs: 38, fat: 0.3, fiber: 1.8 } },
    { id: 'plantain', name: 'Verde asado', category: 'Tubérculo', per100: { kcal: 122, protein: 1.3, carbs: 32, fat: 0.4, fiber: 2.3 } },
    { id: 'potato', name: 'Papa cocida', category: 'Tubérculo', per100: { kcal: 87, protein: 2, carbs: 20, fat: 0.1, fiber: 1.8 } },
    { id: 'sweet-potato', name: 'Camote cocido', category: 'Tubérculo', per100: { kcal: 90, protein: 2, carbs: 21, fat: 0.1, fiber: 3.3 } },
    { id: 'corn', name: 'Choclo cocido', category: 'Cereal', per100: { kcal: 96, protein: 3.4, carbs: 21, fat: 1.5, fiber: 2.4 } },
    { id: 'mote', name: 'Mote cocido', category: 'Cereal', per100: { kcal: 130, protein: 4, carbs: 27, fat: 1, fiber: 4 } },
    { id: 'lentils', name: 'Menestra de lenteja', category: 'Legumbre', per100: { kcal: 116, protein: 9, carbs: 20, fat: 0.4, fiber: 7.9 } },
    { id: 'beans', name: 'Fréjol cocido', category: 'Legumbre', per100: { kcal: 127, protein: 8.7, carbs: 22.8, fat: 0.5, fiber: 6.4 } },
    { id: 'whole-bread', name: 'Pan integral', category: 'Cereal', per100: { kcal: 247, protein: 13, carbs: 41, fat: 3.4, fiber: 7 } },
    { id: 'avocado', name: 'Aguacate', category: 'Grasa', per100: { kcal: 160, protein: 2, carbs: 8.5, fat: 14.7, fiber: 6.7 } },
    { id: 'olive-oil', name: 'Aceite de oliva', category: 'Grasa', per100: { kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 } },
    { id: 'peanuts', name: 'Maní tostado sin sal', category: 'Grasa', per100: { kcal: 567, protein: 26, carbs: 16, fat: 49, fiber: 8.5 } },
    { id: 'chia', name: 'Semillas de chía', category: 'Grasa', per100: { kcal: 486, protein: 17, carbs: 42, fat: 31, fiber: 34 } },
    { id: 'banana', name: 'Guineo', category: 'Fruta', per100: { kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6 } },
    { id: 'papaya', name: 'Papaya', category: 'Fruta', per100: { kcal: 43, protein: 0.5, carbs: 10.8, fat: 0.3, fiber: 1.7 } },
    { id: 'pineapple', name: 'Piña', category: 'Fruta', per100: { kcal: 50, protein: 0.5, carbs: 13, fat: 0.1, fiber: 1.4 } },
    { id: 'blackberry', name: 'Mora', category: 'Fruta', per100: { kcal: 43, protein: 1.4, carbs: 9.6, fat: 0.5, fiber: 5.3 } },
    { id: 'orange', name: 'Naranja', category: 'Fruta', per100: { kcal: 47, protein: 0.9, carbs: 11.8, fat: 0.1, fiber: 2.4 } },
    { id: 'tomato', name: 'Tomate', category: 'Verdura', per100: { kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2 } },
    { id: 'onion', name: 'Cebolla', category: 'Verdura', per100: { kcal: 40, protein: 1.1, carbs: 9.3, fat: 0.1, fiber: 1.7 } },
    { id: 'lettuce', name: 'Lechuga', category: 'Verdura', per100: { kcal: 15, protein: 1.4, carbs: 2.9, fat: 0.2, fiber: 1.3 } },
    { id: 'spinach', name: 'Espinaca', category: 'Verdura', per100: { kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4, fiber: 2.2 } },
    { id: 'broccoli', name: 'Brócoli', category: 'Verdura', per100: { kcal: 35, protein: 2.4, carbs: 7.2, fat: 0.4, fiber: 3.3 } },
    { id: 'carrot', name: 'Zanahoria', category: 'Verdura', per100: { kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2, fiber: 2.8 } },
    { id: 'tostado', name: 'Tostado de maíz', category: 'Cereal', per100: { kcal: 450, protein: 10, carbs: 60, fat: 20, fiber: 5 } },
    { id: 'chifles', name: 'Chifles fritos', category: 'Snack', per100: { kcal: 520, protein: 2, carbs: 55, fat: 33, fiber: 2 } },
    { id: 'honey', name: 'Miel de abeja', category: 'Azúcar', per100: { kcal: 304, protein: 0.3, carbs: 82, fat: 0, fiber: 0 } },
    { id: 'coffee', name: 'Café negro sin azúcar', category: 'Bebida', per100: { kcal: 2, protein: 0.1, carbs: 0, fat: 0, fiber: 0 } },
    { id: 'encebollado', name: 'Encebollado (plato preparado)', category: 'Plato local', per100: { kcal: 96, protein: 8, carbs: 10.7, fat: 2.2, fiber: 2.5 } },
    { id: 'seco-pollo', name: 'Seco de pollo sin piel (plato preparado)', category: 'Plato local', per100: { kcal: 120, protein: 9, carbs: 13, fat: 3.5, fiber: 1 } },
    { id: 'arroz-menestra', name: 'Arroz con menestra (plato preparado)', category: 'Plato local', per100: { kcal: 135, protein: 8, carbs: 22, fat: 2, fiber: 4 } },
    { id: 'batido-avena', name: 'Batido de avena, guineo y yogur', category: 'Plato local', per100: { kcal: 110, protein: 7, carbs: 16, fat: 2, fiber: 2 } },
    { id: 'hornado-magro', name: 'Hornado magro sin piel (plato preparado)', category: 'Plato local', per100: { kcal: 180, protein: 20, carbs: 2, fat: 10, fiber: 0 } },
    { id: 'ceviche', name: 'Ceviche de pescado (plato preparado)', category: 'Plato local', per100: { kcal: 90, protein: 9, carbs: 8, fat: 2, fiber: 1.5 } },
    { id: 'locro', name: 'Locro de papa con queso (plato preparado)', category: 'Plato local', per100: { kcal: 100, protein: 4, carbs: 12, fat: 4, fiber: 1 } },
    { id: 'tortilla-huevo', name: 'Tortilla de huevo', category: 'Plato local', per100: { kcal: 154, protein: 11, carbs: 2, fat: 11, fiber: 0 } },
    { id: 'bolon-horno', name: 'Bolón de verde al horno', category: 'Plato local', per100: { kcal: 160, protein: 6, carbs: 24, fat: 5, fiber: 3 } },
    { id: 'humita', name: 'Humita con queso', category: 'Plato local', per100: { kcal: 150, protein: 5, carbs: 24, fat: 5, fiber: 3 } }
  ];

  const NUTRITION_FOOD_BY_ID = Object.fromEntries(NUTRITION_FOODS.map(function (food) { return [food.id, food]; }));

  const NUTRITION_MEAL_BLUEPRINTS = [
    {
      id: 'desayuno',
      title: 'Desayuno',
      time: '07:00',
      icon: 'Sunrise',
      share: { kcal: 0.22, protein: 0.25, carbs: 0.22, fat: 0.24 },
      options: [
        { name: 'Avena cremosa con yogur griego, guineo y chía', note: 'Avena + lácteo + fruta. Cocina la avena con agua o leche y añade el yogur al final.', components: [{ foodId: 'oats', grams: 60, role: 'carb' }, { foodId: 'greek-yogurt', grams: 200, role: 'protein' }, { foodId: 'banana', grams: 100, role: 'carb' }, { foodId: 'chia', grams: 10, role: 'fat' }] },
        { name: 'Huevos revueltos con pan integral, tomate y papaya', note: 'Cocina los huevos con poco aceite. El pan integral aporta energía y la papaya, fibra y potasio.', components: [{ foodId: 'egg', grams: 150, role: 'protein' }, { foodId: 'whole-bread', grams: 80, role: 'carb' }, { foodId: 'papaya', grams: 150, role: 'carb' }, { foodId: 'tomato', grams: 80, role: 'veg' }, { foodId: 'avocado', grams: 30, role: 'fat' }] },
        { name: 'Tigrillo ligero de verde con huevo y queso fresco', note: 'Usa verde asado o poco aceite. Añade tomate y limita el queso para controlar la grasa.', components: [{ foodId: 'plantain', grams: 180, role: 'carb' }, { foodId: 'egg', grams: 150, role: 'protein' }, { foodId: 'fresh-cheese', grams: 40, role: 'fat' }, { foodId: 'tomato', grams: 80, role: 'veg' }] }
      ]
    },
    {
      id: 'media-manana',
      title: 'Media mañana',
      time: '10:30',
      icon: 'Apple',
      share: { kcal: 0.11, protein: 0.12, carbs: 0.10, fat: 0.12 },
      options: [
        { name: 'Yogur griego con mora, avena y chía', note: 'Mezcla al momento para conservar la textura. Sin azúcar añadida.', components: [{ foodId: 'greek-yogurt', grams: 200, role: 'protein' }, { foodId: 'blackberry', grams: 100, role: 'carb' }, { foodId: 'oats', grams: 25, role: 'carb' }, { foodId: 'chia', grams: 5, role: 'fat' }] },
        { name: 'Papaya, guineo, maní y yogur griego', note: 'Fruta local con una fuente de grasa y proteína para que el snack dure más.', components: [{ foodId: 'papaya', grams: 150, role: 'carb' }, { foodId: 'banana', grams: 100, role: 'carb' }, { foodId: 'peanuts', grams: 25, role: 'fat' }, { foodId: 'greek-yogurt', grams: 150, role: 'protein' }] },
        { name: 'Tortilla de huevo con tomate, queso fresco y pan integral', note: 'Una opción salada y práctica. Cocina con una mínima cantidad de aceite.', components: [{ foodId: 'egg', grams: 100, role: 'protein' }, { foodId: 'fresh-cheese', grams: 30, role: 'fat' }, { foodId: 'whole-bread', grams: 40, role: 'carb' }, { foodId: 'tomato', grams: 100, role: 'veg' }] }
      ]
    },
    {
      id: 'almuerzo',
      title: 'Almuerzo',
      time: '13:30',
      icon: 'Utensils',
      share: { kcal: 0.30, protein: 0.28, carbs: 0.34, fat: 0.28 },
      options: [
        { name: 'Seco de pollo sin piel con arroz y ensalada', note: 'Pide la salsa aparte, retira la piel y sirve una porción medida de arroz. Ensalada libre.', components: [{ foodId: 'seco-pollo', grams: 350, role: 'mixed' }, { foodId: 'rice', grams: 180, role: 'carb' }, { foodId: 'lettuce', grams: 80, role: 'veg' }, { foodId: 'tomato', grams: 80, role: 'veg' }, { foodId: 'olive-oil', grams: 5, role: 'fat' }] },
        { name: 'Pescado a la plancha con yuca y ensalada', note: 'Yuca medida y pescado con limón y hierbas. Evita freír el pescado o bañarlo en salsa.', components: [{ foodId: 'white-fish', grams: 200, role: 'protein' }, { foodId: 'yuca', grams: 180, role: 'carb' }, { foodId: 'spinach', grams: 80, role: 'veg' }, { foodId: 'tomato', grams: 80, role: 'veg' }, { foodId: 'olive-oil', grams: 7, role: 'fat' }] },
        { name: 'Arroz con menestra y carne de res magra', note: 'Menestra sin embutidos y carne sin grasa visible. Añade ensalada para completar volumen.', components: [{ foodId: 'arroz-menestra', grams: 300, role: 'mixed' }, { foodId: 'beef', grams: 120, role: 'protein' }, { foodId: 'lettuce', grams: 80, role: 'veg' }, { foodId: 'avocado', grams: 30, role: 'fat' }] }
      ]
    },
    {
      id: 'pre-entreno',
      title: 'Pre-entreno',
      time: '16:30',
      icon: 'Zap',
      share: { kcal: 0.10, protein: 0.08, carbs: 0.13, fat: 0.07 },
      options: [
        { name: 'Guineo con avena, yogur griego y una cucharadita de miel', note: 'Toma esta comida 60–90 minutos antes de entrenar. Si te cae pesada, reduce la avena.', components: [{ foodId: 'banana', grams: 120, role: 'carb' }, { foodId: 'oats', grams: 30, role: 'carb' }, { foodId: 'greek-yogurt', grams: 100, role: 'protein' }, { foodId: 'honey', grams: 10, role: 'carb' }] },
        { name: 'Pan integral con miel y queso fresco + café', note: 'Rápido y fácil de digerir. Evita el café si te produce molestias o duermes mal.', components: [{ foodId: 'whole-bread', grams: 60, role: 'carb' }, { foodId: 'honey', grams: 15, role: 'carb' }, { foodId: 'fresh-cheese', grams: 30, role: 'fat' }, { foodId: 'coffee', grams: 200, role: 'free' }, { foodId: 'banana', grams: 100, role: 'carb' }] },
        { name: 'Papaya con tostado y queso fresco', note: 'Snack pre-entreno con carbohidrato y algo de grasa. No lo uses si te resulta muy pesado.', components: [{ foodId: 'papaya', grams: 150, role: 'carb' }, { foodId: 'tostado', grams: 25, role: 'carb' }, { foodId: 'fresh-cheese', grams: 40, role: 'fat' }] }
      ]
    },
    {
      id: 'post-entreno',
      title: 'Post-entreno',
      time: '19:30',
      icon: 'Dumbbell',
      share: { kcal: 0.17, protein: 0.17, carbs: 0.13, fat: 0.17 },
      options: [
        { name: 'Batido de avena, guineo y yogur griego', note: 'Añade leche si necesitas más energía. La proteína total del día importa más que los minutos exactos.', components: [{ foodId: 'batido-avena', grams: 400, role: 'mixed' }, { foodId: 'oats', grams: 20, role: 'carb' }, { foodId: 'milk', grams: 150, role: 'protein' }] },
        { name: 'Encebollado mediano sin chifles ni pan extra', note: 'Pide poco chifle y añade limón. Es una opción local con proteína y electrolitos; controla el sodio.', components: [{ foodId: 'encebollado', grams: 450, role: 'mixed' }, { foodId: 'avocado', grams: 20, role: 'fat' }] },
        { name: 'Pollo, arroz y brócoli con un toque de aceite de oliva', note: 'Comida sólida y completa. Si entrenas tarde, deja 2–3 horas antes de dormir.', components: [{ foodId: 'chicken', grams: 150, role: 'protein' }, { foodId: 'rice', grams: 180, role: 'carb' }, { foodId: 'broccoli', grams: 100, role: 'veg' }, { foodId: 'olive-oil', grams: 5, role: 'fat' }] }
      ]
    },
    {
      id: 'snack',
      title: 'Snack nocturno',
      time: '22:00',
      icon: 'Moon',
      share: { kcal: 0.10, protein: 0.10, carbs: 0.08, fat: 0.12 },
      options: [
        { name: 'Yogur griego con piña y chía', note: 'Ligero y con proteína de digestión lenta. Ideal si la cena quedó corta.', components: [{ foodId: 'greek-yogurt', grams: 180, role: 'protein' }, { foodId: 'pineapple', grams: 120, role: 'carb' }, { foodId: 'chia', grams: 5, role: 'fat' }] },
        { name: 'Naranja, maní y yogur natural', note: 'Combina fibra, grasa y proteína. Ajusta el maní si necesitas menos calorías.', components: [{ foodId: 'peanuts', grams: 25, role: 'fat' }, { foodId: 'orange', grams: 150, role: 'carb' }, { foodId: 'natural-yogurt', grams: 150, role: 'protein' }] },
        { name: 'Queso fresco, tomate y tostado con aguacate', note: 'Una opción salada. Mantén las porciones pesadas para no dormir con digestión lenta.', components: [{ foodId: 'fresh-cheese', grams: 50, role: 'fat' }, { foodId: 'tomato', grams: 120, role: 'veg' }, { foodId: 'tostado', grams: 25, role: 'carb' }, { foodId: 'avocado', grams: 20, role: 'fat' }] }
      ]
    }
  ];

  const FOOD_VERDICTS = {
    recomendado: { label: 'Recomendado', descriptor: 'Base habitual', icon: 'check', rank: 0 },
    ajustes: { label: 'Consumir con ajustes', descriptor: 'Moderar porción', icon: 'minus', rank: 1 },
    moderar: { label: 'Consumir con ajustes', descriptor: 'Ocasional', icon: 'minus', rank: 1 },
    evitar: { label: 'Evitar en exceso', descriptor: 'No habitual', icon: 'x', rank: 2 }
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round(value, decimals) {
    const factor = Math.pow(10, decimals || 0);
    return Math.round((Number(value) || 0) * factor) / factor;
  }

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function toISODate(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function dateAtDaysAgo(days, hour, minute) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(hour == null ? 18 : hour, minute == null ? 0 : minute, 0, 0);
    return date;
  }

  function addDays(dateInput, days) {
    const date = new Date(dateInput);
    date.setDate(date.getDate() + days);
    return date;
  }

  function formatShortDate(dateInput) {
    if (!dateInput) return '—';
    let date;
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
      const parts = dateInput.slice(0, 10).split('-').map(Number);
      date = new Date(parts[0], parts[1] - 1, parts[2]);
    } else {
      date = new Date(dateInput);
    }
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: 'short' }).format(date);
  }

  function getAgeBand(age) {
    const safeAge = clamp(Number(age) || 25, 13, 100);
    return AGE_BANDS.find(function (band) { return safeAge >= band.min && safeAge <= band.max; }) || AGE_BANDS[AGE_BANDS.length - 1];
  }

  function estimate1RM(weight, reps) {
    const load = Number(weight) || 0;
    const repetitions = Number(reps) || 0;
    if (load <= 0 || repetitions <= 0) return 0;
    return round(load * (1 + repetitions / 30), 1);
  }

  function getSexKey(sex) {
    return String(sex || '').toLowerCase().indexOf('fem') >= 0 ? 'female' : 'male';
  }

  function evaluateStrength(input) {
    const data = input || {};
    const standard = STRENGTH_STANDARDS[data.standardKey];
    const bodyweight = Number(data.bodyweight) || 0;
    const weight = Number(data.weight) || 0;
    const reps = Number(data.reps) || 0;
    if (!standard || bodyweight <= 0 || weight <= 0 || reps <= 0) return null;

    const ageBand = getAgeBand(data.age);
    const sexKey = getSexKey(data.sex);
    const base = standard[sexKey];
    const oneRM = estimate1RM(weight, reps);
    const ratio = oneRM / bodyweight;
    const thresholds = {
      average: round(base.average * ageBand.factor, 2),
      intermediate: round(base.intermediate * ageBand.factor, 2),
      advanced: round(base.advanced * ageBand.factor, 2)
    };

    let category;
    let index;
    if (ratio < thresholds.average) {
      category = 'Por debajo del promedio';
      index = 0;
    } else if (ratio < thresholds.intermediate) {
      category = 'Rango saludable / promedio';
      index = 1;
    } else if (ratio < thresholds.advanced) {
      category = 'Intermedio sólido';
      index = 2;
    } else {
      category = 'Avanzado';
      index = 3;
    }

    const nextThreshold = index < 3 ? [thresholds.average, thresholds.intermediate, thresholds.advanced][index] : null;
    const nextCategory = index < 3 ? ['Saludable / promedio', 'Intermedio sólido', 'Avanzado'][index] : null;
    const next1RM = nextThreshold ? nextThreshold * bodyweight : null;
    const nextEightRepLoad = nextThreshold ? estimateEightRepLoad(next1RM, 8) : null;
    const ratioToNext = nextThreshold ? clamp((ratio / nextThreshold) * 100, 0, 100) : 100;
    const ageAdvice = ageBand.advice;
    const level = String(data.level || 'intermedio');
    let recommendation;

    if (index === 0) {
      recommendation = 'Construye la base: técnica consistente, 2–3 sesiones semanales por patrón y progresión de 2.5–5% cuando completes el rango alto con RIR 2–3.';
    } else if (index === 1) {
      recommendation = 'Estás en una zona saludable. Añade 1 serie semanal al patrón y progresa la carga en pequeños pasos; no necesitas testear 1RM.';
    } else if (index === 2) {
      recommendation = 'Buen nivel de fuerza. Para avanzar, organiza bloques de 4–6 semanas y prioriza calidad de series, sueño y recuperación.';
    } else {
      recommendation = 'Nivel avanzado relativo a tu edad. Mantén la carga técnica, rota variantes y evita convertir cada sesión en un test máximo.';
    }

    if (ageBand.id === 'teen') {
      recommendation += ' En tu grupo de edad, la técnica y la supervisión pesan más que cualquier cifra de 1RM.';
    } else if (ageBand.id === 'senior' || ageBand.id === 'older') {
      recommendation += ' Tu edad ajusta el estándar: evita fallos máximos aislados y prioriza control, rango y trabajo de potencia ligero.';
    } else if (ageBand.id === 'mature' || ageBand.id === 'mid') {
      recommendation += ' Calienta de forma específica y progresa con pequeños incrementos para proteger articulaciones.';
    }

    return {
      standard: standard,
      standardKey: standard.id,
      oneRM: oneRM,
      ratio: round(ratio, 2),
      category: category,
      categoryIndex: index,
      thresholds: thresholds,
      ageBand: ageBand,
      ageAdvice: ageAdvice,
      sex: sexKey,
      bodyweight: bodyweight,
      nextCategory: nextCategory,
      next1RM: next1RM ? round(next1RM, 1) : null,
      nextEightRepLoad: nextEightRepLoad ? round(nextEightRepLoad, 1) : null,
      progressToNext: round(ratioToNext, 0),
      recommendation: recommendation,
      experience: level,
      isMaxCategory: index === 3
    };
  }

  const STRENGTH_RANKS = [
    { id: 'bronce', label: 'Bronce', accent: '#CD7F32', text: 'Base en construcción', description: 'Estás creando los cimientos. Prioriza técnica, constancia y progresión pequeña.' },
    { id: 'plata', label: 'Plata', accent: '#B8C0CC', text: 'Nivel saludable', description: 'Tu fuerza relativa ya está en un rango saludable. El siguiente paso es consolidar la técnica y añadir dosis.' },
    { id: 'oro', label: 'Oro', accent: '#F4C95D', text: 'Intermedio sólido', description: 'Buen nivel relativo a tu peso, edad y sexo. Organiza bloques y progresa sin prisa.' },
    { id: 'platino', label: 'Platino', accent: '#7DD3FC', text: 'Avanzado', description: 'Fuerza por encima de la media. Mantén calidad, recuperación y variedad de estímulos.' },
    { id: 'diamante', label: 'Diamante', accent: '#C4B5FD', text: 'Élite relativa', description: 'Nivel muy alto para tu contexto. Evita testear 1RM con frecuencia y cuida la técnica.' }
  ];

  function strengthScore(evaluation) {
    if (!evaluation) return 0;
    const ratio = Number(evaluation.ratio) || 0;
    const thresholds = evaluation.thresholds || {};
    const average = Number(thresholds.average) || 0;
    const intermediate = Number(thresholds.intermediate) || average;
    const advanced = Number(thresholds.advanced) || intermediate;
    const diamond = advanced * 1.15;
    if (ratio < average) return average > 0 ? clamp(ratio / average, 0, 0.995) : 0;
    if (ratio < intermediate) return 1 + clamp((ratio - average) / Math.max(0.01, intermediate - average), 0, 0.995);
    if (ratio < advanced) return 2 + clamp((ratio - intermediate) / Math.max(0.01, advanced - intermediate), 0, 0.995);
    if (ratio < diamond) return 3 + clamp((ratio - advanced) / Math.max(0.01, diamond - advanced), 0, 0.995);
    return 4;
  }

  function getStrengthRank(evaluations) {
    const list = (evaluations || []).filter(Boolean);
    if (!list.length) {
      return {
        hasData: false,
        id: 'bronce',
        label: 'Bronce',
        rank: STRENGTH_RANKS[0],
        index: 0,
        score: 0,
        progress: 0,
        nextLabel: 'Plata',
        liftCount: 0,
        lifts: [],
        best: null
      };
    }
    const lifts = list.map(function (evaluation) {
      const numericScore = strengthScore(evaluation);
      const index = Math.min(4, Math.floor(numericScore));
      return {
        standardKey: evaluation.standardKey,
        name: evaluation.standard ? evaluation.standard.name : evaluation.standardKey,
        short: evaluation.standard ? evaluation.standard.short : evaluation.standardKey,
        ratio: evaluation.ratio,
        oneRM: evaluation.oneRM,
        category: evaluation.category,
        score: round(numericScore, 2),
        index: index,
        rank: STRENGTH_RANKS[index]
      };
    });
    const averageScore = lifts.reduce(function (total, item) { return total + item.score; }, 0) / lifts.length;
    const index = Math.min(4, Math.floor(averageScore));
    const rank = STRENGTH_RANKS[index];
    const progress = index >= 4 ? 100 : round((averageScore - index) * 100, 0);
    const best = lifts.slice().sort(function (a, b) { return b.score - a.score || b.ratio - a.ratio; })[0];
    return {
      hasData: true,
      id: rank.id,
      label: rank.label,
      rank: rank,
      index: index,
      score: round(averageScore, 2),
      progress: progress,
      nextLabel: index < 4 ? STRENGTH_RANKS[index + 1].label : 'Máximo alcanzado',
      liftCount: lifts.length,
      lifts: lifts,
      best: best
    };
  }

  function estimateEightRepLoad(oneRM, reps) {
    const r = Number(reps) || 8;
    return oneRM / (1 + r / 30);
  }

  function isEffectiveSet(set) {
    if (!set || !set.completed) return false;
    const rir = set.rir === '' || set.rir == null ? null : Number(set.rir);
    const rpe = set.rpe === '' || set.rpe == null ? null : Number(set.rpe);
    return (rir != null && rir <= 3) || (rpe != null && rpe >= 7);
  }

  function getWorkoutVolume(workout) {
    if (!workout || !Array.isArray(workout.exercises)) return 0;
    return workout.exercises.reduce(function (exerciseTotal, exercise) {
      if (!Array.isArray(exercise.sets)) return exerciseTotal;
      return exerciseTotal + exercise.sets.reduce(function (setTotal, set) {
        if (!set.completed) return setTotal;
        return setTotal + (Number(set.weight) || 0) * (Number(set.reps) || 0);
      }, 0);
    }, 0);
  }

  function countWorkoutEffectiveSets(workout) {
    if (!workout || !Array.isArray(workout.exercises)) return 0;
    return workout.exercises.reduce(function (total, exercise) {
      const sets = Array.isArray(exercise.sets) ? exercise.sets : [];
      return total + sets.filter(isEffectiveSet).length;
    }, 0);
  }

  function countWorkoutCompletedSets(workout) {
    if (!workout || !Array.isArray(workout.exercises)) return 0;
    return workout.exercises.reduce(function (total, exercise) {
      const sets = Array.isArray(exercise.sets) ? exercise.sets : [];
      return total + sets.filter(function (set) { return set.completed; }).length;
    }, 0);
  }

  function workoutIsRecent(workout, days, now) {
    const reference = now ? new Date(now).getTime() : Date.now();
    const source = workout && (workout.completedAt || workout.startedAt || workout.date);
    const time = new Date(source).getTime();
    if (Number.isNaN(time)) return false;
    return time >= reference - Number(days || 7) * 86400000 && time <= reference + 86400000;
  }

  function getRecentWorkouts(workouts, days, now) {
    return (workouts || []).filter(function (workout) {
      return workout.status !== 'active' && workoutIsRecent(workout, days, now);
    }).sort(function (a, b) {
      return new Date(b.completedAt || b.startedAt || b.date).getTime() - new Date(a.completedAt || a.startedAt || a.date).getTime();
    });
  }

  function getWeeklyMuscleVolume(workouts, days, now, options) {
    const includeIndirect = !options || options.includeIndirect !== false;
    const recent = getRecentWorkouts(workouts, days || 7, now);
    const result = {};
    MUSCLE_GROUPS.forEach(function (group) { result[group.id] = 0; });

    recent.forEach(function (workout) {
      (workout.exercises || []).forEach(function (exercise) {
        (exercise.sets || []).forEach(function (set) {
          if (!isEffectiveSet(set)) return;
          if (exercise.muscle && result[exercise.muscle] !== undefined) {
            result[exercise.muscle] += 1;
          }
          if (includeIndirect) {
            const secondary = Array.isArray(exercise.secondary) ? exercise.secondary : [];
            const uniqueSecondary = Array.from(new Set(secondary)).filter(function (id) { return id !== exercise.muscle; });
            uniqueSecondary.forEach(function (muscleId) {
              if (result[muscleId] !== undefined) result[muscleId] += 0.5;
            });
          }
        });
      });
    });

    Object.keys(result).forEach(function (key) {
      result[key] = round(result[key], 1);
    });
    return result;
  }

  function getMuscleStatus(count) {
    if (Number(count) < MAP_LOW) {
      return { id: 'bajo', label: 'Subentrenado', short: 'Sub', detail: 'Menos de 10 series efectivas en 7 días.' };
    }
    if (Number(count) <= MAP_HIGH) {
      return { id: 'optimo', label: 'Rango óptimo', short: 'Óptimo', detail: 'Entre 10 y 20 series efectivas en 7 días.' };
    }
    return { id: 'alto', label: 'Volumen alto', short: 'Alto', detail: 'Más de 20 series efectivas: vigila recuperación y rendimiento.' };
  }

  function getWeeklySummary(workouts, days, now) {
    const recent = getRecentWorkouts(workouts, days || 7, now);
    let volume = 0;
    let completedSets = 0;
    let effectiveSets = 0;
    let prs = 0;
    let rpeSum = 0;
    let rpeCount = 0;
    let totalMinutes = 0;
    recent.forEach(function (workout) {
      volume += getWorkoutVolume(workout);
      completedSets += countWorkoutCompletedSets(workout);
      effectiveSets += countWorkoutEffectiveSets(workout);
      totalMinutes += Math.round((Number(workout.durationSec) || 0) / 60);
      (workout.exercises || []).forEach(function (exercise) {
        (exercise.sets || []).forEach(function (set) {
          if (set.completed && set.isPr) prs += 1;
          if (set.completed && set.rpe != null && set.rpe !== '') {
            rpeSum += Number(set.rpe) || 0;
            rpeCount += 1;
          }
        });
      });
    });
    return {
      workouts: recent,
      sessionCount: recent.length,
      volume: Math.round(volume),
      completedSets: completedSets,
      effectiveSets: effectiveSets,
      prs: prs,
      averageRpe: rpeCount ? round(rpeSum / rpeCount, 1) : 0,
      totalMinutes: totalMinutes
    };
  }

  function getPreviousExerciseSets(workouts, exerciseId, currentStart) {
    const reference = currentStart ? new Date(currentStart).getTime() : Date.now();
    const candidates = (workouts || []).filter(function (workout) {
      if (workout.status === 'active') return false;
      const time = new Date(workout.completedAt || workout.startedAt || workout.date).getTime();
      return time < reference && (workout.exercises || []).some(function (exercise) { return exercise.exerciseId === exerciseId; });
    }).sort(function (a, b) {
      return new Date(b.completedAt || b.startedAt || b.date).getTime() - new Date(a.completedAt || a.startedAt || a.date).getTime();
    });
    if (!candidates.length) return null;
    const workout = candidates[0];
    const exercise = workout.exercises.find(function (item) { return item.exerciseId === exerciseId; });
    const completed = (exercise.sets || []).filter(function (set) { return set.completed; });
    return {
      workoutId: workout.id,
      date: workout.date,
      workoutName: workout.name,
      sets: completed
    };
  }

  function getBestEstimated1RM(workouts, exerciseId) {
    let best = 0;
    (workouts || []).forEach(function (workout) {
      (workout.exercises || []).forEach(function (exercise) {
        if (exercise.exerciseId !== exerciseId) return;
        (exercise.sets || []).forEach(function (set) {
          if (!set.completed) return;
          best = Math.max(best, estimate1RM(set.weight, set.reps));
        });
      });
    });
    return round(best, 1);
  }

  function getExerciseHistory(workouts, exerciseId, limit) {
    const entries = [];
    (workouts || []).forEach(function (workout) {
      (workout.exercises || []).forEach(function (exercise) {
        if (exercise.exerciseId !== exerciseId) return;
        (exercise.sets || []).forEach(function (set) {
          if (!set.completed) return;
          entries.push({
            date: workout.date,
            completedAt: workout.completedAt,
            workoutName: workout.name,
            weight: Number(set.weight) || 0,
            reps: Number(set.reps) || 0,
            rir: set.rir,
            oneRM: estimate1RM(set.weight, set.reps)
          });
        });
      });
    });
    entries.sort(function (a, b) { return new Date(b.completedAt || b.date).getTime() - new Date(a.completedAt || a.date).getTime(); });
    return entries.slice(0, limit || 8);
  }

  function getLatestMeasurement(measurements) {
    return (measurements || []).slice().sort(function (a, b) {
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    })[0] || null;
  }

  function calculateWHtR(waist, height) {
    if (!waist || !height) return null;
    return round(Number(waist) / Number(height), 3);
  }

  function calculateWHR(waist, hip) {
    if (!waist || !hip) return null;
    return round(Number(waist) / Number(hip), 3);
  }

  function getWaistRisk(ratio) {
    if (ratio == null) return { label: 'Sin datos', detail: 'Registra cintura y altura para calcular el ICA.' };
    if (ratio < 0.5) return { label: 'Bajo riesgo', detail: 'ICA < 0.50: zona favorable según tamizaje poblacional.' };
    if (ratio < 0.6) return { label: 'Riesgo aumentado', detail: 'ICA entre 0.50 y 0.59: conviene vigilar tendencia y contexto clínico.' };
    return { label: 'Riesgo alto', detail: 'ICA ≥ 0.60: prioriza evaluación profesional y cambios sostenibles.' };
  }

  function getHipRisk(ratio, sex) {
    if (ratio == null) return { label: 'Sin datos', detail: 'Registra cintura y cadera.' };
    const female = getSexKey(sex) === 'female';
    const cutoff = female ? 0.85 : 0.90;
    if (ratio < cutoff) return { label: 'Dentro de referencia', detail: 'Relación cintura-cadera por debajo del punto de corte orientativo.' };
    return { label: 'Revisar tendencia', detail: 'Relación cintura-cadera elevada; interpreta junto al ICA y contexto clínico.' };
  }

  function getRecompositionInsight(measurements) {
    const sorted = (measurements || []).slice().sort(function (a, b) { return new Date(a.date).getTime() - new Date(b.date).getTime(); });
    if (sorted.length < 2) {
      return {
        available: false,
        label: 'Aún faltan datos',
        detail: 'Registra al menos dos mediciones para detectar si estás ganando masa muscular mientras controlas la cintura.',
        emphasis: 'neutral',
        deltas: null
      };
    }
    const first = sorted[0];
    const latest = sorted[sorted.length - 1];
    const deltas = {
      waist: round((Number(latest.waist) || 0) - (Number(first.waist) || 0), 1),
      chest: round((Number(latest.chest) || 0) - (Number(first.chest) || 0), 1),
      arm: round((Number(latest.arm) || 0) - (Number(first.arm) || 0), 1),
      hip: round((Number(latest.hip) || 0) - (Number(first.hip) || 0), 1),
      thigh: round((Number(latest.thigh) || 0) - (Number(first.thigh) || 0), 1),
      weight: round((Number(latest.weight) || 0) - (Number(first.weight) || 0), 1),
      bodyFat: round((Number(latest.bodyFat) || 0) - (Number(first.bodyFat) || 0), 1)
    };
    const waistDown = deltas.waist <= -0.5;
    const waistStable = Math.abs(deltas.waist) < 0.5;
    const muscleUp = deltas.chest > 0.3 || deltas.arm > 0.3 || deltas.thigh > 0.3;
    const waistUp = deltas.waist >= 0.8;
    let label = 'Recomposición estable';
    let detail = 'Tu cintura y tus perímetros se mantienen relativamente estables. Sigue registrando con la misma técnica para separar señal de ruido.';
    let emphasis = 'neutral';

    if ((waistDown || waistStable) && muscleUp) {
      label = 'Recomposición favorable';
      detail = 'Señal compatible con ganancia de masa limpia: brazos/pecho o muslo suben mientras la cintura baja o se mantiene. Confirma la tendencia con al menos 3–4 mediciones.';
      emphasis = 'lean-gain';
    } else if (waistUp && !muscleUp) {
      label = 'Posible acumulación central';
      detail = 'La cintura aumentó sin un aumento claro en pecho, brazo o muslo. Revisa el excedente calórico, la calidad de la dieta y la medición del perímetro en el mismo punto.';
      emphasis = 'visceral-risk';
    } else if (waistUp && muscleUp) {
      label = 'Ganancia con algo de grasa';
      detail = 'Estás subiendo, pero la cintura también se mueve. Si el objetivo es recomposición, reduce ligeramente el superávit y mantén la proteína y la fuerza.';
      emphasis = 'mixed-gain';
    } else if (waistDown && !muscleUp) {
      label = 'Definición en curso';
      detail = 'La cintura baja mientras los perímetros musculares se mantienen. Es una señal razonable de pérdida de grasa conservando masa magra, si la fuerza no cae.';
      emphasis = 'fat-loss';
    }

    return {
      available: true,
      label: label,
      detail: detail,
      emphasis: emphasis,
      deltas: deltas,
      from: first.date,
      to: latest.date,
      latest: latest,
      first: first
    };
  }

  function getNutrientTargets(profile, latestWeight, options) {
    const p = profile || {};
    const opts = options || {};
    const weight = Number(latestWeight || p.weight) || 75;
    const height = Number(p.height) || 175;
    const age = Number(p.age) || 28;
    const sex = getSexKey(p.sex);
    const activity = ACTIVITY_LEVELS.find(function (item) { return item.id === p.activity; }) || ACTIVITY_LEVELS[2];
    const goal = GOALS.find(function (item) { return item.id === (opts.goal || p.goal); }) || GOALS[2];
    const trainingDays = clamp(Number(opts.trainingDays || p.trainingDays) || 3, 1, 7);
    const bmr = Math.round((10 * weight) + (6.25 * height) - (5 * age) + (sex === 'female' ? -161 : 5));
    const trainingAdjustment = Math.round((trainingDays - 3) * 25);
    const tdee = Math.round(bmr * activity.factor + trainingAdjustment);
    let calories = tdee;
    let adjustmentLabel = 'Mantenimiento';

    if (goal.id === 'volumen') {
      calories = Math.round((tdee + Math.min(350, tdee * 0.12)) / 10) * 10;
      adjustmentLabel = 'Superávit moderado (+' + (calories - tdee) + ' kcal)';
    } else if (goal.id === 'definicion') {
      calories = Math.round((tdee - Math.min(500, tdee * 0.2)) / 10) * 10;
      adjustmentLabel = 'Déficit moderado (' + (calories - tdee) + ' kcal)';
    } else {
      calories = Math.round((tdee - Math.min(150, tdee * 0.05)) / 10) * 10;
      adjustmentLabel = 'Neutro con margen para recomposición';
    }

    const requestedProtein = Number(opts.proteinGkg);
    const defaultProtein = goal.id === 'definicion' ? 2.1 : goal.id === 'recomposicion' ? 2.0 : 1.8;
    const proteinGkg = clamp(requestedProtein || defaultProtein, 1.6, 2.2);
    const fatGkg = clamp(Number(opts.fatGkg) || 0.9, 0.7, 1.2);
    const protein = Math.round(weight * proteinGkg);
    const fat = Math.round(weight * fatGkg);
    const proteinKcal = protein * 4;
    const fatKcal = fat * 9;
    const carbs = Math.max(0, Math.round((calories - proteinKcal - fatKcal) / 4));
    const fiber = Math.round((calories / 1000) * 14);
    const mealProtein = Math.round((protein / 4) * 10) / 10;

    return {
      weight: round(weight, 1),
      height: height,
      age: age,
      bmr: bmr,
      tdee: tdee,
      calories: calories,
      calorieDelta: calories - tdee,
      adjustmentLabel: adjustmentLabel,
      proteinGkg: round(proteinGkg, 1),
      protein: protein,
      fatGkg: round(fatGkg, 1),
      fat: fat,
      carbs: carbs,
      fiber: fiber,
      proteinKcal: proteinKcal,
      fatKcal: fatKcal,
      carbsKcal: carbs * 4,
      proteinPercent: round((proteinKcal / calories) * 100),
      fatPercent: round((fatKcal / calories) * 100),
      carbsPercent: round((carbs * 4 / calories) * 100),
      proteinRange: [Math.round(weight * 1.6), Math.round(weight * 2.2)],
      mealProtein: mealProtein,
      mealProteinSix: Math.round((protein / 6) * 10) / 10,
      trainingDays: trainingDays,
      trainingAdjustment: trainingAdjustment,
      waterMl: Math.round(weight * 35 + (trainingDays >= 3 ? 500 : 250)),
      goal: goal,
      activity: activity,
      formula: 'Mifflin-St Jeor + factor de actividad + ajuste por días de entrenamiento'
    };
  }

  function seedSet(weight, reps, rir, isPr) {
    return {
      id: 'set-' + Math.random().toString(36).slice(2, 9) + '-' + Date.now().toString(36),
      weight: weight,
      reps: reps,
      rir: rir,
      rpe: Math.max(1, 10 - Number(rir)),
      completed: true,
      isPr: Boolean(isPr)
    };
  }

  function snapshotExercise(exercise) {
    return {
      exerciseId: exercise.id,
      name: exercise.name,
      muscle: exercise.muscle,
      secondary: Array.isArray(exercise.secondary) ? exercise.secondary.slice() : [],
      compound: exercise.type === 'compound',
      equipment: exercise.equipment,
      standardKey: exercise.standardKey || null
    };
  }

  function seedExercise(exerciseId, setRows) {
    const exercise = EXERCISE_BY_ID[exerciseId];
    const snapshot = snapshotExercise(exercise);
    return Object.assign({}, snapshot, {
      sets: setRows.map(function (row) { return seedSet(row[0], row[1], row[2], row[3]); })
    });
  }

  function makeSeedWorkout(id, daysAgo, name, routineId, durationMin, exercises, notes) {
    const start = dateAtDaysAgo(daysAgo, 18, 15);
    start.setMinutes(start.getMinutes() + (daysAgo % 3) * 9);
    const completed = new Date(start.getTime() + durationMin * 60000);
    return {
      id: id,
      routineId: routineId,
      name: name,
      date: toISODate(start),
      startedAt: start.getTime(),
      completedAt: completed.getTime(),
      durationSec: durationMin * 60,
      status: 'completed',
      notes: notes || '',
      exercises: exercises
    };
  }

  function createSeedState() {
    const now = Date.now();
    const push = makeSeedWorkout('seed-push-01', 2, 'Push · Empuje', 'routine-push', 57, [
      seedExercise('barbell-bench-press', [[75, 8, 2, true], [75, 7, 1, false], [72.5, 8, 2, false]]),
      seedExercise('incline-dumbbell-press', [[48, 10, 2, false], [48, 9, 1, false], [44, 10, 2, false]]),
      seedExercise('overhead-press', [[45, 8, 2, false], [45, 7, 1, false], [42.5, 8, 2, false]]),
      seedExercise('lateral-raise', [[20, 15, 1, false], [20, 14, 0, false], [16, 15, 2, false]]),
      seedExercise('cable-triceps-pushdown', [[25, 12, 1, false], [25, 11, 0, false]])
    ], 'Buena conexión en press banca. Bajar un poco el volumen de hombro si aparece molestia.');
    const pull = makeSeedWorkout('seed-pull-01', 4, 'Pull · Tirón', 'routine-pull', 54, [
      seedExercise('barbell-row', [[60, 10, 2, true], [60, 9, 1, false], [57.5, 10, 2, false]]),
      seedExercise('lat-pulldown', [[55, 12, 2, false], [55, 11, 1, false], [50, 12, 2, false]]),
      seedExercise('seated-cable-row', [[50, 12, 1, false], [50, 11, 0, false], [47.5, 12, 2, false], [45, 12, 2, false]]),
      seedExercise('face-pull', [[20, 15, 2, false], [20, 15, 2, false], [17.5, 15, 1, false]]),
      seedExercise('barbell-curl', [[30, 10, 1, true], [30, 9, 0, false], [27.5, 10, 2, false]])
    ], 'El remo con barra se siente sólido. Mantener el torso más estable en las últimas reps.');
    const legs = makeSeedWorkout('seed-legs-01', 6, 'Legs · Piernas', 'routine-legs', 71, [
      seedExercise('back-squat', [[100, 8, 2, true], [100, 7, 1, false], [95, 8, 2, false]]),
      seedExercise('romanian-deadlift', [[90, 8, 2, false], [90, 8, 1, false], [85, 10, 2, false]]),
      seedExercise('leg-press', [[140, 12, 2, false], [140, 12, 1, false], [130, 12, 2, false]]),
      seedExercise('lying-leg-curl', [[40, 12, 1, false], [40, 11, 0, false], [35, 12, 2, false]]),
      seedExercise('standing-calf-raise', [[60, 15, 2, false], [60, 13, 1, false], [55, 15, 4, false]]),
      seedExercise('hanging-leg-raise', [[0, 12, 2, false], [0, 10, 1, false], [0, 10, 2, false]])
    ], 'Sentadilla profunda y estable. La última serie de gemelos no fue efectiva (RIR 4); repetir con más control.');

    return {
      meta: {
        version: APP_VERSION,
        storageKey: STORAGE_KEY,
        createdAt: now,
        updatedAt: now,
        isDemo: true
      },
      profile: {
        name: 'Mateo',
        age: 28,
        sex: 'masculino',
        weight: 78.8,
        height: 178,
        level: 'intermedio',
        goal: 'recomposicion',
        activity: 'moderado',
        trainingDays: 4,
        proteinTarget: 2.0
      },
      settings: {
        restDefault: 120,
        sound: true,
        autoRest: true,
        apiEnabled: false,
        apiKey: '',
        apiEndpoint: 'https://api.openai.com/v1/chat/completions',
        apiModel: 'gpt-4o-mini'
      },
      workouts: [push, pull, legs],
      activeSession: null,
      measurements: [
        {
          id: 'measure-seed-02',
          date: toISODate(dateAtDaysAgo(6, 8, 15)),
          weight: 78.8,
          bodyFat: 16.8,
          neck: 39,
          waist: 82.5,
          hip: 97.5,
          chest: 104,
          arm: 38.1,
          thigh: 59,
          notes: 'Medición en ayunas, misma cinta y sin flexión.'
        },
        {
          id: 'measure-seed-01',
          date: toISODate(dateAtDaysAgo(34, 8, 15)),
          weight: 80.3,
          bodyFat: 18.4,
          neck: 39.2,
          waist: 85,
          hip: 99,
          chest: 102.4,
          arm: 37.2,
          thigh: 58.2,
          notes: 'Primera medición de referencia del bloque.'
        }
      ],
      routines: [
        {
          id: 'routine-push',
          name: 'Push · Empuje',
          focus: 'Pecho · hombros · tríceps',
          description: 'Sesión de empuje con dos patrones de press y accesorios directos.',
          exercises: [
            { exerciseId: 'barbell-bench-press', sets: 4, targetReps: '6–8' },
            { exerciseId: 'incline-dumbbell-press', sets: 3, targetReps: '8–10' },
            { exerciseId: 'overhead-press', sets: 3, targetReps: '6–8' },
            { exerciseId: 'lateral-raise', sets: 3, targetReps: '12–15' },
            { exerciseId: 'cable-triceps-pushdown', sets: 3, targetReps: '10–12' }
          ]
        },
        {
          id: 'routine-pull',
          name: 'Pull · Tirón',
          focus: 'Espalda · bíceps · deltoide posterior',
          description: 'Tirón horizontal y vertical con énfasis en escápulas y control.',
          exercises: [
            { exerciseId: 'barbell-row', sets: 4, targetReps: '8–10' },
            { exerciseId: 'lat-pulldown', sets: 3, targetReps: '10–12' },
            { exerciseId: 'seated-cable-row', sets: 3, targetReps: '10–12' },
            { exerciseId: 'face-pull', sets: 3, targetReps: '12–15' },
            { exerciseId: 'barbell-curl', sets: 3, targetReps: '8–12' }
          ]
        },
        {
          id: 'routine-legs',
          name: 'Legs · Piernas',
          focus: 'Cuádriceps · isquios · glúteos',
          description: 'Sentadilla, bisagra de cadera, accesorios y pantorrillas.',
          exercises: [
            { exerciseId: 'back-squat', sets: 4, targetReps: '5–8' },
            { exerciseId: 'romanian-deadlift', sets: 3, targetReps: '8–10' },
            { exerciseId: 'leg-press', sets: 3, targetReps: '10–12' },
            { exerciseId: 'lying-leg-curl', sets: 3, targetReps: '10–12' },
            { exerciseId: 'standing-calf-raise', sets: 4, targetReps: '12–15' },
            { exerciseId: 'hanging-leg-raise', sets: 3, targetReps: '8–12' }
          ]
        }
      ],
      customExercises: [],
      specialistReports: []
    };
  }

  function createAccountState(profile) {
    const seed = createSeedState();
    const now = Date.now();
    const nextProfile = Object.assign({}, seed.profile, profile || {}, {
      activity: (profile && profile.activity) || 'moderado',
      trainingDays: Number(profile && profile.trainingDays) || 4,
      proteinTarget: Number(profile && profile.proteinTarget) || 2.0
    });
    const initialMeasurement = {
      id: 'measure-initial-' + now.toString(36),
      date: toISODate(new Date()),
      weight: Number(nextProfile.weight) || 75,
      bodyFat: null,
      neck: null,
      waist: null,
      hip: null,
      chest: null,
      arm: null,
      thigh: null,
      notes: 'Medición inicial creada al registrarte. Edítala cuando tengas una cinta y condiciones comparables.'
    };
    return Object.assign({}, seed, {
      meta: Object.assign({}, seed.meta, {
        storageKey: USER_DATA_PREFIX,
        createdAt: now,
        updatedAt: now,
        isDemo: false,
        accountCreated: true
      }),
      profile: nextProfile,
      workouts: [],
      measurements: [initialMeasurement],
      activeSession: null,
      customExercises: [],
      specialistReports: []
    });
  }

  function createRoutineFromSession(name, exercises) {
    return {
      id: 'routine-custom-' + Date.now().toString(36),
      name: name,
      focus: 'Rutina personalizada',
      description: 'Plantilla creada desde tu sesión.',
      exercises: (exercises || []).map(function (exercise) {
        return {
          exerciseId: exercise.exerciseId,
          sets: (exercise.sets || []).length || 3,
          targetReps: '8–12'
        };
      })
    };
  }

  function validateImportedState(data) {
    return Boolean(data && typeof data === 'object' && data.profile && Array.isArray(data.workouts) && Array.isArray(data.measurements));
  }

  global.MyTrackData = {
    APP_VERSION: APP_VERSION,
    STORAGE_KEY: STORAGE_KEY,
    USERS_KEY: USERS_KEY,
    SESSION_KEY: SESSION_KEY,
    USER_DATA_PREFIX: USER_DATA_PREFIX,
    GUEST_USER_ID: GUEST_USER_ID,
    MAP_LOW: MAP_LOW,
    MAP_HIGH: MAP_HIGH,
    MUSCLE_GROUPS: MUSCLE_GROUPS,
    MUSCLE_BY_ID: MUSCLE_BY_ID,
    EQUIPMENT_FILTERS: EQUIPMENT_FILTERS,
    getEquipmentGroup: getEquipmentGroup,
    getEquipmentLabel: getEquipmentLabel,
    TECHNIQUE_PATTERNS: TECHNIQUE_PATTERNS,
    getExerciseTechnique: getExerciseTechnique,
    STRENGTH_RANKS: STRENGTH_RANKS,
    getStrengthRank: getStrengthRank,
    NUTRITION_FOODS: NUTRITION_FOODS,
    NUTRITION_FOOD_BY_ID: NUTRITION_FOOD_BY_ID,
    NUTRITION_MEAL_BLUEPRINTS: NUTRITION_MEAL_BLUEPRINTS,
    EXPERIENCE_LEVELS: EXPERIENCE_LEVELS,
    GOALS: GOALS,
    ACTIVITY_LEVELS: ACTIVITY_LEVELS,
    EXERCISES: EXERCISES,
    EXERCISE_BY_ID: EXERCISE_BY_ID,
    STRENGTH_STANDARDS: STRENGTH_STANDARDS,
    AGE_BANDS: AGE_BANDS,
    SCIENTIFIC_REFERENCES: SCIENTIFIC_REFERENCES,
    FOODS: FOODS,
    FOOD_VERDICTS: FOOD_VERDICTS,
    createSeedState: createSeedState,
    createAccountState: createAccountState,
    createRoutineFromSession: createRoutineFromSession,
    validateImportedState: validateImportedState,
    estimate1RM: estimate1RM,
    estimateEightRepLoad: estimateEightRepLoad,
    evaluateStrength: evaluateStrength,
    getAgeBand: getAgeBand,
    isEffectiveSet: isEffectiveSet,
    getWorkoutVolume: getWorkoutVolume,
    countWorkoutEffectiveSets: countWorkoutEffectiveSets,
    countWorkoutCompletedSets: countWorkoutCompletedSets,
    getRecentWorkouts: getRecentWorkouts,
    getWeeklyMuscleVolume: getWeeklyMuscleVolume,
    getWeeklySummary: getWeeklySummary,
    getMuscleStatus: getMuscleStatus,
    getPreviousExerciseSets: getPreviousExerciseSets,
    getBestEstimated1RM: getBestEstimated1RM,
    getExerciseHistory: getExerciseHistory,
    getLatestMeasurement: getLatestMeasurement,
    calculateWHtR: calculateWHtR,
    calculateWHR: calculateWHR,
    getWaistRisk: getWaistRisk,
    getHipRisk: getHipRisk,
    getRecompositionInsight: getRecompositionInsight,
    getNutrientTargets: getNutrientTargets,
    toISODate: toISODate,
    dateAtDaysAgo: dateAtDaysAgo,
    formatShortDate: formatShortDate,
    clamp: clamp,
    round: round
  };
})(typeof window !== 'undefined' ? window : globalThis);
