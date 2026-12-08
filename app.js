(function () {
  'use strict';

  const React = window.React;
  const ReactDOM = window.ReactDOM;
  const D = window.MyTrackData;
  const AI = window.MyTrackAI;

  if (!React || !ReactDOM || !D || !AI) {
    throw new Error('No se pudieron cargar las dependencias de MyTrack.');
  }

  const {
    useState,
    useEffect,
    useMemo,
    useRef,
    useCallback,
    useId
  } = React;

  const NAV_ITEMS = [
    { id: 'entrenar', label: 'Entrenar', short: 'Entrenar', icon: 'Dumbbell' },
    { id: 'cuerpo', label: 'Cuerpo & Volumen', short: 'Cuerpo & Volumen', icon: 'PersonStanding' },
    { id: 'progreso', label: 'Progreso', short: 'Progreso', icon: 'TrendingUp' },
    { id: 'nutricion', label: 'Nutrición EC', short: 'Nutrición EC', icon: 'Apple' },
    { id: 'coaches', label: 'IA Expertas', short: 'IA', icon: 'Sparkles' }
  ];

  const PAGE_META = {
    entrenar: { eyebrow: 'Centro de entrenamiento', title: 'Entrenar', description: 'Registra cada serie. La intención se convierte en datos.' },
    cuerpo: { eyebrow: 'Auditoría anatómica', title: 'Cuerpo & Volumen', description: 'Series efectivas por músculo, ajustadas a lo que realmente registraste.' },
    progreso: { eyebrow: 'Composición corporal', title: 'Progreso', description: 'Menos ruido visual. Más tendencia, medidas y señales de recomposición.' },
    nutricion: { eyebrow: 'Nutrición ecuatoriana', title: 'Nutrición EC', description: 'Ciencia aplicada a los platos que realmente se sientan a tu mesa.' },
    coaches: { eyebrow: 'Dos IA especializadas', title: 'IA de MyTrack', description: 'Hipertrofia basada en series efectivas y nutrición ecuatoriana con plan diario. Solo dos motores, sin chat genérico.' }
  };

  const NUMBER_FORMAT_0 = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 0 });
  const NUMBER_FORMAT_1 = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 });
  const DATE_SHORT = new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: 'short' });
  const DATE_LONG = new Intl.DateTimeFormat('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  const DATE_MEDIUM = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric' });
  const TIME_SHORT = new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit' });

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number(value) || 0));
  }

  function parseDateOnly(value) {
    if (!value) return new Date();
    if (value instanceof Date) return value;
    if (typeof value === 'number') return new Date(value);
    const parts = String(value).slice(0, 10).split('-').map(Number);
    if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    return new Date(value);
  }

  function toInputDate(value) {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return D.toISODate(new Date());
    return D.toISODate(date);
  }

  function formatDateShort(value) {
    const date = parseDateOnly(value);
    if (Number.isNaN(date.getTime())) return '—';
    return DATE_SHORT.format(date).replace('.', '');
  }

  function formatDateMedium(value) {
    const date = parseDateOnly(value);
    if (Number.isNaN(date.getTime())) return '—';
    return DATE_MEDIUM.format(date);
  }

  function formatDateLong(value) {
    const date = parseDateOnly(value);
    if (Number.isNaN(date.getTime())) return '—';
    return DATE_LONG.format(date);
  }

  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return TIME_SHORT.format(date);
  }

  function relativeDay(value) {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return '';
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const diff = Math.round((todayStart - dateStart) / 86400000);
    if (diff < 0) return 'Programado';
    if (diff === 0) return 'Hoy';
    if (diff === 1) return 'Ayer';
    if (diff < 7) return 'Hace ' + diff + ' días';
    if (diff < 14) return 'Hace 1 semana';
    return 'Hace ' + Math.floor(diff / 7) + ' semanas';
  }

  function formatDuration(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hours > 0) return hours + 'h ' + String(minutes).padStart(2, '0') + 'm';
    return minutes + ' min';
  }

  function formatStopwatch(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function formatNumber(value, decimals) {
    const number = Number(value) || 0;
    return decimals === 1 ? NUMBER_FORMAT_1.format(number) : NUMBER_FORMAT_0.format(number);
  }

  function formatSeries(value) {
    const number = Number(value) || 0;
    return Number.isInteger(number) ? String(number) : NUMBER_FORMAT_1.format(number);
  }

  function plural(number, singular, pluralForm) {
    return Number(number) === 1 ? singular : (pluralForm || singular + 's');
  }

  function percent(value, total) {
    if (!total) return 0;
    return Math.round((Number(value) / Number(total)) * 100);
  }

  function safeInitial(name) {
    const text = String(name || 'M').trim();
    return text ? text.charAt(0).toUpperCase() : 'M';
  }

  function sum(list) {
    return list.reduce(function (total, item) { return total + (Number(item) || 0); }, 0);
  }

  const USERS_KEY = D.USERS_KEY || 'mytrack_users';
  const SESSION_KEY = D.SESSION_KEY || 'mytrack_session';
  const USER_DATA_PREFIX = D.USER_DATA_PREFIX || 'mytrack_data_';
  const GUEST_USER_ID = D.GUEST_USER_ID || 'guest';

  function readStorageJson(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  }

  function writeStorageJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn('MyTrack no pudo escribir en localStorage:', error);
      return false;
    }
  }

  function getStoredUsers() {
    const list = readStorageJson(USERS_KEY, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (user) {
      return user && typeof user === 'object' && user.id && user.identifier && user.passwordHash && user.salt;
    });
  }

  function saveStoredUsers(users) {
    if (!writeStorageJson(USERS_KEY, users)) {
      throw new Error('No hay espacio disponible para guardar la cuenta en este navegador.');
    }
  }

  function getUserDataKey(userId) {
    return USER_DATA_PREFIX + userId;
  }

  function readStoredSession(users) {
    const stored = readStorageJson(SESSION_KEY, null);
    if (!stored || !stored.id) return null;
    if (stored.type === 'guest' || stored.id === GUEST_USER_ID) {
      return { id: GUEST_USER_ID, type: 'guest', name: 'Invitado', identifier: 'demo local' };
    }
    const user = (users || []).find(function (item) { return item.id === stored.id; });
    if (!user) return null;
    return {
      id: user.id,
      type: 'account',
      name: user.name,
      identifier: user.identifier,
      createdAt: user.createdAt
    };
  }

  function persistSession(session) {
    if (!session) {
      try { window.localStorage.removeItem(SESSION_KEY); } catch (error) {}
      return;
    }
    writeStorageJson(SESSION_KEY, { id: session.id, type: session.type, at: Date.now() });
  }

  function ensureGuestData() {
    const key = getUserDataKey(GUEST_USER_ID);
    const existing = readStorageJson(key, null);
    if (existing && D.validateImportedState(existing)) {
      const db = normaliseDb(existing);
      if (db.meta.storageKey !== key) {
        db.meta.storageKey = key;
        writeStorageJson(key, db);
      }
      return db;
    }
    const legacy = readStorageJson(D.STORAGE_KEY, null);
    const source = legacy && D.validateImportedState(legacy) ? legacy : D.createSeedState();
    const guest = normaliseDb(Object.assign({}, source, {
      meta: Object.assign({}, source.meta, { isDemo: true, guest: true, storageKey: key })
    }));
    writeStorageJson(key, guest);
    return guest;
  }

  function loadDbForSession(session) {
    if (!session) return D.createSeedState();
    if (session.type === 'guest') return ensureGuestData();
    const key = getUserDataKey(session.id);
    const stored = readStorageJson(key, null);
    if (stored && D.validateImportedState(stored)) return normaliseDb(stored);
    const users = getStoredUsers();
    const user = users.find(function (item) { return item.id === session.id; });
    const state = D.createAccountState((user && user.profile) || { name: session.name || 'Atleta' });
    state.meta.storageKey = key;
    writeStorageJson(key, state);
    return normaliseDb(state);
  }

  function updateStoredAccountProfile(session, profile) {
    if (!session || session.type !== 'account') return;
    const users = getStoredUsers();
    const next = users.map(function (user) {
      if (user.id !== session.id) return user;
      return Object.assign({}, user, {
        name: profile.name || user.name,
        profile: Object.assign({}, user.profile || {}, profile)
      });
    });
    saveStoredUsers(next);
  }

  function createSalt() {
    const bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = Math.floor(Math.random() * 256);
      }
    }
    return Array.from(bytes).map(function (byte) { return byte.toString(16).padStart(2, '0'); }).join('');
  }

  function fallbackHash(text) {
    let first = 0x811c9dc5;
    let second = 0x9e3779b9;
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);
      first = Math.imul(first ^ code, 16777619) >>> 0;
      second = Math.imul(second ^ code, 2246822519) >>> 0;
    }
    return ('00000000' + first.toString(16)).slice(-8) + ('00000000' + second.toString(16)).slice(-8);
  }

  async function hashPassword(password, salt) {
    const payload = 'mytrack-local-v1:' + salt + ':' + password;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        const digest = await window.crypto.subtle.digest('SHA-256', new window.TextEncoder().encode(payload));
        return Array.from(new Uint8Array(digest)).map(function (byte) {
          return byte.toString(16).padStart(2, '0');
        }).join('');
      } catch (error) {
        console.warn('MyTrack usó el hash local de respaldo:', error);
      }
    }
    return fallbackHash(payload) + fallbackHash(payload.split('').reverse().join(''));
  }

  function normaliseDb(raw) {
    const seed = D.createSeedState();
    const source = raw && typeof raw === 'object' ? raw : {};
    const merged = Object.assign({}, seed, source);
    merged.meta = Object.assign({}, seed.meta, source.meta || {}, { version: D.APP_VERSION });
    merged.profile = Object.assign({}, seed.profile, source.profile || {});
    merged.settings = Object.assign({}, seed.settings, source.settings || {});
    merged.workouts = Array.isArray(source.workouts) ? source.workouts : seed.workouts;
    merged.measurements = Array.isArray(source.measurements) ? source.measurements : seed.measurements;
    merged.routines = Array.isArray(source.routines) ? source.routines : seed.routines;
    merged.customExercises = Array.isArray(source.customExercises) ? source.customExercises : [];
    merged.specialistReports = Array.isArray(source.specialistReports) ? source.specialistReports : [];
    merged.activeSession = source.activeSession && typeof source.activeSession === 'object' ? source.activeSession : null;
    return merged;
  }

  function getInitialTab() {
    const hash = String(window.location.hash || '').replace('#', '');
    return NAV_ITEMS.some(function (item) { return item.id === hash; }) ? hash : 'entrenar';
  }

  function getSessionElapsed(session, now) {
    if (!session) return 0;
    const current = now || Date.now();
    const end = session.paused && session.pauseStartedAt ? session.pauseStartedAt : current;
    const paused = Number(session.accumulatedPauseMs) || 0;
    const offset = Number(session.elapsedOffsetMs) || 0;
    return Math.max(0, Math.floor((end - session.startedAt - paused + offset) / 1000));
  }

  function makeDropSet(overrides) {
    return Object.assign({
      id: uid('drop'),
      weight: '',
      reps: ''
    }, overrides || {});
  }

  function makeBlankSet(overrides) {
    return Object.assign({
      id: uid('set'),
      weight: '',
      reps: '',
      rir: 2,
      rpe: 8,
      completed: false,
      isPr: false,
      dropSet: false,
      dropSets: []
    }, overrides || {});
  }

  function snapshotExercise(exercise) {
    return {
      exerciseId: exercise.id,
      name: exercise.name,
      muscle: exercise.muscle,
      secondary: Array.isArray(exercise.secondary) ? exercise.secondary.slice() : [],
      compound: exercise.type === 'compound',
      equipment: exercise.equipment || 'Libre',
      standardKey: exercise.standardKey || null,
      cue: exercise.cue || ''
    };
  }

  function resolveExercises(db) {
    return D.EXERCISES.concat(db.customExercises || []);
  }

  function findExercise(exercises, id) {
    return exercises.find(function (exercise) { return exercise.id === id || exercise.exerciseId === id; }) || null;
  }

  function getMuscleLabel(muscleId) {
    return D.MUSCLE_BY_ID[muscleId] ? D.MUSCLE_BY_ID[muscleId].label : muscleId;
  }

  function getSessionExerciseTotals(exercise) {
    const completed = (exercise.sets || []).filter(function (set) { return set.completed; });
    const effective = (exercise.sets || []).reduce(function (total, set) { return total + D.getSetEffectiveUnits(set); }, 0);
    const volume = completed.reduce(function (total, set) { return total + D.getSetVolume(set); }, 0);
    return { completed: completed.length, effective: effective, volume: Math.round(volume) };
  }

  function getSessionTotals(session) {
    if (!session) return { completedSets: 0, effectiveSets: 0, volume: 0, prs: 0 };
    const exercises = session.exercises || [];
    let completedSets = 0;
    let effectiveSets = 0;
    let volume = 0;
    let prs = 0;
    exercises.forEach(function (exercise) {
      (exercise.sets || []).forEach(function (set) {
        if (!set.completed) return;
        completedSets += 1;
        volume += D.getSetVolume(set);
        effectiveSets += D.getSetEffectiveUnits(set);
        if (set.isPr) prs += 1;
      });
    });
    return { completedSets: completedSets, effectiveSets: effectiveSets, volume: Math.round(volume), prs: prs };
  }

  function getWorkoutPrs(workout) {
    let prs = 0;
    (workout.exercises || []).forEach(function (exercise) {
      (exercise.sets || []).forEach(function (set) {
        if (set.completed && set.isPr) prs += 1;
      });
    });
    return prs;
  }

  function getPreviousSets(db, exerciseId, sessionStart) {
    return D.getPreviousExerciseSets(db.workouts, exerciseId, sessionStart);
  }

  function getBestSetForStandard(db, standardKey) {
    let best = null;
    (db.workouts || []).forEach(function (workout) {
      (workout.exercises || []).forEach(function (exercise) {
        if (exercise.standardKey !== standardKey) return;
        (exercise.sets || []).forEach(function (set) {
          if (!set.completed || !(Number(set.weight) > 0) || !(Number(set.reps) > 0)) return;
          const oneRM = D.estimate1RM(set.weight, set.reps);
          if (!best || oneRM > best.oneRM) {
            best = { weight: Number(set.weight), reps: Number(set.reps), oneRM: oneRM, date: workout.date };
          }
        });
      });
    });
    return best;
  }

  function getBestSetForExercise(db, exerciseId) {
    let best = null;
    (db.workouts || []).forEach(function (workout) {
      (workout.exercises || []).forEach(function (exercise) {
        if (exercise.exerciseId !== exerciseId) return;
        (exercise.sets || []).forEach(function (set) {
          if (!set.completed || !(Number(set.reps) > 0)) return;
          const oneRM = D.estimate1RM(set.weight, set.reps);
          if (!best || oneRM > best.oneRM) {
            best = { weight: Number(set.weight), reps: Number(set.reps), oneRM: oneRM, date: workout.date };
          }
        });
      });
    });
    return best;
  }

  const ROUTINE_SET_MIN = 1;
  const ROUTINE_SET_MAX = 20;

  function makeRoutineSet(overrides) {
    return Object.assign({
      id: uid('rset'),
      weight: '',
      reps: ''
    }, overrides || {});
  }

  function getRoutineSetPlan(item) {
    const source = item && Array.isArray(item.setPlan) ? item.setPlan : [];
    if (source.length) {
      return source.map(function (set) {
        return {
          id: set && set.id ? set.id : uid('rset'),
          weight: set && set.weight != null ? String(set.weight) : '',
          reps: set && set.reps != null ? String(set.reps) : ''
        };
      });
    }
    const count = clamp(item && item.sets ? item.sets : 3, ROUTINE_SET_MIN, ROUTINE_SET_MAX);
    return Array.from({ length: count }, function () { return makeRoutineSet(); });
  }

  function resizeRoutineSetPlan(plan, requestedCount) {
    const current = Array.isArray(plan) ? plan.slice() : [];
    const count = clamp(requestedCount, ROUTINE_SET_MIN, ROUTINE_SET_MAX);
    if (count <= current.length) return current.slice(0, count);
    const next = current.slice();
    const populated = current.filter(function (set) {
      const weight = String(set && set.weight != null ? set.weight : '').trim();
      const reps = String(set && set.reps != null ? set.reps : '').trim();
      return weight !== '' || reps !== '';
    });
    const last = populated.length
      ? populated[populated.length - 1]
      : (current.length ? current[current.length - 1] : null);
    while (next.length < count) {
      next.push(makeRoutineSet({
        weight: last && last.weight != null ? last.weight : '',
        reps: last && last.reps != null ? last.reps : ''
      }));
    }
    return next;
  }

  function getRoutineRepsLabel(plan, fallback) {
    const values = (Array.isArray(plan) ? plan : []).map(function (set) {
      return Math.round(Number(String(set && set.reps != null ? set.reps : '').replace(',', '.')));
    }).filter(function (value) { return Number.isFinite(value) && value > 0; });
    if (!values.length) return fallback || 'Reps libres';
    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);
    return min === max ? String(min) : String(min) + '–' + String(max);
  }

  function getRoutineItemSetCount(item) {
    if (item && Array.isArray(item.setPlan) && item.setPlan.length) return item.setPlan.length;
    return clamp(item && item.sets ? item.sets : 3, ROUTINE_SET_MIN, ROUTINE_SET_MAX);
  }

  function getRoutineItemRepsLabel(item) {
    return getRoutineRepsLabel(item && item.setPlan, item && item.targetReps ? item.targetReps : '');
  }

  function normalizeRoutineSetCount(raw) {
    const parsed = parseInt(String(raw == null ? '' : raw), 10);
    return Math.min(ROUTINE_SET_MAX, Math.max(ROUTINE_SET_MIN, parsed || 1));
  }

  function makeSessionFromRoutine(routine, exercises, nameOverride) {
    const resolved = [];
    (routine ? routine.exercises : []).forEach(function (item) {
      const exercise = findExercise(exercises, item.exerciseId);
      if (!exercise) return;
      const plan = getRoutineSetPlan(item);
      resolved.push(Object.assign(snapshotExercise(exercise), {
        targetReps: getRoutineRepsLabel(plan, item.targetReps || ''),
        sets: plan.map(function (plannedSet) {
          return makeBlankSet({
            weight: plannedSet.weight != null ? plannedSet.weight : '',
            reps: plannedSet.reps != null ? plannedSet.reps : ''
          });
        })
      }));
    });
    return {
      id: uid('session'),
      name: nameOverride || (routine ? routine.name : 'Sesión libre'),
      routineId: routine ? routine.id : null,
      startedAt: Date.now(),
      paused: false,
      pauseStartedAt: null,
      accumulatedPauseMs: 0,
      elapsedOffsetMs: 0,
      exercises: resolved,
      notes: ''
    };
  }

  function makeStreak(workouts) {
    const dates = new Set(
      (workouts || [])
        .filter(function (workout) { return workout.status !== 'active'; })
        .map(function (workout) { return toInputDate(workout.completedAt || workout.date); })
    );
    let streak = 0;
    let cursor = new Date();
    for (let i = 0; i < 365; i += 1) {
      const key = D.toISODate(cursor);
      if (dates.has(key)) {
        streak += 1;
      } else if (i > 0) {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function formatRatio(value, digits) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return '—';
    return number.toFixed(digits || 2).replace('.', ',');
  }

  function downloadText(text, filename, mimeType) {
    const blob = new Blob([String(text || '')], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    return Promise.resolve();
  }

  function normaliseSvgAttrs(attrs) {
    const result = {};
    Object.entries(attrs || {}).forEach(function (pair) {
      const key = pair[0];
      const value = pair[1];
      let reactKey = key;
      if (key === 'class') reactKey = 'className';
      else if (key === 'for') reactKey = 'htmlFor';
      else if (!key.startsWith('data-') && !key.startsWith('aria-')) {
        reactKey = key.replace(/-([a-z])/g, function (_, char) { return char.toUpperCase(); });
      }
      result[reactKey] = value;
    });
    return result;
  }

  function renderIconNode(node, key) {
    if (!Array.isArray(node)) return null;
    const tag = node[0];
    const attrs = normaliseSvgAttrs(node[1] || {});
    const children = Array.isArray(node[2]) ? node[2] : [];
    attrs.key = key;
    return React.createElement(tag, attrs, children.map(function (child, index) {
      return renderIconNode(child, 'icon-child-' + index);
    }));
  }

  function Icon(props) {
    const name = props.name || 'Circle';
    const size = props.size || 18;
    const strokeWidth = props.strokeWidth == null ? 1.8 : props.strokeWidth;
    const className = props.className || '';
    const icons = window.lucide && window.lucide.icons ? window.lucide.icons : null;
    const iconNode = icons ? (icons[name] || icons.Circle) : null;
    if (!iconNode) {
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
    }
    const root = iconNode;
    const rootAttrs = normaliseSvgAttrs(root[1] || {});
    return React.createElement('svg', Object.assign({}, rootAttrs, {
      width: size,
      height: size,
      strokeWidth: strokeWidth,
      className: className,
      'aria-hidden': props['aria-hidden'] == null ? 'true' : props['aria-hidden']
    }), (root[2] || []).map(function (child, index) {
      return renderIconNode(child, 'icon-' + name + '-' + index);
    }));
  }

  function Logo(props) {
    const compact = props.compact;
    return (
      <button
        type="button"
        onClick={props.onClick}
        className="group flex items-center gap-2.5 text-left focus-ring rounded-xl"
        aria-label="Ir al inicio de MyTrack"
      >
        <span className="relative grid h-8 w-8 place-items-center rounded-[10px] border border-white/25 bg-white text-black shadow-[0_0_0_1px_rgba(0,0,0,.7)]">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 18V6l7 8 7-8v12" />
          </svg>
        </span>
        {!compact && (
          <span className="font-display text-[19px] font-semibold tracking-[-.055em] text-white">
            MyTrack<span className="text-white/45">.</span>
          </span>
        )}
      </button>
    );
  }

  function Button({ children, variant, size, className, icon, iconRight, type, onClick, disabled, title, full }) {
    const variantClass = variant === 'secondary'
      ? 'border border-line bg-elevated text-white hover:border-white/30 hover:bg-[#191919]'
      : variant === 'ghost'
        ? 'border border-transparent bg-transparent text-[#A3A3A3] hover:bg-white/[0.06] hover:text-white'
        : variant === 'danger'
          ? 'border border-white/20 bg-transparent text-white hover:bg-white/[0.06]'
          : 'border border-white bg-white text-black hover:bg-[#E5E5E5]';
    const sizeClass = size === 'sm'
      ? 'px-3.5 py-2 text-[11px]'
      : size === 'lg'
        ? 'px-5 py-3.5 text-[13px]'
        : 'px-4 py-2.5 text-[12px]';
    return (
      <button
        type={type || 'button'}
        onClick={onClick}
        disabled={disabled}
        title={title}
        className={[
          'inline-flex items-center justify-center gap-2 rounded-xl font-semibold uppercase tracking-[.1em] transition-all duration-200 focus-ring disabled:cursor-not-allowed disabled:opacity-40 active:scale-[.98]',
          variantClass,
          sizeClass,
          full ? 'w-full' : '',
          className || ''
        ].join(' ')}
      >
        {icon && <Icon name={icon} size={size === 'sm' ? 14 : 16} strokeWidth={size === 'sm' ? 2 : 1.9} />}
        <span>{children}</span>
        {iconRight && <Icon name={iconRight} size={size === 'sm' ? 14 : 16} />}
      </button>
    );
  }

  function IconButton({ icon, label, onClick, active, size, className, disabled, type }) {
    return (
      <button
        type={type || 'button'}
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={[
          'grid h-9 w-9 shrink-0 place-items-center rounded-xl border transition focus-ring disabled:opacity-35',
          active ? 'border-white bg-white text-black' : 'border-line bg-elevated text-[#A3A3A3] hover:border-white/25 hover:text-white',
          className || ''
        ].join(' ')}
      >
        <Icon name={icon} size={size || 16} />
      </button>
    );
  }

  function Badge({ children, tone, icon, className }) {
    const styles = tone === 'solid'
      ? 'border-white bg-white text-black'
      : tone === 'dim'
        ? 'border-line bg-[#101010] text-[#8A8A8A]'
        : 'border-white/15 bg-white/[0.04] text-[#D4D4D4]';
    return (
      <span className={['inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[.13em]', styles, className || ''].join(' ')}>
        {icon && <Icon name={icon} size={11} strokeWidth={2} />}
        {children}
      </span>
    );
  }

  function Card({ children, className, as, onClick, padded }) {
    const Tag = as || 'div';
    return (
      <Tag
        onClick={onClick}
        className={[
          'rounded-2xl border border-line bg-carbon',
          padded === false ? '' : 'p-4 sm:p-5',
          className || ''
        ].join(' ')}
      >
        {children}
      </Tag>
    );
  }

  function Modal({ open, onClose, title, subtitle, children, footer, size, variant, zIndex, closeLabel }) {
    useEffect(function () {
      if (!open) return undefined;
      const previous = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      function onKeyDown(event) {
        if (event.key === 'Escape') onClose && onClose();
      }
      document.addEventListener('keydown', onKeyDown);
      return function () {
        document.body.style.overflow = previous;
        document.removeEventListener('keydown', onKeyDown);
      };
    }, [open, onClose]);

    if (!open) return null;
    const sizeClass = size === 'lg' ? 'sm:max-w-3xl' : size === 'xl' ? 'sm:max-w-5xl' : size === 'sm' ? 'sm:max-w-md' : 'sm:max-w-xl';
    const alignment = variant === 'center' ? 'items-end sm:items-center' : 'items-end sm:items-center';
    const content = (
      <div
        className={'fixed inset-0 z-[70] flex ' + alignment + ' justify-center bg-black/80 backdrop-blur-sm px-0 sm:px-5 animate-fade-in'}
        style={{ zIndex: zIndex || 70 }}
        role="presentation"
        onMouseDown={function (event) { if (event.target === event.currentTarget) onClose && onClose(); }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Diálogo'}
          className={[
            'relative flex max-h-[92dvh] w-full flex-col overflow-hidden border border-line bg-[#0D0D0D] shadow-lift animate-slide-up rounded-t-[28px] sm:rounded-[24px]',
            sizeClass
          ].join(' ')}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="min-w-0">
              {subtitle && <p className="mb-1 text-[9px] font-semibold uppercase tracking-[.2em] text-[#777]">{subtitle}</p>}
              <h2 className="font-display text-xl font-semibold tracking-[-.035em] text-white">{title}</h2>
            </div>
            <IconButton icon="X" label={closeLabel || 'Cerrar'} onClick={onClose} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            {children}
          </div>
          {footer && <div className="border-t border-line bg-[#0A0A0A] px-5 py-4 sm:px-6">{footer}</div>}
        </div>
      </div>
    );
    return ReactDOM.createPortal(content, document.body);
  }

  function Field({ label, hint, children, className, optional }) {
    return (
      <label className={['block', className || ''].join(' ')}>
        <span className="mb-2 flex items-baseline justify-between gap-3">
          <span className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#A3A3A3]">{label}</span>
          {optional && <span className="text-[9px] text-[#5C5C5C]">opcional</span>}
        </span>
        {children}
        {hint && <span className="mt-1.5 block text-[10px] leading-relaxed text-[#686868]">{hint}</span>}
      </label>
    );
  }

  const inputClass = 'w-full rounded-xl border border-line bg-[#141414] px-3.5 py-3 text-sm text-white placeholder:text-[#5C5C5C] outline-none transition focus:border-white/50 focus:bg-[#171717]';

  function TextInput(props) {
    return <input {...props} className={[inputClass, props.className || ''].join(' ')} />;
  }

  function TextArea(props) {
    return <textarea {...props} className={[inputClass, 'min-h-[100px] resize-y leading-relaxed', props.className || ''].join(' ')} />;
  }

  function Select({ children, value, onChange, className, ...props }) {
    return (
      <select value={value} onChange={onChange} className={[inputClass, 'appearance-none bg-[#141414] pr-10', className || ''].join(' ')} {...props}>
        {children}
      </select>
    );
  }

  function Toggle({ checked, onChange, label, description }) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={function () { onChange(!checked); }}
        className="flex w-full items-center justify-between gap-5 rounded-xl border border-line bg-[#111] p-3.5 text-left transition hover:border-white/20 focus-ring"
      >
        <span>
          <span className="block text-sm font-medium text-white">{label}</span>
          {description && <span className="mt-1 block text-[10px] leading-relaxed text-[#787878]">{description}</span>}
        </span>
        <span className={['relative h-6 w-11 shrink-0 rounded-full border transition', checked ? 'border-white bg-white' : 'border-line bg-[#1A1A1A]'].join(' ')}>
          <span className={['absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full transition-all', checked ? 'left-[22px] bg-black' : 'left-1 bg-[#777]'].join(' ')} />
        </span>
      </button>
    );
  }

  function Segmented({ options, value, onChange, size, className }) {
    return (
      <div className={['flex w-full gap-1 overflow-x-auto rounded-xl border border-line bg-[#0B0B0B] p-1 no-scrollbar', className || ''].join(' ')} style={{ scrollbarWidth: 'none' }}>
        {options.map(function (option) {
          const active = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              onClick={function () { onChange(option.id); }}
              className={[
                'flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 font-semibold uppercase tracking-[.1em] transition focus-ring',
                size === 'sm' ? 'py-2 text-[9px]' : 'py-2.5 text-[10px]',
                active ? 'bg-white text-black' : 'text-[#777] hover:text-white'
              ].join(' ')}
            >
              {option.icon && <Icon name={option.icon} size={12} />}
              {option.label}
            </button>
          );
        })}
      </div>
    );
  }

  function PageHeader({ tab, actions, children }) {
    const meta = PAGE_META[tab];
    return (
      <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="animate-fade-up">
          <div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[.22em] text-[#7A7A7A]">
            <span className="h-px w-7 bg-white/30" />
            {meta.eyebrow}
          </div>
          <h1 className="mt-2 font-display text-[32px] font-semibold leading-none tracking-[-.055em] text-white sm:text-[42px]">{meta.title}</h1>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-[#8F8F8F] sm:text-[13px]">{meta.description}</p>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        {children}
      </div>
    );
  }

  function SectionHeading({ eyebrow, title, action, description, className }) {
    return (
      <div className={['mb-4 flex items-end justify-between gap-4', className || ''].join(' ')}>
        <div>
          {eyebrow && <p className="mb-1 text-[9px] font-semibold uppercase tracking-[.2em] text-[#6C6C6C]">{eyebrow}</p>}
          <h2 className="font-display text-lg font-semibold tracking-[-.03em] text-white sm:text-xl">{title}</h2>
          {description && <p className="mt-1 text-[11px] leading-relaxed text-[#7E7E7E]">{description}</p>}
        </div>
        {action}
      </div>
    );
  }

  function StatTile({ label, value, suffix, icon, hint, emphasis, className }) {
    return (
      <div className={['relative overflow-hidden rounded-2xl border p-4', emphasis ? 'border-white/20 bg-[#161616]' : 'border-line bg-carbon', className || ''].join(' ')}>
        <div className="flex items-start justify-between gap-2">
          <p className="text-[9px] font-semibold uppercase tracking-[.17em] text-[#7E7E7E]">{label}</p>
          {icon && <Icon name={icon} size={14} className="text-[#6F6F6F]" />}
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-[27px] font-semibold leading-none tracking-[-.055em] text-white tabular">{value}</span>
          {suffix && <span className="text-[10px] font-medium uppercase tracking-[.08em] text-[#707070]">{suffix}</span>}
        </div>
        {hint && <p className="mt-2 text-[10px] leading-relaxed text-[#696969]">{hint}</p>}
      </div>
    );
  }

  function ProgressBar({ value, max, labelLeft, labelRight, className, height }) {
    const width = max > 0 ? clamp((Number(value) / Number(max)) * 100, 0, 100) : 0;
    return (
      <div className={className || ''}>
        {(labelLeft || labelRight) && (
          <div className="mb-1.5 flex items-center justify-between gap-3 text-[9px] uppercase tracking-[.1em] text-[#6F6F6F]">
            <span>{labelLeft}</span>
            <span>{labelRight}</span>
          </div>
        )}
        <div className={['w-full overflow-hidden rounded-full bg-[#232323]', height || 'h-1.5'].join(' ')}>
          <div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: width + '%' }} />
        </div>
      </div>
    );
  }

  function EmptyState({ icon, title, description, action }) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-[#090909] px-6 py-10 text-center">
        <div className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-[#111] text-[#A3A3A3]">
          <Icon name={icon || 'Circle'} size={20} />
        </div>
        <h3 className="mt-4 font-display text-lg font-semibold text-white">{title}</h3>
        {description && <p className="mt-1.5 max-w-sm text-[11px] leading-relaxed text-[#777]">{description}</p>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    );
  }

  function Divider({ className }) {
    return <div className={['h-px w-full bg-line', className || ''].join(' ')} />;
  }

  class ErrorBoundary extends React.Component {
    constructor(props) {
      super(props);
      this.state = { error: null };
    }
    static getDerivedStateFromError(error) {
      return { error: error };
    }
    componentDidCatch(error, info) {
      console.error('MyTrack runtime error:', error, info);
    }
    render() {
      if (this.state.error) {
        return (
          <div className="flex min-h-screen items-center justify-center bg-[#09090B] px-6 text-white">
            <div className="max-w-md text-center">
              <p className="font-display text-4xl font-semibold tracking-[-.06em]">MyTrack</p>
              <h1 className="mt-6 text-lg font-semibold">Algo interrumpió la sesión visual.</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#A3A3A3]">Tus datos siguen guardados en este navegador. Recarga la página para continuar.</p>
              <button onClick={function () { window.location.reload(); }} className="mt-6 rounded-xl bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[.12em] text-black">
                Recargar MyTrack
              </button>
              <p className="mt-5 break-words text-[10px] text-[#555]">{String(this.state.error.message || this.state.error)}</p>
            </div>
          </div>
        );
      }
      return this.props.children;
    }
  }

  function ToastItem({ toast, onDismiss }) {
    useEffect(function () {
      const timer = setTimeout(function () { onDismiss(toast.id); }, toast.duration || 3600);
      return function () { clearTimeout(timer); };
    }, [toast, onDismiss]);
    return (
      <div className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-white/15 bg-[#111] p-3.5 shadow-lift animate-slide-up">
        <span className={['mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border', toast.kind === 'error' ? 'border-white/40 bg-white/10 text-white' : 'border-line bg-[#1A1A1A] text-white'].join(' ')}>
          <Icon name={toast.icon || (toast.kind === 'error' ? 'TriangleAlert' : 'Check')} size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium leading-relaxed text-white">{toast.message}</p>
          {toast.detail && <p className="mt-0.5 text-[10px] leading-relaxed text-[#888]">{toast.detail}</p>}
        </div>
        <button type="button" onClick={function () { onDismiss(toast.id); }} className="rounded-md p-1 text-[#666] hover:text-white focus-ring" aria-label="Cerrar aviso">
          <Icon name="X" size={13} />
        </button>
      </div>
    );
  }

  function RestFloatingWidget({ rest, remaining, onPause, onResume, onDismiss }) {
    if (!rest || !rest.visible) return null;
    const progress = rest.total ? clamp(remaining / rest.total, 0, 1) : 0;
    const circumference = 2 * Math.PI * 17;
    return (
      <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+86px)] right-3.5 z-[60] flex items-center gap-3 rounded-2xl border border-white/20 bg-[#0D0D0D]/95 p-3 shadow-lift backdrop-blur-xl animate-slide-up sm:right-6">
        <div className="relative h-11 w-11">
          <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
            <circle cx="22" cy="22" r="17" fill="none" stroke="#2A2A2A" strokeWidth="2.5" />
            <circle cx="22" cy="22" r="17" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} />
          </svg>
          <div className="absolute inset-0 grid place-items-center font-display text-[11px] font-semibold tabular">{rest.done ? 'OK' : formatStopwatch(remaining).slice(3)}</div>
        </div>
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase tracking-[.15em] text-[#7A7A7A]">{rest.done ? 'Descanso completo' : 'Descanso'}</p>
          <p className="font-display text-sm font-semibold text-white tabular">{rest.done ? 'Vuelve a la barra' : formatStopwatch(remaining)}</p>
        </div>
        {!rest.done && (
          <button type="button" onClick={rest.paused ? onResume : onPause} className="grid h-8 w-8 place-items-center rounded-lg border border-line text-white hover:bg-white/5" aria-label={rest.paused ? 'Reanudar descanso' : 'Pausar descanso'}>
            <Icon name={rest.paused ? 'Play' : 'Pause'} size={13} />
          </button>
        )}
        <button type="button" onClick={onDismiss} className="grid h-8 w-8 place-items-center rounded-lg border border-line text-[#777] hover:text-white" aria-label="Cerrar descanso">
          <Icon name="X" size={13} />
        </button>
      </div>
    );
  }

  function AuthGate({ onAuthenticated }) {
    const [mode, setMode] = useState('login');
    const [showPassword, setShowPassword] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [loginForm, setLoginForm] = useState({ identifier: '', password: '' });
    const [registerForm, setRegisterForm] = useState({
      name: '',
      identifier: '',
      password: '',
      confirm: '',
      age: '28',
      sex: 'masculino',
      weight: '75',
      height: '175',
      level: 'intermedio',
      goal: 'recomposicion'
    });
    const accountCount = getStoredUsers().length;

    function switchMode(nextMode) {
      if (busy || nextMode === mode) return;
      setMode(nextMode);
      setError('');
      setShowPassword(false);
    }

    function updateLogin(key, value) {
      setLoginForm(function (prev) { return Object.assign({}, prev, { [key]: value }); });
    }

    function updateRegister(key, value) {
      setRegisterForm(function (prev) { return Object.assign({}, prev, { [key]: value }); });
    }

    function finishAuthentication(session) {
      persistSession(session);
      onAuthenticated(session);
    }

    async function submitLogin(event) {
      event.preventDefault();
      if (busy) return;
      const identifier = loginForm.identifier.trim();
      const password = loginForm.password;
      if (!identifier || !password) {
        setError('Escribe tu usuario o correo y tu contraseña.');
        return;
      }
      setBusy(true);
      setError('');
      try {
        const users = getStoredUsers();
        const key = identifier.toLowerCase();
        const user = users.find(function (item) {
          return String(item.identifierKey || item.identifier || '').toLowerCase() === key;
        });
        if (!user) throw new Error('No encontramos una cuenta local con ese usuario o correo.');
        const digest = await hashPassword(password, user.salt);
        if (digest !== user.passwordHash) throw new Error('La contraseña no coincide. Inténtalo de nuevo.');
        const nextUsers = users.map(function (item) {
          return item.id === user.id ? Object.assign({}, item, { lastLoginAt: Date.now() }) : item;
        });
        saveStoredUsers(nextUsers);
        finishAuthentication({
          id: user.id,
          type: 'account',
          name: user.name,
          identifier: user.identifier,
          createdAt: user.createdAt
        });
      } catch (submitError) {
        setError(submitError.message || 'No se pudo iniciar sesión.');
        setBusy(false);
      }
    }

    async function submitRegister(event) {
      event.preventDefault();
      if (busy) return;
      const name = registerForm.name.trim();
      const identifier = registerForm.identifier.trim();
      const password = registerForm.password;
      const age = Number(registerForm.age);
      const weight = Number(registerForm.weight);
      const height = Number(registerForm.height);
      if (name.length < 2) { setError('Escribe tu nombre completo.'); return; }
      if (identifier.length < 3) { setError('El usuario o correo debe tener al menos 3 caracteres.'); return; }
      if (password.length < 6) { setError('La contraseña debe tener al menos 6 caracteres.'); return; }
      if (password !== registerForm.confirm) { setError('Las contraseñas no coinciden.'); return; }
      if (!Number.isFinite(age) || age < 13 || age > 100) { setError('La edad debe estar entre 13 y 100 años.'); return; }
      if (!Number.isFinite(weight) || weight < 25 || weight > 400) { setError('El peso debe estar entre 25 y 400 kg.'); return; }
      if (!Number.isFinite(height) || height < 100 || height > 250) { setError('La altura debe estar entre 100 y 250 cm.'); return; }
      setBusy(true);
      setError('');
      try {
        const users = getStoredUsers();
        const identifierKey = identifier.toLowerCase();
        if (users.some(function (item) { return String(item.identifierKey || item.identifier || '').toLowerCase() === identifierKey; })) {
          throw new Error('Ese usuario o correo ya está registrado en este navegador.');
        }
        const salt = createSalt();
        const passwordHash = await hashPassword(password, salt);
        const profile = {
          name: name,
          age: age,
          sex: registerForm.sex,
          weight: weight,
          height: height,
          level: registerForm.level,
          goal: registerForm.goal,
          activity: 'moderado',
          trainingDays: 4,
          proteinTarget: 2.0
        };
        const user = {
          id: uid('user'),
          name: name,
          identifier: identifier,
          identifierKey: identifierKey,
          salt: salt,
          passwordHash: passwordHash,
          createdAt: Date.now(),
          lastLoginAt: Date.now(),
          profile: profile
        };
        saveStoredUsers(users.concat(user));
        const state = D.createAccountState(profile);
        state.meta.storageKey = getUserDataKey(user.id);
        if (!writeStorageJson(getUserDataKey(user.id), state)) {
          throw new Error('La cuenta se creó, pero no se pudo guardar su espacio de datos.');
        }
        finishAuthentication({
          id: user.id,
          type: 'account',
          name: user.name,
          identifier: user.identifier,
          createdAt: user.createdAt
        });
      } catch (submitError) {
        setError(submitError.message || 'No se pudo crear la cuenta.');
        setBusy(false);
      }
    }

    function enterDemo() {
      if (busy) return;
      setBusy(true);
      setError('');
      try {
        const session = { id: GUEST_USER_ID, type: 'guest', name: 'Invitado', identifier: 'demo local' };
        finishAuthentication(session);
      } catch (demoError) {
        setError(demoError.message || 'No se pudo abrir la demo.');
        setBusy(false);
      }
    }

    return (
      <div className="relative min-h-screen overflow-hidden bg-[#09090B] text-white">
        <div className="pointer-events-none absolute inset-0 grid-surface opacity-40" />
        <div className="pointer-events-none absolute -left-32 top-0 h-[520px] w-[520px] rounded-full bg-white/[0.045] blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 hidden select-none font-display text-[340px] font-bold leading-none tracking-[-.1em] text-transparent lg:block" style={{ WebkitTextStroke: '1px rgba(255,255,255,.06)' }}>MT</div>

        <main className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
          <div className="flex items-center justify-between gap-4">
            <Logo />
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-line bg-[#0C0C0C] px-3 py-1.5 text-[8px] font-semibold uppercase tracking-[.14em] text-[#8A8A8A] sm:inline-flex">
                <Icon name="ShieldCheck" size={11} /> Local-first
              </span>
              <span className="rounded-full border border-line bg-[#0C0C0C] px-3 py-1.5 text-[8px] font-semibold uppercase tracking-[.14em] text-[#8A8A8A]">
                v{D.APP_VERSION}
              </span>
            </div>
          </div>

          <div className="mt-10 grid items-start gap-10 lg:mt-14 lg:grid-cols-[1.02fr_.98fr] lg:gap-12">
            <section className="animate-fade-up lg:sticky lg:top-14">
              <div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[.22em] text-[#7A7A7A]">
                <span className="h-px w-8 bg-white/30" />
                Entrenamiento con identidad
              </div>
              <h1 className="mt-5 max-w-[560px] font-display text-[46px] font-semibold leading-[.92] tracking-[-.065em] sm:text-[60px]">
                Tus datos.<br />
                <span className="text-[#6E6E6E]">Tu espacio.</span><br />
                Tu progreso.
              </h1>
              <p className="mt-5 max-w-md text-[12px] leading-relaxed text-[#909090] sm:text-[13px]">
                MyTrack guarda cada cuenta y su historial únicamente en este navegador. Sin servidores, sin rastreo y sin mezclar perfiles.
              </p>

              <div className="mt-8 grid max-w-md gap-2.5">
                {[
                  { icon: 'Users', title: 'Cuentas separadas', text: 'Registra, entra y cierra sesión sin compartir datos entre perfiles.' },
                  { icon: 'LockKeyhole', title: 'Contraseña local', text: 'Se guarda como hash con sal. La app nunca envía credenciales.' },
                  { icon: 'WifiOff', title: 'Funciona offline', text: 'La PWA, los motores IA locales y tus datos viven en el dispositivo.' }
                ].map(function (item) {
                  return (
                    <div key={item.title} className="flex items-start gap-3 rounded-xl border border-line/80 bg-[#0B0B0B]/80 p-3.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-[#141414] text-[#C4C4C4]">
                        <Icon name={item.icon} size={14} />
                      </span>
                      <div>
                        <p className="text-[11px] font-semibold text-white">{item.title}</p>
                        <p className="mt-1 text-[10px] leading-relaxed text-[#757575]">{item.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[9px] uppercase tracking-[.13em] text-[#8A8A8A]">
                <span className="flex items-center gap-1.5"><Icon name="Database" size={11} /> {accountCount} {accountCount === 1 ? 'cuenta local' : 'cuentas locales'}</span>
                <span className="flex items-center gap-1.5"><Icon name="CloudOff" size={11} /> 0 servidores</span>
                <span className="flex items-center gap-1.5"><Icon name="Fingerprint" size={11} /> sesión persistente</span>
              </div>
            </section>

            <Card padded={false} className="animate-scale-in overflow-hidden border-white/15 bg-[#0A0A0A] shadow-lift">
              <div className="grid grid-cols-2 gap-1 border-b border-line bg-[#080808] p-1.5" role="tablist" aria-label="Acceso a MyTrack">
                {[
                  { id: 'login', label: 'Iniciar sesión', icon: 'LogIn' },
                  { id: 'register', label: 'Crear cuenta', icon: 'UserPlus' }
                ].map(function (item) {
                  const active = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={function () { switchMode(item.id); }}
                      className={['flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-[10px] font-semibold uppercase tracking-[.1em] transition focus-ring', active ? 'bg-white text-black' : 'text-[#8A8A8A] hover:text-white'].join(' ')}
                    >
                      <Icon name={item.icon} size={13} /> {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[.2em] text-[#8A8A8A]">{mode === 'login' ? 'Bienvenido de vuelta' : 'Primer paso'}</p>
                    <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-[-.04em]">{mode === 'login' ? 'Entra en tu espacio' : 'Crea tu cuenta local'}</h2>
                  </div>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-[#141414] text-[#A3A3A3]">
                    <Icon name={mode === 'login' ? 'KeyRound' : 'BadgePlus'} size={16} />
                  </span>
                </div>

                {error && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/25 bg-[#161616] p-3" role="alert">
                    <Icon name="TriangleAlert" size={14} className="mt-0.5 shrink-0 text-white" />
                    <p className="text-[10px] leading-relaxed text-[#D4D4D4]">{error}</p>
                  </div>
                )}

                {mode === 'login' ? (
                  <form onSubmit={submitLogin} className="mt-5 space-y-3.5" noValidate>
                    <Field label="Usuario o correo">
                      <TextInput
                        value={loginForm.identifier}
                        onChange={function (event) { updateLogin('identifier', event.target.value); }}
                        placeholder="mateo o mateo@correo.com"
                        autoComplete="username"
                        spellCheck="false"
                        autoFocus
                      />
                    </Field>
                    <Field label="Contraseña">
                      <div className="flex gap-2">
                        <TextInput
                          type={showPassword ? 'text' : 'password'}
                          value={loginForm.password}
                          onChange={function (event) { updateLogin('password', event.target.value); }}
                          placeholder="Tu contraseña local"
                          autoComplete="current-password"
                        />
                        <IconButton icon={showPassword ? 'EyeOff' : 'Eye'} label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={function () { setShowPassword(!showPassword); }} />
                      </div>
                    </Field>
                    <Button type="submit" full size="lg" icon={busy ? 'LoaderCircle' : 'LogIn'} disabled={busy}>
                      {busy ? 'Verificando…' : 'Entrar en MyTrack'}
                    </Button>
                    <p className="text-center text-[9px] leading-relaxed text-[#8A8A8A]">
                      {accountCount ? 'Las cuentas y contraseñas solo existen en este navegador.' : 'Aún no hay cuentas locales. Crea la primera o explora la demo.'}
                    </p>
                  </form>
                ) : (
                  <form onSubmit={submitRegister} className="mt-5 space-y-3.5" noValidate>
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Field label="Nombre completo" className="sm:col-span-2">
                        <TextInput value={registerForm.name} onChange={function (event) { updateRegister('name', event.target.value); }} placeholder="Nombre y apellido" autoComplete="name" maxLength={48} autoFocus />
                      </Field>
                      <Field label="Usuario o correo" className="sm:col-span-2">
                        <TextInput value={registerForm.identifier} onChange={function (event) { updateRegister('identifier', event.target.value); }} placeholder="usuario o correo" autoComplete="username" spellCheck="false" maxLength={80} />
                      </Field>
                      <Field label="Contraseña" hint="Mínimo 6 caracteres.">
                        <TextInput type={showPassword ? 'text' : 'password'} value={registerForm.password} onChange={function (event) { updateRegister('password', event.target.value); }} placeholder="••••••" autoComplete="new-password" />
                      </Field>
                      <Field label="Repetir contraseña">
                        <TextInput type={showPassword ? 'text' : 'password'} value={registerForm.confirm} onChange={function (event) { updateRegister('confirm', event.target.value); }} placeholder="••••••" autoComplete="new-password" />
                      </Field>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <Field label="Edad">
                        <TextInput type="number" inputMode="numeric" min="13" max="100" value={registerForm.age} onChange={function (event) { updateRegister('age', event.target.value); }} />
                      </Field>
                      <Field label="Peso kg">
                        <TextInput type="number" inputMode="decimal" min="25" max="400" step="0.1" value={registerForm.weight} onChange={function (event) { updateRegister('weight', event.target.value); }} />
                      </Field>
                      <Field label="Altura cm">
                        <TextInput type="number" inputMode="numeric" min="100" max="250" value={registerForm.height} onChange={function (event) { updateRegister('height', event.target.value); }} />
                      </Field>
                    </div>
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Field label="Sexo">
                        <Select value={registerForm.sex} onChange={function (event) { updateRegister('sex', event.target.value); }}>
                          <option value="masculino">Masculino</option>
                          <option value="femenino">Femenino</option>
                        </Select>
                      </Field>
                      <Field label="Experiencia">
                        <Select value={registerForm.level} onChange={function (event) { updateRegister('level', event.target.value); }}>
                          {D.EXPERIENCE_LEVELS.map(function (level) { return <option key={level.id} value={level.id}>{level.label}</option>; })}
                        </Select>
                      </Field>
                      <Field label="Objetivo principal" className="sm:col-span-2">
                        <Select value={registerForm.goal} onChange={function (event) { updateRegister('goal', event.target.value); }}>
                          {D.GOALS.map(function (goal) { return <option key={goal.id} value={goal.id}>{goal.label}</option>; })}
                        </Select>
                      </Field>
                    </div>
                    <Button type="submit" full size="lg" icon={busy ? 'LoaderCircle' : 'UserPlus'} disabled={busy}>
                      {busy ? 'Creando cuenta…' : 'Crear mi cuenta'}
                    </Button>
                    <p className="text-[9px] leading-relaxed text-[#8A8A8A]">
                      Se creará un espacio privado en localStorage y una medición inicial. No se envía nada a internet.
                    </p>
                  </form>
                )}

                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-line" />
                  <span className="text-[8px] font-semibold uppercase tracking-[.16em] text-[#8A8A8A]">o prueba sin cuenta</span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                <button
                  type="button"
                  onClick={enterDemo}
                  disabled={busy}
                  className="group flex w-full items-center gap-3 rounded-xl border border-line bg-[#0D0D0D] p-3.5 text-left transition hover:border-white/30 hover:bg-[#121212] focus-ring disabled:opacity-40"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-[#161616] text-[#C4C4C4]"><Icon name="Sparkles" size={16} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-semibold text-white">Entrar como invitado (demo)</span>
                    <span className="mt-0.5 block text-[9px] leading-relaxed text-[#8A8A8A]">Perfil Mateo + 3 sesiones y 2 mediciones de ejemplo.</span>
                  </span>
                  <Icon name="ArrowRight" size={15} className="shrink-0 text-[#555] transition group-hover:translate-x-0.5 group-hover:text-white" />
                </button>

                <div className="mt-5 flex items-start gap-2 rounded-xl border border-dashed border-[#2E2E2E] bg-[#080808] p-3">
                  <Icon name="Info" size={12} className="mt-0.5 shrink-0 text-[#8A8A8A]" />
                  <p className="text-[9px] leading-relaxed text-[#8A8A8A]">
                    Este acceso es local y no sustituye la seguridad de una cuenta en la nube. Si borras los datos del navegador, las cuentas y el historial se pierden. Exporta un JSON periódicamente.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  function Root() {
    const [session, setSession] = useState(function () {
      return readStoredSession(getStoredUsers());
    });
    const [sessionNonce, setSessionNonce] = useState(0);

    useEffect(function () {
      window.__MYTRACK_READY__ = true;
      if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol)) return undefined;
      function registerServiceWorker() {
        navigator.serviceWorker.register('./sw.js').catch(function (error) {
          console.warn('Service worker no registrado:', error);
        });
      }
      if (document.readyState === 'complete') {
        registerServiceWorker();
        return undefined;
      }
      window.addEventListener('load', registerServiceWorker, { once: true });
      return function () { window.removeEventListener('load', registerServiceWorker); };
    }, []);

    const handleAuthenticated = useCallback(function (nextSession) {
      setSession(nextSession);
      setSessionNonce(function (value) { return value + 1; });
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, []);

    const handleLogout = useCallback(function () {
      persistSession(null);
      setSession(null);
      setSessionNonce(function (value) { return value + 1; });
      window.history.replaceState(null, '', '#entrenar');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, []);

    if (!session) return <AuthGate onAuthenticated={handleAuthenticated} />;
    return (
      <App
        key={session.type + '-' + session.id + '-' + sessionNonce}
        session={session}
        onLogout={handleLogout}
      />
    );
  }

  function App({ session, onLogout }) {
    const [db, setDb] = useState(function () { return loadDbForSession(session); });
    const [tab, setTab] = useState(getInitialTab);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [toasts, setToasts] = useState([]);
    const [online, setOnline] = useState(navigator.onLine);
    const [installPrompt, setInstallPrompt] = useState(null);
    const [standalone, setStandalone] = useState(false);
    const [nowTick, setNowTick] = useState(Date.now());
    const [rest, setRest] = useState(null);
    const [demoDismissed, setDemoDismissed] = useState(function () {
      try { return window.localStorage.getItem('mytrack.demoNoticeDismissed') === '1'; } catch (error) { return false; }
    });
    const audioContextRef = useRef(null);
    const installEventRef = useRef(null);
    const saveErrorRef = useRef(false);
    const headerImportRef = useRef(null);

    const toast = useCallback(function (message, options) {
      const item = Object.assign({
        id: uid('toast'),
        message: message,
        kind: 'success',
        duration: 3600
      }, options || {});
      setToasts(function (prev) { return prev.concat(item).slice(-4); });
    }, []);

    const dismissToast = useCallback(function (id) {
      setToasts(function (prev) { return prev.filter(function (item) { return item.id !== id; }); });
    }, []);

    const updateDb = useCallback(function (updater) {
      setDb(function (prev) {
        const next = typeof updater === 'function' ? updater(prev) : Object.assign({}, prev, updater);
        return Object.assign({}, next, {
          meta: Object.assign({}, next.meta, { updatedAt: Date.now(), version: D.APP_VERSION })
        });
      });
    }, []);

    useEffect(function () {
      try {
        window.localStorage.setItem(getUserDataKey(session.id), JSON.stringify(db));
        window.__MYTRACK_READY__ = true;
      } catch (error) {
        if (!saveErrorRef.current) {
          saveErrorRef.current = true;
          toast('No se pudo guardar en este navegador.', { kind: 'error', detail: 'Revisa el espacio de almacenamiento o el modo privado.' });
        }
      }
    }, [db, toast, session.id]);

    useEffect(function () {
      function handleHash() {
        const next = String(window.location.hash || '').replace('#', '');
        if (NAV_ITEMS.some(function (item) { return item.id === next; })) {
          setTab(next);
        }
      }
      window.addEventListener('hashchange', handleHash);
      if (!window.location.hash) {
        window.history.replaceState(null, '', '#entrenar');
      }
      return function () { window.removeEventListener('hashchange', handleHash); };
    }, []);

    useEffect(function () {
      function handleOnline() { setOnline(true); }
      function handleOffline() { setOnline(false); }
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return function () {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }, []);

    useEffect(function () {
      function handleBeforeInstall(event) {
        event.preventDefault();
        installEventRef.current = event;
        setInstallPrompt(event);
      }
      function handleInstalled() {
        setInstallPrompt(null);
        setStandalone(true);
        toast('MyTrack quedó instalado en tu dispositivo.', { icon: 'Download' });
      }
      window.addEventListener('beforeinstallprompt', handleBeforeInstall);
      window.addEventListener('appinstalled', handleInstalled);
      const media = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
      setStandalone(Boolean(media && media.matches) || Boolean(window.navigator.standalone));
      return function () {
        window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
        window.removeEventListener('appinstalled', handleInstalled);
      };
    }, [toast]);

    useEffect(function () {
      if (!db.activeSession && rest) {
        setRest(null);
      }
    }, [db.activeSession, rest]);

    useEffect(function () {
      if (!rest || !rest.endAt) return undefined;
      const interval = setInterval(function () { setNowTick(Date.now()); }, 500);
      return function () { clearInterval(interval); };
    }, [rest && rest.endAt]);

    useEffect(function () {
      if (!rest || !rest.endAt) return;
      const remaining = Math.max(0, Math.ceil((rest.endAt - Date.now()) / 1000));
      if (remaining <= 0 && !rest.done) {
        setRest(function (prev) {
          if (!prev) return prev;
          return Object.assign({}, prev, { endAt: null, remaining: 0, paused: false, done: true, visible: true });
        });
        if (db.settings.sound) playRestChime(audioContextRef);
        if (navigator.vibrate) navigator.vibrate([80, 50, 120]);
        toast('Descanso terminado. Vuelve a la serie.', { icon: 'Timer', duration: 4500 });
      }
    }, [rest, nowTick, db.settings.sound, toast]);

    const restRemaining = rest
      ? rest.endAt
        ? Math.max(0, Math.ceil((rest.endAt - nowTick) / 1000))
        : Math.max(0, Number(rest.remaining) || 0)
      : 0;

    const startRest = useCallback(function (seconds, detail) {
      const duration = clamp(seconds || 90, 10, 900);
      ensureAudio(audioContextRef);
      setNowTick(Date.now());
      setRest({
        total: duration,
        endAt: Date.now() + duration * 1000,
        remaining: duration,
        paused: false,
        visible: true,
        done: false,
        detail: detail || ''
      });
    }, []);

    const pauseRest = useCallback(function () {
      setRest(function (prev) {
        if (!prev || !prev.endAt) return prev;
        const remaining = Math.max(0, Math.ceil((prev.endAt - Date.now()) / 1000));
        return Object.assign({}, prev, { endAt: null, remaining: remaining, paused: true });
      });
    }, []);

    const resumeRest = useCallback(function () {
      setRest(function (prev) {
        if (!prev || prev.done) return prev;
        return Object.assign({}, prev, {
          endAt: Date.now() + (Number(prev.remaining) || 0) * 1000,
          paused: false,
          visible: true
        });
      });
    }, []);

    const dismissRest = useCallback(function () {
      setRest(null);
    }, []);

    const navigate = useCallback(function (nextTab) {
      if (!NAV_ITEMS.some(function (item) { return item.id === nextTab; })) return;
      setTab(nextTab);
      if (window.location.hash !== '#' + nextTab) {
        window.history.pushState(null, '', '#' + nextTab);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, []);

    const dismissDemo = useCallback(function () {
      setDemoDismissed(true);
      try { window.localStorage.setItem('mytrack.demoNoticeDismissed', '1'); } catch (error) {}
    }, []);

    const importBackup = useCallback(function (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (!D.validateImportedState(parsed)) throw new Error('El archivo no tiene la estructura de MyTrack.');
        const next = normaliseDb(parsed);
        next.meta.storageKey = getUserDataKey(session.id);
        setDb(next);
        setSettingsOpen(false);
        setTab('entrenar');
        window.history.pushState(null, '', '#entrenar');
        toast('Backup importado correctamente.', { detail: 'Perfil, sesiones y medidas restaurados en tu cuenta actual.' });
      } catch (error) {
        toast('No se pudo importar el backup.', { kind: 'error', detail: error.message });
      }
    }, [toast, session.id]);

    const exportBackup = useCallback(function () {
      const data = Object.assign({}, db, {
        meta: Object.assign({}, db.meta, {
          exportedAt: new Date().toISOString(),
          exportedBy: db.profile.name || session.name,
          accountType: session.type,
          storageKey: getUserDataKey(session.id)
        })
      });
      const safeName = String(db.profile.name || 'mytrack').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mytrack';
      downloadJson(data, 'mytrack-' + safeName + '-' + D.toISODate(new Date()) + '.json');
      toast('Backup exportado.', { detail: 'Guarda el archivo en un lugar seguro.' });
    }, [db, toast, session]);

    const importFromHeader = useCallback(function (event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        importBackup(String(reader.result || ''));
        event.target.value = '';
      };
      reader.onerror = function () {
        toast('No se pudo leer el archivo.', { kind: 'error' });
        event.target.value = '';
      };
      reader.readAsText(file);
    }, [importBackup, toast]);

    function saveProfile(profile) {
      updateDb(function (prev) {
        return Object.assign({}, prev, {
          profile: Object.assign({}, prev.profile, profile),
          meta: Object.assign({}, prev.meta, { isDemo: false })
        });
      });
      try {
        updateStoredAccountProfile(session, profile);
      } catch (error) {
        toast('El perfil se guardó, pero no se pudo actualizar el registro de la cuenta.', { kind: 'error', detail: error.message });
      }
      setProfileOpen(false);
      toast('Perfil actualizado.', { detail: 'Los estándares y la calculadora ya usan tus datos.' });
    }

    function saveSettings(settings) {
      updateDb(function (prev) {
        return Object.assign({}, prev, { settings: Object.assign({}, prev.settings, settings) });
      });
      setSettingsOpen(false);
      toast('Ajustes guardados.');
    }

    async function installApp() {
      const event = installEventRef.current || installPrompt;
      if (!event || !event.prompt) {
        toast('Instalación manual disponible.', {
          detail: 'En Chrome usa el menú ⋮ → Instalar app. En iPhone: Compartir → Añadir a pantalla de inicio.',
          icon: 'Download'
        });
        return;
      }
      event.prompt();
      const choice = await event.userChoice;
      if (choice && choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    }

    function resetData() {
      const isGuest = session.type === 'guest';
      const message = isGuest
        ? '¿Restaurar el perfil y los datos de ejemplo? Se reemplazarán los datos de la sesión invitada.'
        : '¿Restablecer tu cuenta? Se borrarán entrenos, medidas, rutinas personalizadas, plan nutricional e informes. Tu perfil de acceso se conserva.';
      const confirmed = window.confirm(message);
      if (!confirmed) return;
      const next = isGuest ? D.createSeedState() : D.createAccountState(db.profile);
      next.meta.storageKey = getUserDataKey(session.id);
      setDb(next);
      setSettingsOpen(false);
      setTab('entrenar');
      window.history.pushState(null, '', '#entrenar');
      if (isGuest) setDemoDismissed(false);
      toast(isGuest ? 'Datos de ejemplo restaurados.' : 'Cuenta restablecida.', {
        detail: isGuest ? undefined : 'Tu perfil de acceso se mantiene intacto.'
      });
    }

    function logout() {
      setRest(null);
      setSettingsOpen(false);
      setProfileOpen(false);
      onLogout();
    }

    const activeRestSession = rest && rest.visible && !(db.activeSession && tab === 'entrenar');

    return (
      <div className="min-h-screen bg-[#09090B] text-white">
        <header className="fixed inset-x-0 top-0 z-40 border-b border-white/[0.07] bg-[#09090B]/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-4">
              <Logo onClick={function () { navigate('entrenar'); }} />
              <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Secciones de escritorio">
                {NAV_ITEMS.map(function (item) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={function () { navigate(item.id); }}
                      aria-current={tab === item.id ? 'page' : undefined}
                      className={['rounded-lg px-2.5 py-2 text-[9px] font-semibold uppercase tracking-[.1em] transition focus-ring', tab === item.id ? 'bg-white/[0.08] text-white' : 'text-[#666] hover:text-[#D4D4D4]'].join(' ')}
                    >
                      {item.short}
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {!online && (
                <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[8px] uppercase tracking-[.12em] text-[#999] sm:inline-flex">
                  <Icon name="WifiOff" size={10} />
                  Offline
                </span>
              )}
              <button
                type="button"
                onClick={function () { setProfileOpen(true); }}
                className="flex min-w-0 items-center gap-2 rounded-full border border-line bg-[#101010] py-1 pl-1 pr-1 transition hover:border-white/25 focus-ring sm:pr-2.5"
                title="Editar perfil"
              >
                <span className="relative grid h-8 w-8 place-items-center rounded-full bg-white text-[11px] font-bold text-black">
                  {safeInitial(db.profile.name)}
                  {session.type === 'guest' && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-black bg-[#6F6F6F]" />}
                </span>
                <span className="hidden min-w-0 text-left sm:block">
                  <span className="block max-w-[110px] truncate text-[10px] font-semibold leading-none text-white">{db.profile.name}</span>
                  <span className="mt-1 block text-[7px] uppercase tracking-[.1em] leading-none text-[#777]">{session.type === 'guest' ? 'Invitado · demo' : 'Cuenta local'}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={exportBackup}
                title="Exportar JSON"
                aria-label="Exportar JSON"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-elevated px-2 text-[9px] font-semibold uppercase tracking-[.08em] text-[#B8B8B8] transition hover:border-white/25 hover:text-white focus-ring sm:px-2.5"
              >
                <Icon name="Download" size={13} />
                <span className="hidden md:inline">Exportar</span>
              </button>
              <button
                type="button"
                onClick={function () { if (headerImportRef.current) headerImportRef.current.click(); }}
                title="Importar JSON"
                aria-label="Importar JSON"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-elevated px-2 text-[9px] font-semibold uppercase tracking-[.08em] text-[#B8B8B8] transition hover:border-white/25 hover:text-white focus-ring sm:px-2.5"
              >
                <Icon name="Upload" size={13} />
                <span className="hidden md:inline">Importar</span>
              </button>
              <button
                type="button"
                onClick={logout}
                title={'Cerrar sesión' + (session.type === 'guest' ? ' de invitado' : '')}
                aria-label="Cerrar sesión"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/20 bg-transparent px-2 text-[9px] font-semibold uppercase tracking-[.08em] text-white transition hover:bg-white hover:text-black focus-ring sm:px-2.5"
              >
                <Icon name="LogOut" size={13} />
                <span className="hidden md:inline">Salir</span>
              </button>
              <IconButton icon="Settings" label="Ajustes" onClick={function () { setSettingsOpen(true); }} />
              <input ref={headerImportRef} type="file" accept="application/json,.json" className="hidden" onChange={importFromHeader} aria-label="Importar archivo JSON de MyTrack" />
            </div>
          </div>
        </header>

        <main key={tab} className="mx-auto min-h-[calc(100vh-64px)] max-w-5xl px-4 pb-32 pt-24 animate-fade-in sm:px-6 sm:pt-28">
          {tab === 'entrenar' && (
            <TrainPage
              db={db}
              updateDb={updateDb}
              toast={toast}
              navigate={navigate}
              openProfile={function () { setProfileOpen(true); }}
              demoDismissed={demoDismissed}
              dismissDemo={dismissDemo}
              rest={rest}
              restRemaining={restRemaining}
              startRest={startRest}
              pauseRest={pauseRest}
              resumeRest={resumeRest}
              dismissRest={dismissRest}
            />
          )}
          {tab === 'cuerpo' && <BodyPage db={db} navigate={navigate} openProfile={function () { setProfileOpen(true); }} />}
          {tab === 'progreso' && <ProgressPage db={db} updateDb={updateDb} toast={toast} />}
          {tab === 'nutricion' && <NutritionPage db={db} updateDb={updateDb} toast={toast} navigate={navigate} />}
          {tab === 'coaches' && (
            <CoachesPage
              db={db}
              updateDb={updateDb}
              toast={toast}
              navigate={navigate}
              openSettings={function () { setSettingsOpen(true); }}
            />
          )}
        </main>

        <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-6 xl:hidden" aria-label="Navegación principal">
          <div className="pointer-events-auto mx-auto grid max-w-2xl grid-cols-5 gap-1 rounded-[20px] border border-white/10 bg-[#080808]/95 p-1.5 shadow-[0_-15px_50px_rgba(0,0,0,.8)] backdrop-blur-xl">
            {NAV_ITEMS.map(function (item) {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={function () { navigate(item.id); }}
                  aria-current={active ? 'page' : undefined}
                  className={[
                    'group relative flex min-h-[50px] min-w-0 flex-col items-center justify-center gap-1 rounded-[14px] px-1 py-1.5 transition focus-ring',
                    active ? 'bg-white text-black' : 'text-[#7B7B7B] hover:bg-white/[0.05] hover:text-white'
                  ].join(' ')}
                >
                  <Icon name={item.icon} size={17} strokeWidth={active ? 2.1 : 1.8} />
                  <span className="max-w-full text-center text-[8px] font-semibold uppercase leading-[1.15] tracking-[.07em] sm:text-[9px]">
                    {item.short}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {activeRestSession && (
          <RestFloatingWidget
            rest={rest}
            remaining={restRemaining}
            onPause={pauseRest}
            onResume={resumeRest}
            onDismiss={dismissRest}
          />
        )}

        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+86px)] z-[80] flex flex-col items-end gap-2 px-4 sm:px-6">
          {toasts.map(function (item) {
            return <ToastItem key={item.id} toast={item} onDismiss={dismissToast} />;
          })}
        </div>

        <ProfileModal open={profileOpen} onClose={function () { setProfileOpen(false); }} db={db} onSave={saveProfile} />
        <SettingsModal
          open={settingsOpen}
          onClose={function () { setSettingsOpen(false); }}
          db={db}
          session={session}
          online={online}
          standalone={standalone}
          installAvailable={Boolean(installPrompt)}
          onInstall={installApp}
          onSave={saveSettings}
          onExport={exportBackup}
          onImport={importBackup}
          onReset={resetData}
          onLogout={logout}
          toast={toast}
        />
      </div>
    );
  }

  // El resto de la aplicación se define a continuación.

  function ensureAudio(contextRef) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!contextRef.current) {
      try { contextRef.current = new AudioCtor(); } catch (error) { return null; }
    }
    if (contextRef.current.state === 'suspended') {
      contextRef.current.resume().catch(function () {});
    }
    return contextRef.current;
  }

  function playRestChime(contextRef) {
    const context = ensureAudio(contextRef);
    if (!context) return;
    const now = context.currentTime;
    [0, 0.18].forEach(function (offset, index) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(index === 0 ? 740 : 880, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.055, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + 0.18);
    });
  }

  function TrainPage(props) {
    const { db, updateDb, toast, navigate, openProfile, demoDismissed, dismissDemo } = props;
    const [view, setView] = useState('home');
    const [startOpen, setStartOpen] = useState(false);
    const [selectedSession, setSelectedSession] = useState(null);
    const [routineEditor, setRoutineEditor] = useState(null);
    const [routineEditorOpen, setRoutineEditorOpen] = useState(false);
    const allExercises = useMemo(function () { return resolveExercises(db); }, [db.customExercises]);
    const summary = useMemo(function () { return D.getWeeklySummary(db.workouts, 7); }, [db.workouts]);
    const volumeMap = useMemo(function () { return D.getWeeklyMuscleVolume(db.workouts, 7); }, [db.workouts]);
    const recentWorkouts = useMemo(function () { return D.getRecentWorkouts(db.workouts, 30); }, [db.workouts]);
    const latestMeasurement = useMemo(function () { return D.getLatestMeasurement(db.measurements); }, [db.measurements]);

    if (db.activeSession) {
      return (
        <ActiveSession
          db={db}
          updateDb={updateDb}
          toast={toast}
          navigate={navigate}
          allExercises={allExercises}
          rest={props.rest}
          restRemaining={props.restRemaining}
          startRest={props.startRest}
          pauseRest={props.pauseRest}
          resumeRest={props.resumeRest}
          dismissRest={props.dismissRest}
        />
      );
    }

    function startSessionFromRoutine(routine, sessionName) {
      const session = makeSessionFromRoutine(routine, allExercises, sessionName);
      updateDb(function (prev) {
        return Object.assign({}, prev, { activeSession: session });
      });
      setStartOpen(false);
      toast(routine ? 'Plantilla cargada.' : 'Sesión libre iniciada.', {
        detail: routine ? routine.name + ' · ajusta series y cargas.' : 'Añade tu primer ejercicio para empezar.'
      });
    }

    function startWithExercise(exercise) {
      const session = makeSessionFromRoutine(null, allExercises, 'Sesión libre');
      session.exercises.push(Object.assign(snapshotExercise(exercise), {
        sets: [makeBlankSet(), makeBlankSet(), makeBlankSet()]
      }));
      updateDb(function (prev) {
        return Object.assign({}, prev, { activeSession: session });
      });
      toast(exercise.name + ' añadido a una sesión nueva.');
    }

    function saveCustomExercise(exercise) {
      const custom = Object.assign({}, exercise, {
        id: uid('custom-exercise'),
        custom: true,
        standardKey: null,
        rest: exercise.type === 'compound' ? 120 : 75
      });
      updateDb(function (prev) {
        return Object.assign({}, prev, { customExercises: (prev.customExercises || []).concat(custom) });
      });
      toast('Ejercicio personalizado creado.', { detail: custom.name });
    }

    function deleteCustomExercise(exerciseId) {
      const confirmed = window.confirm('¿Eliminar este ejercicio personalizado? Las sesiones ya guardadas conservarán su registro.');
      if (!confirmed) return;
      updateDb(function (prev) {
        return Object.assign({}, prev, {
          customExercises: (prev.customExercises || []).filter(function (exercise) { return exercise.id !== exerciseId; }),
          routines: (prev.routines || []).map(function (routine) {
            return Object.assign({}, routine, {
              exercises: (routine.exercises || []).filter(function (item) { return item.exerciseId !== exerciseId; })
            });
          })
        });
      });
      toast('Ejercicio eliminado de la biblioteca.');
    }

    function saveRoutine(routineData) {
      updateDb(function (prev) {
        const routines = (prev.routines || []).slice();
        const existingIndex = routines.findIndex(function (routine) { return routine.id === routineData.id; });
        if (existingIndex >= 0) routines[existingIndex] = routineData;
        else routines.push(routineData);
        return Object.assign({}, prev, { routines: routines });
      });
      setRoutineEditorOpen(false);
      setRoutineEditor(null);
      toast(routineEditor && routineEditor.id ? 'Rutina actualizada.' : 'Rutina creada.');
    }

    function deleteRoutine(routine) {
      const confirmed = window.confirm('¿Eliminar la rutina "' + routine.name + '"? Las sesiones ya guardadas no se modifican.');
      if (!confirmed) return;
      updateDb(function (prev) {
        return Object.assign({}, prev, { routines: (prev.routines || []).filter(function (item) { return item.id !== routine.id; }) });
      });
      toast('Rutina eliminada.');
    }

    function editRoutine(routine) {
      setRoutineEditor(routine || {
        id: uid('routine'),
        name: '',
        focus: 'Rutina personalizada',
        description: '',
        exercises: []
      });
      setRoutineEditorOpen(true);
    }

    return (
      <div>
        <PageHeader
          tab="entrenar"
          actions={(
            <Button icon="Play" onClick={function () { setStartOpen(true); }} size="sm">Iniciar sesión</Button>
          )}
        />
        <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-line bg-[#0A0A0A] p-1">
            {[
              { id: 'home', label: 'Resumen', icon: 'LayoutDashboard' },
              { id: 'library', label: 'Biblioteca', icon: 'Library' },
              { id: 'routines', label: 'Rutinas', icon: 'ListChecks' }
            ].map(function (item) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={function () { setView(item.id); }}
                  className={['flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.12em] transition focus-ring', view === item.id ? 'bg-white text-black' : 'text-[#777] hover:text-white'].join(' ')}
                >
                  <Icon name={item.icon} size={13} />
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[.12em] text-[#626262]">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            Perfil de {db.profile.name} · nivel {db.profile.level}
          </div>
        </div>

        {view === 'home' && (
          <TrainHome
            db={db}
            summary={summary}
            volumeMap={volumeMap}
            recentWorkouts={recentWorkouts}
            latestMeasurement={latestMeasurement}
            onStart={function () { setStartOpen(true); }}
            onNavigate={navigate}
            onViewLibrary={function () { setView('library'); }}
            onSelectSession={setSelectedSession}
            onStartRoutine={startSessionFromRoutine}
            onEditRoutine={editRoutine}
            onNewRoutine={function () { editRoutine(null); }}
            openProfile={openProfile}
            demoDismissed={demoDismissed}
            dismissDemo={dismissDemo}
          />
        )}

        {view === 'library' && (
          <LibraryView
            db={db}
            allExercises={allExercises}
            onTrainExercise={startWithExercise}
            onCreateCustom={saveCustomExercise}
            onDeleteCustom={deleteCustomExercise}
          />
        )}

        {view === 'routines' && (
          <RoutinesView
            db={db}
            allExercises={allExercises}
            onStart={startSessionFromRoutine}
            onEdit={editRoutine}
            onDelete={deleteRoutine}
            onNew={function () { editRoutine(null); }}
          />
        )}

        <StartSessionModal
          open={startOpen}
          onClose={function () { setStartOpen(false); }}
          routines={db.routines || []}
          onStartFree={function (name) { startSessionFromRoutine(null, name || 'Sesión libre'); }}
          onStartRoutine={startSessionFromRoutine}
        />

        <SessionDetailModal
          session={selectedSession}
          open={Boolean(selectedSession)}
          onClose={function () { setSelectedSession(null); }}
        />

        <RoutineBuilderModal
          open={routineEditorOpen}
          routine={routineEditor}
          allExercises={allExercises}
          onClose={function () { setRoutineEditorOpen(false); setRoutineEditor(null); }}
          onSave={saveRoutine}
        />
      </div>
    );
  }

  function TrainHome({ db, summary, volumeMap, recentWorkouts, latestMeasurement, onStart, onNavigate, onViewLibrary, onSelectSession, onStartRoutine, onEditRoutine, onNewRoutine, openProfile, demoDismissed, dismissDemo }) {
    const lowest = D.MUSCLE_GROUPS.slice().sort(function (a, b) {
      return (Number(volumeMap[a.id]) || 0) - (Number(volumeMap[b.id]) || 0);
    }).slice(0, 3);
    const weeklyTarget = 50;
    const effectiveProgress = clamp((summary.effectiveSets / weeklyTarget) * 100, 0, 100);
    const lastWorkout = recentWorkouts[0];
    const today = formatDateLong(new Date());
    const firstRoutine = db.routines && db.routines[0];
    return (
      <div className="space-y-6 sm:space-y-8">
        {db.meta.isDemo && !demoDismissed && (
          <div className="flex flex-col gap-3 rounded-2xl border border-white/20 bg-gradient-to-r from-[#171717] to-[#0C0C0C] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-black text-white">
                <Icon name="Sparkles" size={15} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="solid">Perfil demo</Badge>
                  <span className="text-[10px] uppercase tracking-[.11em] text-[#777]">Listo para explorar</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#A3A3A3]">Hay 3 sesiones y 2 mediciones de ejemplo para que el mapa, los gráficos y las IA funcionen desde el primer segundo.</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 pl-11 sm:pl-0">
              <Button size="sm" variant="secondary" onClick={openProfile}>Usar mis datos</Button>
              <IconButton icon="X" label="Ocultar aviso" onClick={dismissDemo} />
            </div>
          </div>
        )}

        <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0C0C0C] card-sheen animate-fade-up">
          <div className="pointer-events-none absolute inset-0 grid-surface opacity-50" />
          <div className="pointer-events-none absolute -right-16 top-1/2 hidden -translate-y-1/2 select-none font-display text-[250px] font-bold leading-none tracking-[-.1em] text-transparent sm:block" style={{ WebkitTextStroke: '1px rgba(255,255,255,.10)' }}>MT</div>
          <div className="relative grid gap-8 p-5 sm:p-8 lg:grid-cols-[1.45fr_.8fr] lg:p-10">
            <div className="flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[9px] font-semibold uppercase tracking-[.2em] text-[#888]">
                  <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-white pulse-dot" /> {today}</span>
                  <span className="h-px w-7 bg-white/20" />
                  <span>{summary.sessionCount} {plural(summary.sessionCount, 'sesión', 'sesiones')} esta semana</span>
                </div>
                <h2 className="mt-5 max-w-[640px] font-display text-[42px] font-semibold leading-[.92] tracking-[-.065em] text-white sm:text-[62px] lg:text-[70px]">
                  Tu progreso<br />
                  <span className="text-[#777]">no se inventa.</span>
                </h2>
                <p className="mt-4 max-w-lg text-[12px] leading-relaxed text-[#939393] sm:text-[13px]">
                  Cada serie efectiva cuenta. Registra con intención, deja que los datos revelen el patrón y ajusta el siguiente bloque con evidencia, no con ruido.
                </p>
              </div>
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <Button icon="Play" size="lg" onClick={onStart}>Empezar sesión</Button>
                <Button icon="Library" size="lg" variant="secondary" onClick={onViewLibrary}>Explorar biblioteca</Button>
              </div>
            </div>
            <div className="relative flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-black/35 p-4 backdrop-blur-sm sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#777]">Semana móvil</p>
                  <p className="mt-1 font-display text-sm font-semibold tracking-[-.02em] text-white">Últimos 7 días</p>
                </div>
                <Badge icon="Activity">En vivo</Badge>
              </div>
              <div className="flex items-center gap-5">
                <div className="relative h-[108px] w-[108px] shrink-0">
                  <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                    <circle cx="60" cy="60" r="49" fill="none" stroke="#252525" strokeWidth="5" />
                    <circle cx="60" cy="60" r="49" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeDasharray={2 * Math.PI * 49} strokeDashoffset={2 * Math.PI * 49 * (1 - effectiveProgress / 100)} />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-[30px] font-semibold leading-none tracking-[-.06em]">{summary.effectiveSets}</span>
                    <span className="mt-1 text-[8px] font-semibold uppercase tracking-[.13em] text-[#777]">series ef.</span>
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <p className="text-[9px] uppercase tracking-[.14em] text-[#666]">Volumen</p>
                    <p className="mt-0.5 font-display text-lg font-semibold tracking-[-.03em]">{formatNumber(summary.volume)} <span className="text-[10px] text-[#777]">kg</span></p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase tracking-[.14em] text-[#666]">Foco con menos estímulo</p>
                    <p className="truncate text-[12px] font-medium text-white">{lowest[0] ? lowest[0].label : '—'}</p>
                  </div>
                </div>
              </div>
              <div className="border-t border-white/10 pt-3">
                <div className="grid grid-cols-2 gap-3 text-[10px]">
                  <div>
                    <p className="uppercase tracking-[.1em] text-[#666]">Última sesión</p>
                    <p className="mt-1 truncate text-white">{lastWorkout ? lastWorkout.name : 'Sin registros'}</p>
                  </div>
                  <div>
                    <p className="uppercase tracking-[.1em] text-[#666]">Peso actual</p>
                    <p className="mt-1 text-white">{latestMeasurement ? latestMeasurement.weight + ' kg' : db.profile.weight + ' kg'}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Sesiones · 7d" value={summary.sessionCount} suffix="s" icon="Dumbbell" hint={summary.sessionCount ? 'Constancia registrada.' : 'Inicia tu primera sesión.'} />
          <StatTile label="Volumen · 7d" value={formatNumber(summary.volume)} suffix="kg" icon="Activity" hint="Peso × repeticiones completadas." />
          <StatTile label="Series efectivas" value={summary.effectiveSets} suffix="sets" icon="Target" hint="RIR ≤ 3 o RPE ≥ 7." emphasis />
          <StatTile label="PRs en 7 días" value={summary.prs} suffix="récords" icon="Trophy" hint="Mejor 1RM estimado por ejercicio." />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
          <section>
            <SectionHeading
              eyebrow="Historial reciente"
              title="Sesiones que dejan huella"
              action={<Button size="sm" variant="ghost" iconRight="ArrowUpRight" onClick={function () { onNavigate('progreso'); }}>Progreso</Button>}
            />
            {recentWorkouts.length ? (
              <div className="space-y-3">
                {recentWorkouts.slice(0, 4).map(function (workout) {
                  const volume = D.getWorkoutVolume(workout);
                  const setCount = D.countWorkoutCompletedSets(workout);
                  const effective = D.countWorkoutEffectiveSets(workout);
                  const prs = getWorkoutPrs(workout);
                  const muscles = Array.from(new Set((workout.exercises || []).map(function (exercise) { return exercise.muscle; }))).slice(0, 3);
                  return (
                    <button
                      key={workout.id}
                      type="button"
                      onClick={function () { onSelectSession(workout); }}
                      className="group flex w-full flex-col gap-3 rounded-2xl border border-line bg-carbon p-4 text-left transition hover:border-white/25 hover:bg-[#111] focus-ring sm:flex-row sm:items-center sm:gap-5 sm:p-5"
                    >
                      <div className="flex items-center gap-3 sm:w-40 sm:shrink-0">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-[#151515] text-[#C4C4C4]">
                          <Icon name={workout.name.toLowerCase().indexOf('leg') >= 0 || workout.name.toLowerCase().indexOf('pierna') >= 0 ? 'Footprints' : workout.name.toLowerCase().indexOf('pull') >= 0 || workout.name.toLowerCase().indexOf('tirón') >= 0 ? 'ArrowDownToLine' : 'Dumbbell'} size={19} />
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-[15px] font-semibold tracking-[-.02em] text-white">{workout.name}</p>
                          <p className="mt-0.5 text-[10px] text-[#707070]">{relativeDay(workout.completedAt || workout.date)} · {formatDuration(workout.durationSec)}</p>
                        </div>
                      </div>
                      <div className="grid flex-1 grid-cols-3 gap-2">
                        <div>
                          <p className="text-[8px] uppercase tracking-[.13em] text-[#666]">Volumen</p>
                          <p className="mt-1 font-display text-sm font-semibold tracking-[-.02em]">{formatNumber(volume)} <span className="text-[9px] text-[#666]">kg</span></p>
                        </div>
                        <div>
                          <p className="text-[8px] uppercase tracking-[.13em] text-[#666]">Series</p>
                          <p className="mt-1 font-display text-sm font-semibold tracking-[-.02em]">{setCount} <span className="text-[9px] text-[#666]">/ {effective} ef.</span></p>
                        </div>
                        <div>
                          <p className="text-[8px] uppercase tracking-[.13em] text-[#666]">PRs</p>
                          <p className="mt-1 font-display text-sm font-semibold tracking-[-.02em]">{prs ? <span className="inline-flex items-center gap-1"><Icon name="Trophy" size={12} /> {prs}</span> : '—'}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <div className="flex -space-x-1">
                          {muscles.map(function (muscle) {
                            return <span key={muscle} title={getMuscleLabel(muscle)} className="grid h-6 w-6 place-items-center rounded-full border border-[#2A2A2A] bg-[#181818] text-[8px] font-bold text-[#C8C8C8]">{getMuscleLabel(muscle).charAt(0)}</span>;
                          })}
                        </div>
                        <Icon name="ChevronRight" size={16} className="text-[#555] transition group-hover:translate-x-0.5 group-hover:text-white" />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon="Dumbbell" title="Tu historial está en blanco" description="Inicia una sesión libre o elige una plantilla para empezar a construir tu línea base." action={<Button onClick={onStart} icon="Play">Iniciar sesión</Button>} />
            )}
          </section>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-line bg-carbon p-5">
              <SectionHeading eyebrow="Auditoría rápida" title="Lo que pide atención" />
              <div className="space-y-3">
                {lowest.map(function (group) {
                  const count = Number(volumeMap[group.id]) || 0;
                  return (
                    <div key={group.id}>
                      <div className="flex items-end justify-between gap-2">
                        <p className="text-[12px] font-medium text-white">{group.label}</p>
                        <p className="text-[10px] tabular text-[#888]">{formatSeries(count)} <span className="text-[8px]">series</span></p>
                      </div>
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#252525]">
                        <div className="h-full rounded-full bg-white/80" style={{ width: clamp((count / 20) * 100, 2, 100) + '%' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 rounded-xl border border-dashed border-[#333] bg-[#0A0A0A] p-3">
                <p className="text-[10px] leading-relaxed text-[#8A8A8A]">El mapa cruza series directas y medias series indirectas de los últimos 7 días. Umbral didáctico: 10–20 para hipertrofia.</p>
                <button onClick={function () { onNavigate('cuerpo'); }} className="mt-3 inline-flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.14em] text-white hover:text-[#BFBFBF]">
                  Abrir mapa muscular <Icon name="ArrowRight" size={12} />
                </button>
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-[#0A0A0A] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] uppercase tracking-[.17em] text-[#777]">Medida reciente</p>
                  <p className="mt-1 font-display text-2xl font-semibold tracking-[-.05em]">{latestMeasurement ? latestMeasurement.weight + ' kg' : '—'}</p>
                </div>
                <Badge icon="Ruler">{latestMeasurement ? latestMeasurement.waist + ' cm' : 'sin datos'}</Badge>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-[#777]">Cintura / altura: <span className="text-white">{latestMeasurement ? D.calculateWHtR(latestMeasurement.waist, db.profile.height) : '—'}</span> · Actualiza tus medidas para afinar el motor de priorización.</p>
              <button onClick={function () { onNavigate('progreso'); }} className="mt-3 inline-flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.14em] text-white">Registrar medidas <Icon name="ArrowRight" size={12} /></button>
            </div>
          </aside>
        </div>

        <section>
          <SectionHeading
            eyebrow="Plantillas editables"
            title="Repite lo que funciona"
            description="Carga una rutina y ajusta cada serie dentro de la sesión. Lo importante es la dosis, no el nombre del split."
            action={<Button size="sm" variant="secondary" icon="Plus" onClick={onNewRoutine}>Nueva rutina</Button>}
          />
          {db.routines && db.routines.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {db.routines.slice(0, 3).map(function (routine) {
                const totalSets = (routine.exercises || []).reduce(function (acc, item) { return acc + getRoutineItemSetCount(item); }, 0);
                return (
                  <div key={routine.id} className="group flex flex-col justify-between rounded-2xl border border-line bg-carbon p-5 transition hover:border-white/25">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <Badge icon="Layers">{routine.focus || 'Rutina'}</Badge>
                        <button type="button" onClick={function () { onEditRoutine(routine); }} aria-label={'Editar ' + routine.name} className="rounded-lg p-1.5 text-[#666] transition hover:bg-white/[0.06] hover:text-white">
                          <Icon name="Pencil" size={14} />
                        </button>
                      </div>
                      <h3 className="mt-4 font-display text-xl font-semibold tracking-[-.035em] text-white">{routine.name}</h3>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#818181]">{routine.description}</p>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {(routine.exercises || []).slice(0, 4).map(function (item) {
                          const exercise = findExercise(resolveExercises(db), item.exerciseId);
                          return exercise ? <span key={item.exerciseId} className="rounded-md border border-line bg-[#101010] px-2 py-1 text-[8px] uppercase tracking-[.08em] text-[#919191]">{exercise.name}</span> : null;
                        })}
                        {(routine.exercises || []).length > 4 && <span className="rounded-md border border-line bg-[#101010] px-2 py-1 text-[8px] text-[#777]">+{(routine.exercises || []).length - 4}</span>}
                      </div>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                      <span className="text-[9px] uppercase tracking-[.12em] text-[#6F6F6F]">{(routine.exercises || []).length} ejercicios · {totalSets} series</span>
                      <button
                        type="button"
                        onClick={function () { onStartRoutine(routine); }}
                        disabled={!routine.exercises || !routine.exercises.length}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 text-[9px] font-semibold uppercase tracking-[.1em] text-white transition hover:bg-white hover:text-black disabled:opacity-35"
                      >
                        Empezar <Icon name="ArrowUpRight" size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState icon="ListChecks" title="Sin plantillas" description="Crea una rutina base para reducir decisiones en el gimnasio." action={<Button icon="Plus" onClick={onNewRoutine}>Crear rutina</Button>} />
          )}
        </section>
      </div>
    );
  }

  function StartSessionModal({ open, onClose, routines, onStartFree, onStartRoutine }) {
    const [name, setName] = useState('');
    useEffect(function () {
      if (open) setName('');
    }, [open]);
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Empezar una sesión"
        subtitle="Entrenamiento activo"
        footer={(
          <div className="flex items-center justify-between gap-3">
            <p className="max-w-[240px] text-[10px] leading-relaxed text-[#707070]">El cronómetro inicia al entrar. Puedes añadir o quitar ejercicios durante la sesión.</p>
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          </div>
        )}
      >
        <div className="space-y-5">
          <Field label="Nombre de la sesión" optional hint="Si usas una plantilla y dejas este campo vacío, conservará su nombre.">
            <TextInput value={name} onChange={function (event) { setName(event.target.value); }} placeholder="Sesión libre" maxLength={48} />
          </Field>
          <button
            type="button"
            onClick={function () { onStartFree(name.trim()); }}
            className="group flex w-full items-center gap-4 rounded-2xl border border-white/20 bg-[#151515] p-4 text-left transition hover:border-white/45 hover:bg-[#191919] focus-ring"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-black">
              <Icon name="Play" size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[16px] font-semibold text-white">Sesión libre</span>
              <span className="mt-0.5 block text-[10px] leading-relaxed text-[#818181]">Empieza sin guion y añade ejercicios desde la biblioteca.</span>
            </span>
            <Icon name="ArrowUpRight" size={17} className="text-[#777] group-hover:text-white" />
          </button>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#7B7B7B]">Usar una plantilla</p>
              <span className="text-[9px] text-[#5F5F5F]">{routines.length} disponibles</span>
            </div>
            {routines.length ? (
              <div className="space-y-2">
                {routines.map(function (routine) {
                  const totalSets = (routine.exercises || []).reduce(function (sumSets, item) { return sumSets + getRoutineItemSetCount(item); }, 0);
                  return (
                    <button
                      key={routine.id}
                      type="button"
                      disabled={!routine.exercises || !routine.exercises.length}
                      onClick={function () { onStartRoutine(routine, name.trim() || routine.name); }}
                      className="group flex w-full items-center gap-3 rounded-xl border border-line bg-[#0F0F0F] p-3.5 text-left transition hover:border-white/25 hover:bg-[#141414] disabled:opacity-35 focus-ring"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-[#161616] text-[#B8B8B8]">
                        <Icon name="Dumbbell" size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium text-white">{routine.name}</span>
                        <span className="mt-0.5 block truncate text-[9px] uppercase tracking-[.08em] text-[#6D6D6D]">{(routine.exercises || []).length} ejercicios · {totalSets} series · {routine.focus}</span>
                      </span>
                      <Icon name="ChevronRight" size={16} className="text-[#5B5B5B] group-hover:text-white" />
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-line p-4 text-[11px] leading-relaxed text-[#777]">Aún no tienes plantillas. Empieza libre o crea una rutina en la sección Rutinas.</p>
            )}
          </div>
        </div>
      </Modal>
    );
  }

  function SessionDetailModal({ session, open, onClose }) {
    if (!session) return null;
    const volume = D.getWorkoutVolume(session);
    const completed = D.countWorkoutCompletedSets(session);
    const effective = D.countWorkoutEffectiveSets(session);
    const prs = getWorkoutPrs(session);
    return (
      <Modal open={open} onClose={onClose} title={session.name} subtitle={formatDateMedium(session.completedAt || session.date)} size="lg">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile label="Duración" value={formatDuration(session.durationSec).replace(' min', '')} suffix="min" icon="Clock" />
          <StatTile label="Volumen" value={formatNumber(volume)} suffix="kg" icon="Activity" />
          <StatTile label="Series" value={completed} suffix={effective + ' ef.'} icon="CheckCheck" />
          <StatTile label="PRs" value={prs} suffix="récords" icon="Trophy" />
        </div>
        <div className="mt-5 space-y-3">
          {(session.exercises || []).map(function (exercise) {
            const totals = getSessionExerciseTotals(exercise);
            const dropRows = (exercise.sets || []).map(function (set, index) {
              return { set: set, index: index };
            }).filter(function (entry) {
              return entry.set.completed && D.getSetDropSets(entry.set).length > 0;
            });
            return (
              <div key={exercise.exerciseId} className="rounded-xl border border-line bg-[#0F0F0F] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[13px] font-semibold text-white">{exercise.name}</h3>
                    <p className="mt-0.5 text-[9px] uppercase tracking-[.1em] text-[#6D6D6D]">{getMuscleLabel(exercise.muscle)} · {exercise.equipment}</p>
                  </div>
                  <Badge>{totals.effective} ef. · {formatNumber(totals.volume)} kg</Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(exercise.sets || []).filter(function (set) { return set.completed; }).map(function (set, index) {
                    return (
                      <span key={set.id || index} className={['inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] tabular', set.isPr ? 'border-white bg-white text-black' : 'border-line bg-[#141414] text-[#CFCFCF]'].join(' ')}>
                        {set.isPr && <Icon name="Trophy" size={10} />}
                        {Number(set.weight) > 0 ? set.weight + ' kg' : 'PC'} × {set.reps} <span className="opacity-55">RIR {set.rir == null ? '—' : set.rir}</span>
                        {set.dropSet && D.getSetDropSets(set).length > 0 && (
                          <span className="rounded border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[.08em] text-[#FBBF24]">DS +{D.getSetDropSets(set).length}</span>
                        )}
                      </span>
                    );
                  })}
                  {!totals.completed && <span className="text-[10px] text-[#666]">Sin series completadas.</span>}
                </div>
                {dropRows.length > 0 && (
                  <div className="mt-2 space-y-1 rounded-lg border border-[#F59E0B]/20 bg-[#F59E0B]/[0.04] px-2.5 py-2">
                    {dropRows.map(function (entry) {
                      return (
                        <p key={entry.set.id || entry.index} className="text-[9px] leading-relaxed text-[#B99A5B]">
                          <span className="font-semibold text-[#D6A94A]">Serie {entry.index + 1} · descargas:</span>{' '}
                          {D.getSetDropSets(entry.set).map(function (drop) {
                            return (Number(drop.weight) > 0 ? drop.weight + ' kg' : 'PC') + ' × ' + drop.reps;
                          }).join(' · ')}
                        </p>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {session.notes && (
          <div className="mt-4 rounded-xl border border-line bg-[#0A0A0A] p-4">
            <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#696969]">Notas de la sesión</p>
            <p className="mt-1.5 whitespace-pre-wrap text-[11px] leading-relaxed text-[#A3A3A3]">{session.notes}</p>
          </div>
        )}
      </Modal>
    );
  }

  function LibraryView({ db, allExercises, onTrainExercise, onCreateCustom, onDeleteCustom }) {
    const [query, setQuery] = useState('');
    const [muscleFilter, setMuscleFilter] = useState('todos');
    const [typeFilter, setTypeFilter] = useState('todos');
    const [equipmentFilter, setEquipmentFilter] = useState('todos');
    const [selectedExercise, setSelectedExercise] = useState(null);
    const [techniqueExercise, setTechniqueExercise] = useState(null);
    const [createOpen, setCreateOpen] = useState(false);
    const filtered = useMemo(function () {
      const q = AI.normalizeText(query);
      return allExercises.filter(function (exercise) {
        const equipmentGroup = exercise.equipmentGroup || D.getEquipmentGroup(exercise.equipment);
        const matchesQuery = !q || AI.normalizeText(exercise.name).indexOf(q) >= 0 || AI.normalizeText(getMuscleLabel(exercise.muscle)).indexOf(q) >= 0 || AI.normalizeText(exercise.equipment).indexOf(q) >= 0;
        const matchesMuscle = muscleFilter === 'todos' || exercise.muscle === muscleFilter;
        const matchesType = typeFilter === 'todos' || exercise.type === typeFilter;
        const matchesEquipment = equipmentFilter === 'todos' || equipmentGroup === equipmentFilter;
        return matchesQuery && matchesMuscle && matchesType && matchesEquipment;
      });
    }, [allExercises, query, muscleFilter, typeFilter, equipmentFilter]);
    const equipmentCounts = useMemo(function () {
      const counts = { todos: allExercises.length };
      D.EQUIPMENT_FILTERS.forEach(function (filter) {
        counts[filter.id] = allExercises.filter(function (exercise) {
          return (exercise.equipmentGroup || D.getEquipmentGroup(exercise.equipment)) === filter.id;
        }).length;
      });
      return counts;
    }, [allExercises]);
    return (
      <div className="animate-fade-in">
        <SectionHeading
          eyebrow={D.EXERCISES.length + ' ejercicios + tus variantes'}
          title="Biblioteca de ejercicios"
          description="Filtra por anatomía, equipamiento o patrón. Cada ejercicio incluye una ficha biomecánica con perfil de resistencia, curva de fuerza, alineación y ejecución."
          action={<Button size="sm" icon="Plus" onClick={function () { setCreateOpen(true); }}>Crear ejercicio</Button>}
        />
        <div className="mb-4 grid gap-2.5 lg:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Icon name="Search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666]" />
            <input
              value={query}
              onChange={function (event) { setQuery(event.target.value); }}
              placeholder="Buscar press, sentadilla, dominadas…"
              className={inputClass + ' pl-10'}
              aria-label="Buscar ejercicios"
            />
          </div>
          <Select value={muscleFilter} onChange={function (event) { setMuscleFilter(event.target.value); }} aria-label="Filtrar por músculo" className="lg:min-w-[200px]">
            <option value="todos">Todos los músculos</option>
            {D.MUSCLE_GROUPS.map(function (group) {
              return <option key={group.id} value={group.id}>{group.label}</option>;
            })}
          </Select>
          <Select value={typeFilter} onChange={function (event) { setTypeFilter(event.target.value); }} aria-label="Filtrar por tipo" className="lg:min-w-[170px]">
            <option value="todos">Todos los tipos</option>
            <option value="compound">Multiarticular</option>
            <option value="isolation">Aislamiento</option>
          </Select>
        </div>
        <div className="no-scrollbar mb-5 flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
          <button
            type="button"
            onClick={function () { setMuscleFilter('todos'); }}
            className={['whitespace-nowrap rounded-full border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[.1em] transition', muscleFilter === 'todos' ? 'border-white bg-white text-black' : 'border-line bg-[#0D0D0D] text-[#777] hover:text-white'].join(' ')}
          >
            Todo · {allExercises.length}
          </button>
          {D.MUSCLE_GROUPS.map(function (group) {
            return (
              <button
                key={group.id}
                type="button"
                onClick={function () { setMuscleFilter(group.id); }}
                className={['whitespace-nowrap rounded-full border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[.1em] transition', muscleFilter === group.id ? 'border-white bg-white text-black' : 'border-line bg-[#0D0D0D] text-[#777] hover:text-white'].join(' ')}
              >
                {group.label}
              </button>
            );
          })}
        </div>
        <div className="mb-5">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-[8px] font-semibold uppercase tracking-[.16em] text-[#5F5F5F]">Equipamiento</p>
            <button type="button" onClick={function () { setEquipmentFilter('todos'); }} className={['text-[8px] font-semibold uppercase tracking-[.1em]', equipmentFilter === 'todos' ? 'text-white' : 'text-[#666] hover:text-white'].join(' ')}>Todos · {equipmentCounts.todos}</button>
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
            {D.EQUIPMENT_FILTERS.map(function (filter) {
              const active = equipmentFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={function () { setEquipmentFilter(filter.id); }}
                  aria-pressed={active}
                  className={['flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[.08em] transition', active ? 'border-[#38BDF8] bg-[#38BDF8] text-black' : 'border-line bg-[#0D0D0D] text-[#777] hover:border-white/30 hover:text-white'].join(' ')}
                >
                  <Icon name={filter.icon} size={11} />
                  {filter.label}
                  <span className={['rounded-full px-1.5 py-0.5 text-[8px] tabular', active ? 'bg-black/15 text-black' : 'bg-white/[0.06] text-[#666]'].join(' ')}>{equipmentCounts[filter.id] || 0}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[10px] uppercase tracking-[.12em] text-[#686868]">{filtered.length} {plural(filtered.length, 'ejercicio')} encontrados</p>
          {query && <button type="button" onClick={function () { setQuery(''); }} className="text-[9px] uppercase tracking-[.1em] text-[#777] hover:text-white">Limpiar búsqueda</button>}
        </div>
        {filtered.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(function (exercise) {
              const lastBest = getBestSetForExercise(db, exercise.id);
              return (
                <article
                  key={exercise.id}
                  role="button"
                  tabIndex={0}
                  onClick={function () { setSelectedExercise(exercise); }}
                  onKeyDown={function (event) {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedExercise(exercise);
                    }
                  }}
                  className="group flex min-h-[168px] cursor-pointer flex-col justify-between rounded-2xl border border-line bg-carbon p-4 text-left transition hover:border-white/25 hover:bg-[#111] focus-ring"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-lg border border-line bg-[#151515] px-2 py-1 text-[8px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]">{D.getEquipmentLabel(exercise.equipment)}</span>
                      <div className="flex items-center gap-1">
                        {exercise.custom && <Badge tone="dim">Custom</Badge>}
                        <Badge tone={exercise.type === 'compound' ? 'solid' : 'default'}>{exercise.type === 'compound' ? 'Multi' : 'Aislamiento'}</Badge>
                      </div>
                    </div>
                    <h3 className="mt-3 font-display text-[17px] font-semibold leading-tight tracking-[-.025em] text-white">{exercise.name}</h3>
                    <p className="mt-1 text-[10px] text-[#737373]">{getMuscleLabel(exercise.muscle)}{exercise.secondary && exercise.secondary.length ? ' · ' + exercise.secondary.map(getMuscleLabel).join(', ') : ''}</p>
                  </div>
                  <div className="mt-3 border-t border-line pt-3">
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <p className="text-[8px] uppercase tracking-[.12em] text-[#616161]">Mejor e1RM</p>
                        <p className="mt-0.5 text-[11px] font-medium tabular text-[#C7C7C7]">{lastBest ? formatNumber(lastBest.oneRM) + ' kg' : 'Sin registro'}</p>
                      </div>
                      <span className="grid h-7 w-7 place-items-center rounded-full border border-line bg-[#121212] text-[#777] transition group-hover:border-white group-hover:bg-white group-hover:text-black">
                        <Icon name="ArrowUpRight" size={13} />
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={function (event) { event.stopPropagation(); setTechniqueExercise(exercise); }}
                      className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/[0.08] px-2.5 py-1.5 text-[8px] font-semibold uppercase tracking-[.1em] text-[#7DD3FC] transition hover:border-[#38BDF8]/70 hover:bg-[#38BDF8]/15 hover:text-white"
                    >
                      <Icon name="Activity" size={11} /> Ver ficha técnica
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon="Search" title="No hay coincidencias" description="Prueba con otro nombre, cambia el filtro muscular o crea tu propio ejercicio." action={<Button variant="secondary" onClick={function () { setQuery(''); setMuscleFilter('todos'); setTypeFilter('todos'); setEquipmentFilter('todos'); }}>Limpiar filtros</Button>} />
        )}
        <ExerciseDetailModal
          exercise={selectedExercise}
          open={Boolean(selectedExercise)}
          onClose={function () { setSelectedExercise(null); }}
          db={db}
          onTrain={onTrainExercise}
          onDelete={onDeleteCustom}
        />
        <TechniqueModal
          exercise={techniqueExercise}
          open={Boolean(techniqueExercise)}
          onClose={function () { setTechniqueExercise(null); }}
          onTrain={onTrainExercise}
        />
        <CustomExerciseModal
          open={createOpen}
          onClose={function () { setCreateOpen(false); }}
          onCreate={onCreateCustom}
        />
      </div>
    );
  }

  function ExerciseDetailModal({ exercise, open, onClose, db, onTrain, onDelete }) {
    const [techniqueOpen, setTechniqueOpen] = useState(false);
    if (!exercise) return null;
    const history = D.getExerciseHistory(db.workouts, exercise.id, 6);
    const best = getBestSetForExercise(db, exercise.id);
    const latest = D.getLatestMeasurement(db.measurements);
    const evaluation = exercise.standardKey && best
      ? D.evaluateStrength({
        standardKey: exercise.standardKey,
        bodyweight: (latest && latest.weight) || db.profile.weight,
        age: db.profile.age,
        sex: db.profile.sex,
        weight: best.weight,
        reps: best.reps,
        level: db.profile.level
      })
      : null;
    return (
      <React.Fragment>
      <Modal
        open={open}
        onClose={onClose}
        title={exercise.name}
        subtitle={getMuscleLabel(exercise.muscle) + ' · ' + exercise.equipment}
        footer={(
          <div className="flex flex-wrap items-center justify-between gap-2">
            {exercise.custom ? (
              <Button variant="danger" size="sm" icon="Trash2" onClick={function () { onDelete(exercise.id); onClose(); }}>Eliminar custom</Button>
            ) : <div />}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" icon="Activity" onClick={function () { setTechniqueOpen(true); }}>Ver ficha técnica</Button>
              <Button icon="Play" onClick={function () { onTrain(exercise); onClose(); }}>Entrenar</Button>
            </div>
          </div>
        )}
      >
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={exercise.type === 'compound' ? 'solid' : 'default'}>{exercise.type === 'compound' ? 'Multiarticular' : 'Aislamiento'}</Badge>
          <Badge>{exercise.level || 'Todos los niveles'}</Badge>
          <Badge icon="Timer">{exercise.rest || (exercise.type === 'compound' ? 120 : 75)} s descanso</Badge>
          {exercise.custom && <Badge icon="Sparkles">Personalizado</Badge>}
        </div>
        <p className="mt-4 text-[12px] leading-relaxed text-[#B2B2B2]">{exercise.cue}</p>
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-[#101010] p-3.5">
            <p className="text-[8px] uppercase tracking-[.14em] text-[#666]">Mejor carga</p>
            <p className="mt-1 font-display text-lg font-semibold">{best ? best.weight + ' kg' : '—'}</p>
          </div>
          <div className="rounded-xl border border-line bg-[#101010] p-3.5">
            <p className="text-[8px] uppercase tracking-[.14em] text-[#666]">1RM estimado</p>
            <p className="mt-1 font-display text-lg font-semibold">{best ? formatNumber(best.oneRM) + ' kg' : '—'}</p>
          </div>
          <div className="rounded-xl border border-line bg-[#101010] p-3.5">
            <p className="text-[8px] uppercase tracking-[.14em] text-[#666]">Nivel ajustado</p>
            <p className="mt-1 truncate font-display text-lg font-semibold">{evaluation ? evaluation.category.split('/')[0] : '—'}</p>
          </div>
        </div>
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#7B7B7B]">Historial reciente</p>
            <span className="text-[9px] text-[#5F5F5F]">{history.length} series</span>
          </div>
          {history.length ? (
            <div className="space-y-1.5">
              {history.map(function (item, index) {
                return (
                  <div key={index} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-[#0F0F0F] px-3 py-2">
                    <span className="text-[10px] text-[#777]">{formatDateShort(item.date)} · {item.workoutName}</span>
                    <span className="text-[10px] font-medium tabular text-[#D4D4D4]">{item.weight > 0 ? item.weight + ' kg' : 'PC'} × {item.reps} <span className="text-[#666]">· e1RM {formatNumber(item.oneRM)}</span></span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line p-4 text-[11px] leading-relaxed text-[#777]">Aún sin historial. Empieza una sesión y deja la primera referencia.</p>
          )}
        </div>
        <div className="mt-4 rounded-xl border border-line bg-[#0A0A0A] p-3.5">
          <div className="flex items-start gap-2.5">
            <Icon name="Info" size={14} className="mt-0.5 shrink-0 text-[#777]" />
            <p className="text-[10px] leading-relaxed text-[#777]">Registra la carga externa total movida. Si usas dos mancuernas de 20 kg, introduce 40 kg. El volumen es la suma de peso × repeticiones de cada serie completada; si activas un drop set, también suman sus descargas.</p>
          </div>
        </div>
      </Modal>
      <TechniqueModal
        exercise={exercise}
        open={techniqueOpen}
        onClose={function () { setTechniqueOpen(false); }}
        onTrain={onTrain}
        zIndex={90}
      />
      </React.Fragment>
    );
  }

  function TechniqueModal({ exercise, open, onClose, onTrain, zIndex }) {
    const technique = useMemo(function () {
      return D.getExerciseTechnique(exercise || {});
    }, [exercise]);
    if (!exercise) return null;
    const primary = D.MUSCLE_BY_ID[exercise.muscle] || { label: getMuscleLabel(exercise.muscle), cue: '' };
    const synergists = (exercise.secondary || []).map(function (id) {
      return D.MUSCLE_BY_ID[id] || { id: id, label: getMuscleLabel(id) };
    });
    const steps = Array.isArray(technique.steps) ? technique.steps : [];
    return (
      <Modal
        open={open}
        onClose={onClose}
        title={'Ficha técnica · ' + exercise.name}
        subtitle={getMuscleLabel(exercise.muscle) + ' · ' + D.getEquipmentLabel(exercise.equipment) + ' · ' + technique.label}
        size="lg"
        zIndex={zIndex || 90}
        footer={(
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[9px] leading-relaxed text-[#666]">Ficha biomecánica orientativa. Ajusta carga y rango a tu anatomía.</p>
            <Button size="sm" icon="Play" onClick={function () { onTrain(exercise); onClose(); }}>Entrenar este ejercicio</Button>
          </div>
        )}
      >
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]"><Icon name="Activity" size={11} /> Perfil de resistencia</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#B8B8B8]">{technique.resistance}</p>
          </div>
          <div className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]"><Icon name="TrendingUp" size={11} /> Curva de fuerza</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#B8B8B8]">{technique.curve}</p>
          </div>
        </div>

        <div className="mt-2.5 rounded-xl border border-[#38BDF8]/25 bg-[#071018] p-3.5">
          <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#7DD3FC]"><Icon name="Scan" size={11} /> Alineación articular</p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#B8C7D9]">{technique.alignment}</p>
        </div>

        <div className="mt-4 rounded-xl border border-line bg-[#0A0A0A] p-3.5">
          <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]"><Icon name="ListOrdered" size={11} /> Ejecución paso a paso</p>
          <ol className="mt-3 space-y-2.5">
            {steps.map(function (step, index) {
              return (
                <li key={index} className="flex items-start gap-2.5">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 font-display text-[9px] font-bold tabular text-[#7DD3FC]">{String(index + 1).padStart(2, '0')}</span>
                  <span className="text-[11px] leading-relaxed text-[#B8B8B8]">{step}</span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]"><Icon name="Target" size={11} /> Músculo principal</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-white/20 bg-white/[0.06] px-2.5 py-1 text-[9px] font-semibold text-white">{primary.label}</span>
            </div>
            {primary.cue && <p className="mt-2 text-[10px] leading-relaxed text-[#777]">{primary.cue}</p>}
          </div>
          <div className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]"><Icon name="Users" size={11} /> Sinergistas</p>
            {synergists.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {synergists.map(function (muscle) {
                  return <span key={muscle.id || muscle.label} className="rounded-full border border-line bg-[#151515] px-2.5 py-1 text-[9px] text-[#C7C7C7]">{muscle.label}</span>;
                })}
              </div>
            ) : (
              <p className="mt-2 text-[10px] leading-relaxed text-[#777]">Sin sinergistas destacados: el trabajo se concentra en el músculo principal.</p>
            )}
          </div>
        </div>

        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]"><Icon name="Timer" size={11} /> Tempo sugerido</p>
            <p className="mt-1.5 text-[11px] font-medium text-[#D4D4D4]">{technique.tempo}</p>
          </div>
          <div className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]"><Icon name="Wind" size={11} /> Respiración</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#B8B8B8]">{technique.breathing}</p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#38BDF8]/20 bg-[#071018] p-3.5">
          <Icon name="Info" size={13} className="mt-0.5 shrink-0 text-[#7DD3FC]" />
          <p className="text-[10px] leading-relaxed text-[#8FA3BA]">La ficha describe el patrón general del ejercicio. Si aparece dolor articular, reduce el rango o consulta a un profesional antes de progresar.</p>
        </div>
      </Modal>
    );
  }

  function CustomExerciseModal({ open, onClose, onCreate }) {
    const emptyForm = {
      name: '',
      muscle: 'pecho',
      secondary: [],
      equipment: 'Mancuernas',
      type: 'compound',
      level: 'Intermedio',
      cue: ''
    };
    const [form, setForm] = useState(emptyForm);
    useEffect(function () {
      if (open) setForm(emptyForm);
    }, [open]);
    function update(key, value) {
      setForm(function (prev) { return Object.assign({}, prev, { [key]: value }); });
    }
    function toggleSecondary(muscleId) {
      setForm(function (prev) {
        const exists = prev.secondary.indexOf(muscleId) >= 0;
        return Object.assign({}, prev, {
          secondary: exists ? prev.secondary.filter(function (id) { return id !== muscleId; }) : prev.secondary.concat(muscleId).slice(0, 4)
        });
      });
    }
    function submit() {
      if (!form.name.trim()) return;
      onCreate(Object.assign({}, form, {
        name: form.name.trim(),
        cue: form.cue.trim() || 'Ejercicio personalizado. Mantén un rango controlado y registra la carga de forma consistente.'
      }));
      onClose();
    }
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Nuevo ejercicio"
        subtitle="Biblioteca personal"
        footer={(
          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] text-[#666]">Se guarda solo en este dispositivo.</p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
              <Button size="sm" icon="Save" onClick={submit} disabled={!form.name.trim()}>Guardar</Button>
            </div>
          </div>
        )}
      >
        <div className="space-y-4">
          <Field label="Nombre del ejercicio">
            <TextInput value={form.name} onChange={function (event) { update('name', event.target.value); }} placeholder="Ej. Press pallof" maxLength={56} autoFocus />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Músculo principal">
              <Select value={form.muscle} onChange={function (event) { update('muscle', event.target.value); }}>
                {D.MUSCLE_GROUPS.map(function (group) { return <option key={group.id} value={group.id}>{group.label}</option>; })}
              </Select>
            </Field>
            <Field label="Equipo">
              <Select value={form.equipment} onChange={function (event) { update('equipment', event.target.value); }}>
                {['Barra', 'Mancuernas', 'Polea', 'Máquina', 'Peso corporal', 'Banda elástica', 'Kettlebell', 'Otro'].map(function (equipment) {
                  return <option key={equipment} value={equipment}>{equipment}</option>;
                })}
              </Select>
            </Field>
            <Field label="Tipo">
              <Select value={form.type} onChange={function (event) { update('type', event.target.value); }}>
                <option value="compound">Multiarticular</option>
                <option value="isolation">Aislamiento</option>
              </Select>
            </Field>
            <Field label="Nivel sugerido">
              <Select value={form.level} onChange={function (event) { update('level', event.target.value); }}>
                <option>Principiante</option>
                <option>Intermedio</option>
                <option>Avanzado</option>
              </Select>
            </Field>
          </div>
          <Field label="Músculos secundarios" optional hint="Máximo 4. El mapa suma 0.5 series efectivas por músculo secundario.">
            <div className="flex flex-wrap gap-1.5">
              {D.MUSCLE_GROUPS.filter(function (group) { return group.id !== form.muscle; }).map(function (group) {
                const active = form.secondary.indexOf(group.id) >= 0;
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={function () { toggleSecondary(group.id); }}
                    className={['rounded-full border px-2.5 py-1.5 text-[9px] font-medium transition', active ? 'border-white bg-white text-black' : 'border-line bg-[#111] text-[#888] hover:text-white'].join(' ')}
                  >
                    {group.label}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Nota técnica" optional>
            <TextArea value={form.cue} onChange={function (event) { update('cue', event.target.value); }} placeholder="Una indicación que quieras recordar cada vez que lo ejecutes…" rows={3} />
          </Field>
        </div>
      </Modal>
    );
  }

  function RoutineCard({ routine, exercises, onStart, onEdit, onDelete }) {
    const totalSets = (routine.exercises || []).reduce(function (acc, item) { return acc + getRoutineItemSetCount(item); }, 0);
    return (
      <div className="flex flex-col rounded-2xl border border-line bg-carbon p-5">
        <div className="flex items-start justify-between gap-3">
          <Badge icon="Layers">{routine.focus || 'Rutina'}</Badge>
          <div className="flex items-center gap-1">
            <IconButton icon="Pencil" label="Editar rutina" onClick={function () { onEdit(routine); }} />
            <IconButton icon="Trash2" label="Eliminar rutina" onClick={function () { onDelete(routine); }} />
          </div>
        </div>
        <h3 className="mt-4 font-display text-xl font-semibold tracking-[-.035em]">{routine.name}</h3>
        <p className="mt-1 text-[11px] leading-relaxed text-[#808080]">{routine.description || 'Sin descripción todavía.'}</p>
        <div className="mt-4 space-y-1.5">
          {(routine.exercises || []).slice(0, 5).map(function (item, index) {
            const exercise = findExercise(exercises, item.exerciseId);
            if (!exercise) return null;
            return (
              <div key={item.exerciseId} className="flex items-center justify-between gap-3 border-b border-line/70 pb-1.5 last:border-0">
                <span className="truncate text-[11px] text-[#C4C4C4]"><span className="mr-1.5 text-[#5F5F5F]">{String(index + 1).padStart(2, '0')}</span>{exercise.name}</span>
                <span className="shrink-0 text-[9px] uppercase tracking-[.08em] text-[#686868]">{getRoutineItemSetCount(item)} × {getRoutineItemRepsLabel(item)}</span>
              </div>
            );
          })}
          {(routine.exercises || []).length > 5 && <p className="pt-1 text-[9px] text-[#666]">+{(routine.exercises || []).length - 5} ejercicios más</p>}
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
          <span className="text-[9px] uppercase tracking-[.1em] text-[#666]">{(routine.exercises || []).length} ejercicios · {totalSets} series</span>
          <Button size="sm" icon="Play" onClick={function () { onStart(routine); }} disabled={!routine.exercises || !routine.exercises.length}>Empezar</Button>
        </div>
      </div>
    );
  }

  function RoutinesView({ db, allExercises, onStart, onEdit, onDelete, onNew }) {
    return (
      <div className="animate-fade-in">
        <SectionHeading
          eyebrow="Planificación flexible"
          title="Tus rutinas"
          description="Plantillas editables para no improvisar la estructura. La carga se ajusta en vivo dentro de la sesión."
          action={<Button size="sm" icon="Plus" onClick={onNew}>Nueva rutina</Button>}
        />
        {db.routines && db.routines.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {db.routines.map(function (routine) {
              return <RoutineCard key={routine.id} routine={routine} exercises={allExercises} onStart={onStart} onEdit={onEdit} onDelete={onDelete} />;
            })}
          </div>
        ) : (
          <EmptyState icon="ListChecks" title="Aún no hay rutinas" description="Crea una plantilla con los ejercicios que quieres repetir y MyTrack la convertirá en una sesión con series listas." action={<Button onClick={onNew} icon="Plus">Crear primera rutina</Button>} />
        )}
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {[
            { icon: 'Target', title: 'Dosis, no castigo', text: 'Una rutina es una intención. Si el rendimiento cae o el dolor aparece, la dosis se ajusta.' },
            { icon: 'Timer', title: 'Descanso autosugerido', text: 'MyTrack sugiere más pausa en multiarticulares y menos en aislamientos.' },
            { icon: 'Trophy', title: 'PRs por e1RM', text: 'El récord se calcula con Epley y se compara por ejercicio, no por sensación.' }
          ].map(function (item) {
            return (
              <div key={item.title} className="rounded-2xl border border-line bg-[#0A0A0A] p-4">
                <Icon name={item.icon} size={16} className="text-[#A3A3A3]" />
                <p className="mt-3 text-[11px] font-semibold text-white">{item.title}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-[#777]">{item.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function RoutineBuilderModal({ open, routine, allExercises, onClose, onSave }) {
    const [name, setName] = useState('');
    const [focus, setFocus] = useState('');
    const [description, setDescription] = useState('');
    const [items, setItems] = useState([]);
    const [countDrafts, setCountDrafts] = useState({});
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('todos');

    useEffect(function () {
      if (!open || !routine) return;
      setName(routine.name || '');
      setFocus(routine.focus || '');
      setDescription(routine.description || '');
      setItems((routine.exercises || []).map(function (item) {
        const plan = getRoutineSetPlan(item);
        return {
          exerciseId: item.exerciseId,
          setPlan: plan,
          sets: plan.length,
          targetReps: item.targetReps || '8–12'
        };
      }));
      setCountDrafts({});
      setQuery('');
      setFilter('todos');
    }, [open, routine]);

    const filtered = useMemo(function () {
      const q = AI.normalizeText(query);
      return allExercises.filter(function (exercise) {
        return (!q || AI.normalizeText(exercise.name).indexOf(q) >= 0) && (filter === 'todos' || exercise.muscle === filter);
      }).slice(0, 12);
    }, [allExercises, query, filter]);

    const selectedIds = items.map(function (item) { return item.exerciseId; });
    const totalSets = items.reduce(function (total, item) {
      const raw = countDrafts[item.exerciseId];
      const count = raw !== undefined ? normalizeRoutineSetCount(raw) : item.setPlan.length;
      return total + count;
    }, 0);

    function addExercise(exercise) {
      if (selectedIds.indexOf(exercise.id) >= 0) return;
      const plan = [makeRoutineSet(), makeRoutineSet(), makeRoutineSet()];
      setItems(function (prev) {
        return prev.concat({ exerciseId: exercise.id, setPlan: plan, sets: plan.length, targetReps: '8–12' });
      });
    }

    function resizeItemPlan(exerciseId, requestedCount) {
      setItems(function (prev) {
        return prev.map(function (item) {
          if (item.exerciseId !== exerciseId) return item;
          const setPlan = resizeRoutineSetPlan(item.setPlan, requestedCount);
          return Object.assign({}, item, { setPlan: setPlan, sets: setPlan.length });
        });
      });
    }

    function updatePlanSet(exerciseId, setId, key, value) {
      setItems(function (prev) {
        return prev.map(function (item) {
          if (item.exerciseId !== exerciseId) return item;
          return Object.assign({}, item, {
            setPlan: item.setPlan.map(function (set) {
              return set.id === setId ? Object.assign({}, set, { [key]: value }) : set;
            })
          });
        });
      });
    }

    function addPlanSet(exerciseId) {
      setItems(function (prev) {
        return prev.map(function (item) {
          if (item.exerciseId !== exerciseId) return item;
          const setPlan = resizeRoutineSetPlan(item.setPlan, item.setPlan.length + 1);
          return Object.assign({}, item, { setPlan: setPlan, sets: setPlan.length });
        });
      });
      clearCountDraft(exerciseId);
    }

    function removePlanSet(exerciseId, setId) {
      setItems(function (prev) {
        return prev.map(function (item) {
          if (item.exerciseId !== exerciseId || item.setPlan.length <= ROUTINE_SET_MIN) return item;
          const setPlan = item.setPlan.filter(function (set) { return set.id !== setId; });
          return Object.assign({}, item, { setPlan: setPlan, sets: setPlan.length });
        });
      });
      clearCountDraft(exerciseId);
    }

    function clearCountDraft(exerciseId) {
      setCountDrafts(function (prev) {
        if (!Object.prototype.hasOwnProperty.call(prev, exerciseId)) return prev;
        const next = Object.assign({}, prev);
        delete next[exerciseId];
        return next;
      });
    }

    function changeCountDraft(exerciseId, rawValue) {
      const digits = String(rawValue || '').replace(/[^\d]/g, '').slice(0, 2);
      setCountDrafts(function (prev) {
        return Object.assign({}, prev, { [exerciseId]: digits });
      });
    }

    function commitCount(item) {
      const raw = countDrafts[item.exerciseId];
      if (raw === undefined) return;
      resizeItemPlan(item.exerciseId, normalizeRoutineSetCount(raw));
      clearCountDraft(item.exerciseId);
    }

    function stepCount(item, delta) {
      const raw = countDrafts[item.exerciseId];
      const base = raw !== undefined ? normalizeRoutineSetCount(raw) : item.setPlan.length;
      resizeItemPlan(item.exerciseId, clamp(base + delta, ROUTINE_SET_MIN, ROUTINE_SET_MAX));
      clearCountDraft(item.exerciseId);
    }

    function materializeItems() {
      return items.map(function (item) {
        const raw = countDrafts[item.exerciseId];
        const setPlan = raw !== undefined ? resizeRoutineSetPlan(item.setPlan, normalizeRoutineSetCount(raw)) : item.setPlan;
        return Object.assign({}, item, { setPlan: setPlan, sets: setPlan.length });
      });
    }

    function removeItem(exerciseId) {
      setItems(function (prev) { return prev.filter(function (item) { return item.exerciseId !== exerciseId; }); });
      clearCountDraft(exerciseId);
    }

    function submit() {
      const finalItems = materializeItems();
      if (!name.trim() || !finalItems.length) return;
      onSave(Object.assign({}, routine, {
        name: name.trim(),
        focus: focus.trim() || 'Rutina personalizada',
        description: description.trim(),
        exercises: finalItems.map(function (item) {
          const setPlan = item.setPlan.map(function (set) {
            return { id: set.id, weight: String(set.weight == null ? '' : set.weight), reps: String(set.reps == null ? '' : set.reps) };
          });
          return {
            exerciseId: item.exerciseId,
            sets: setPlan.length,
            setPlan: setPlan,
            targetReps: getRoutineRepsLabel(setPlan, item.targetReps)
          };
        })
      }));
    }

    return (
      <Modal
        open={open}
        onClose={onClose}
        title={routine && routine.name ? 'Editar rutina' : 'Nueva rutina'}
        subtitle="Constructor de plantillas"
        size="xl"
        footer={(
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] uppercase tracking-[.1em] text-[#666]">{items.length} ejercicios · {totalSets} series por sesión</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
              <Button size="sm" icon="Save" onClick={submit} disabled={!name.trim() || !items.length}>Guardar rutina</Button>
            </div>
          </div>
        )}
      >
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nombre de la rutina">
              <TextInput value={name} onChange={function (event) { setName(event.target.value); }} placeholder="Ej. Torso · Fuerza" maxLength={48} autoFocus />
            </Field>
            <Field label="Enfoque" optional>
              <TextInput value={focus} onChange={function (event) { setFocus(event.target.value); }} placeholder="Pecho · espalda · brazos" maxLength={60} />
            </Field>
          </div>
          <Field label="Descripción" optional>
            <TextInput value={description} onChange={function (event) { setDescription(event.target.value); }} placeholder="Objetivo o notas generales del bloque" maxLength={140} />
          </Field>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-line bg-[#0A0A0A] p-3">
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">Añadir ejercicios</p>
              <div className="mt-2 flex gap-2">
                <div className="relative flex-1">
                  <Icon name="Search" size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#666]" />
                  <input value={query} onChange={function (event) { setQuery(event.target.value); }} placeholder="Buscar…" className={inputClass + ' py-2.5 pl-8 text-[12px]'} />
                </div>
                <Select value={filter} onChange={function (event) { setFilter(event.target.value); }} className="max-w-[130px] py-2.5 text-[10px]">
                  <option value="todos">Músculo</option>
                  {D.MUSCLE_GROUPS.map(function (group) { return <option key={group.id} value={group.id}>{group.label}</option>; })}
                </Select>
              </div>
              <div className="mt-2 max-h-[280px] space-y-1 overflow-y-auto pr-1">
                {filtered.map(function (exercise) {
                  const added = selectedIds.indexOf(exercise.id) >= 0;
                  return (
                    <button
                      key={exercise.id}
                      type="button"
                      onClick={function () { addExercise(exercise); }}
                      disabled={added}
                      className="flex w-full items-center gap-2 rounded-lg border border-transparent px-2.5 py-2 text-left transition hover:border-line hover:bg-[#111] disabled:opacity-45"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] text-white">{exercise.name}</span>
                        <span className="mt-0.5 block text-[8px] uppercase tracking-[.08em] text-[#666]">{getMuscleLabel(exercise.muscle)} · {exercise.equipment}</span>
                      </span>
                      <span className={['grid h-6 w-6 place-items-center rounded-full border', added ? 'border-white bg-white text-black' : 'border-line text-[#777]'].join(' ')}>
                        <Icon name={added ? 'Check' : 'Plus'} size={11} />
                      </span>
                    </button>
                  );
                })}
                {!filtered.length && <p className="p-4 text-center text-[10px] text-[#666]">Sin resultados.</p>}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-[#0A0A0A] p-3">
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">Estructura de la sesión</p>
                <span className="text-[9px] text-[#666]">{items.length}</span>
              </div>
              {items.length ? (
                <div className="mt-2 max-h-[440px] space-y-2 overflow-y-auto pr-1">
                  {items.map(function (item, index) {
                    const exercise = findExercise(allExercises, item.exerciseId);
                    if (!exercise) return null;
                    const countDraft = countDrafts[item.exerciseId];
                    const visibleCount = countDraft !== undefined ? normalizeRoutineSetCount(countDraft) : item.setPlan.length;
                    return (
                      <div key={item.exerciseId} className="rounded-lg border border-line bg-[#111] p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 gap-2">
                            <span className="mt-0.5 text-[9px] font-semibold text-[#5F5F5F]">{String(index + 1).padStart(2, '0')}</span>
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-medium text-white">{exercise.name}</p>
                              <p className="mt-0.5 text-[8px] uppercase tracking-[.08em] text-[#5E5E5E]">{getMuscleLabel(exercise.muscle)} · {visibleCount} series · objetivo {getRoutineRepsLabel(item.setPlan, item.targetReps)}</p>
                            </div>
                          </div>
                          <button type="button" onClick={function () { removeItem(item.exerciseId); }} className="rounded p-1 text-[#666] hover:text-white" aria-label="Quitar ejercicio">
                            <Icon name="X" size={12} />
                          </button>
                        </div>
                        <div className="mt-2 rounded-lg border border-line/80 bg-[#0A0A0A] p-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[8px] uppercase tracking-[.1em] text-[#666]">Series</span>
                              <button
                                type="button"
                                onClick={function () { stepCount(item, -1); }}
                                disabled={visibleCount <= ROUTINE_SET_MIN}
                                className="grid h-7 w-7 place-items-center rounded-md border border-line text-[#A3A3A3] transition hover:border-white/30 hover:text-white disabled:opacity-30"
                                aria-label={'Quitar una serie a ' + exercise.name}
                              >
                                <Icon name="Minus" size={11} />
                              </button>
                              <input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                value={countDraft !== undefined ? countDraft : String(item.setPlan.length)}
                                onChange={function (event) { changeCountDraft(item.exerciseId, event.target.value); }}
                                onFocus={function (event) { event.currentTarget.select(); }}
                                onBlur={function () { commitCount(item); }}
                                onKeyDown={function (event) {
                                  if (event.key === 'Enter') {
                                    event.preventDefault();
                                    commitCount(item);
                                    event.currentTarget.blur();
                                  }
                                }}
                                className="h-7 w-10 rounded-md border border-line bg-[#141414] px-1 text-center text-[11px] font-semibold tabular text-white outline-none transition focus:border-white/50"
                                aria-label={'Cantidad de series de ' + exercise.name}
                              />
                              <button
                                type="button"
                                onClick={function () { stepCount(item, 1); }}
                                disabled={visibleCount >= ROUTINE_SET_MAX}
                                className="grid h-7 w-7 place-items-center rounded-md border border-line text-[#A3A3A3] transition hover:border-white/30 hover:text-white disabled:opacity-30"
                                aria-label={'Añadir una serie a ' + exercise.name}
                              >
                                <Icon name="Plus" size={11} />
                              </button>
                            </div>
                            <span className="text-[8px] text-[#5F5F5F]">1–20 series · peso y reps por serie</span>
                          </div>
                          <div className="mt-2 grid grid-cols-[20px_minmax(0,1fr)_minmax(0,1fr)_22px] items-center gap-1.5 px-0.5 text-[7px] font-semibold uppercase tracking-[.1em] text-[#626262]">
                            <span>#</span>
                            <span>Peso kg</span>
                            <span>Reps</span>
                            <span />
                          </div>
                          <div className="mt-1 space-y-1">
                            {item.setPlan.map(function (set, setIndex) {
                              return (
                                <div key={set.id} className="grid grid-cols-[20px_minmax(0,1fr)_minmax(0,1fr)_22px] items-center gap-1.5">
                                  <span className="text-[9px] font-semibold tabular text-[#666]">{String(setIndex + 1).padStart(2, '0')}</span>
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.5"
                                    value={set.weight}
                                    onChange={function (event) { updatePlanSet(item.exerciseId, set.id, 'weight', event.target.value); }}
                                    placeholder="0"
                                    aria-label={'Peso serie ' + (setIndex + 1) + ' de ' + exercise.name}
                                    className="h-8 w-full rounded-md border border-line bg-[#141414] px-2 text-[11px] font-medium tabular text-white outline-none transition focus:border-white/50"
                                  />
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min="0"
                                    step="1"
                                    value={set.reps}
                                    onChange={function (event) { updatePlanSet(item.exerciseId, set.id, 'reps', event.target.value); }}
                                    placeholder="—"
                                    aria-label={'Repeticiones serie ' + (setIndex + 1) + ' de ' + exercise.name}
                                    className="h-8 w-full rounded-md border border-line bg-[#141414] px-2 text-[11px] font-medium tabular text-white outline-none transition focus:border-white/50"
                                  />
                                  <button
                                    type="button"
                                    onClick={function () { removePlanSet(item.exerciseId, set.id); }}
                                    disabled={item.setPlan.length <= ROUTINE_SET_MIN}
                                    className="grid h-8 w-7 place-items-center rounded-md border border-transparent text-[#666] transition hover:border-line hover:text-white disabled:opacity-25"
                                    aria-label={'Quitar serie ' + (setIndex + 1) + ' de ' + exercise.name}
                                  >
                                    <Icon name="X" size={11} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={function () { addPlanSet(item.exerciseId); }}
                              disabled={item.setPlan.length >= ROUTINE_SET_MAX}
                              className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#343434] px-2 py-1 text-[8px] font-semibold uppercase tracking-[.08em] text-[#888] transition hover:border-white/30 hover:text-white disabled:opacity-30"
                            >
                              <Icon name="Plus" size={10} /> Añadir serie
                            </button>
                            <span className="text-[8px] text-[#5F5F5F]">La nueva hereda peso y reps de la última</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-3 rounded-lg border border-dashed border-line p-5 text-center">
                  <Icon name="Plus" size={16} className="mx-auto text-[#666]" />
                  <p className="mt-2 text-[10px] leading-relaxed text-[#666]">Añade ejercicios desde la lista para construir la secuencia.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </Modal>
    );
  }

  function ActiveSession({ db, updateDb, toast, navigate, allExercises, rest, restRemaining, startRest, pauseRest, resumeRest, dismissRest }) {
    const session = db.activeSession;
    const [now, setNow] = useState(Date.now());
    const [restPreset, setRestPreset] = useState(clamp(db.settings.restDefault || 120, 30, 600));
    const [effortMode, setEffortMode] = useState('rir');
    const [finishOpen, setFinishOpen] = useState(false);
    const [clockOpen, setClockOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [finishNotes, setFinishNotes] = useState(session ? session.notes || '' : '');
    const elapsed = getSessionElapsed(session, now);
    const totals = useMemo(function () { return getSessionTotals(session); }, [session]);
    const completedSets = totals.completedSets;
    const exerciseCount = (session.exercises || []).length;

    useEffect(function () {
      const interval = setInterval(function () { setNow(Date.now()); }, 1000);
      return function () { clearInterval(interval); };
    }, []);

    useEffect(function () {
      setRestPreset(clamp(db.settings.restDefault || 120, 30, 600));
    }, [db.settings.restDefault]);

    if (!session) return null;

    function updateSession(updater) {
      updateDb(function (prev) {
        if (!prev.activeSession) return prev;
        const next = typeof updater === 'function' ? updater(prev.activeSession) : Object.assign({}, prev.activeSession, updater);
        return Object.assign({}, prev, { activeSession: next });
      });
    }

    function updateSet(exerciseIndex, setId, patch) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.map(function (exercise, index) {
            if (index !== exerciseIndex) return exercise;
            return Object.assign({}, exercise, {
              sets: (exercise.sets || []).map(function (set) {
                if (set.id !== setId) return set;
                const next = Object.assign({}, set, patch);
                if (next.completed) {
                  const historicalBest = getBestSetForExercise({ workouts: db.workouts }, exercise.exerciseId);
                  const oneRM = D.estimate1RM(next.weight, next.reps);
                  next.isPr = Boolean(oneRM > 0 && historicalBest && oneRM > historicalBest.oneRM) || Boolean(oneRM > 0 && !historicalBest);
                } else {
                  next.isPr = false;
                }
                return next;
              })
            });
          })
        });
      });
    }

    function toggleDropSet(exerciseIndex, setId, enabled) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.map(function (exercise, index) {
            if (index !== exerciseIndex) return exercise;
            return Object.assign({}, exercise, {
              sets: (exercise.sets || []).map(function (set) {
                if (set.id !== setId) return set;
                const existing = Array.isArray(set.dropSets) ? set.dropSets : [];
                return Object.assign({}, set, {
                  dropSet: Boolean(enabled),
                  dropSets: enabled && !existing.length ? [makeDropSet()] : existing
                });
              })
            });
          })
        });
      });
    }

    function addDropSet(exerciseIndex, setId) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.map(function (exercise, index) {
            if (index !== exerciseIndex) return exercise;
            return Object.assign({}, exercise, {
              sets: (exercise.sets || []).map(function (set) {
                if (set.id !== setId) return set;
                const drops = Array.isArray(set.dropSets) ? set.dropSets : [];
                if (drops.length >= 6) return set;
                return Object.assign({}, set, { dropSet: true, dropSets: drops.concat(makeDropSet()) });
              })
            });
          })
        });
      });
    }

    function updateDropSet(exerciseIndex, setId, dropId, patch) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.map(function (exercise, index) {
            if (index !== exerciseIndex) return exercise;
            return Object.assign({}, exercise, {
              sets: (exercise.sets || []).map(function (set) {
                if (set.id !== setId) return set;
                return Object.assign({}, set, {
                  dropSets: (Array.isArray(set.dropSets) ? set.dropSets : []).map(function (drop) {
                    return drop.id === dropId ? Object.assign({}, drop, patch) : drop;
                  })
                });
              })
            });
          })
        });
      });
    }

    function removeDropSet(exerciseIndex, setId, dropId) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.map(function (exercise, index) {
            if (index !== exerciseIndex) return exercise;
            return Object.assign({}, exercise, {
              sets: (exercise.sets || []).map(function (set) {
                if (set.id !== setId) return set;
                return Object.assign({}, set, {
                  dropSets: (Array.isArray(set.dropSets) ? set.dropSets : []).filter(function (drop) { return drop.id !== dropId; })
                });
              })
            });
          })
        });
      });
    }

    function suggestRest(exercise) {
      const full = findExercise(allExercises, exercise.exerciseId);
      if (full && full.rest) return full.rest;
      return exercise.compound ? 180 : 75;
    }

    function completeSet(exerciseIndex, setId, completed, exercise) {
      const currentExercise = session.exercises[exerciseIndex];
      const currentSet = currentExercise.sets.find(function (set) { return set.id === setId; });
      if (!currentSet) return;
      if (completed && !(Number(currentSet.reps) > 0)) {
        toast('Añade las repeticiones antes de completar la serie.', { kind: 'error', icon: 'Info' });
        return;
      }
      const historicalBest = getBestSetForExercise({ workouts: db.workouts }, exercise.exerciseId);
      const oneRM = D.estimate1RM(currentSet.weight, currentSet.reps);
      updateSet(exerciseIndex, setId, {
        completed: completed,
        isPr: completed && oneRM > 0 && (!historicalBest || oneRM > historicalBest.oneRM)
      });
      if (completed && db.settings.autoRest) {
        if (currentSet.dropSet) {
          toast('Drop set sin descanso.', {
            detail: 'Encadena las descargas y, al terminar, inicia el descanso cuando lo necesites.',
            duration: 3200,
            icon: 'Zap'
          });
        } else {
          startRest(restPreset, exercise.name + ' · descanso base');
          if (suggestRest(exercise) !== restPreset) {
            toast('Descanso de ' + restPreset + ' s iniciado.', {
              detail: 'Sugerencia para este ejercicio: ' + suggestRest(exercise) + ' s.',
              duration: 2600
            });
          }
        }
      }
    }

    function setEffort(exerciseIndex, setId, rawValue) {
      const numeric = clamp(Number(rawValue), 0, 10);
      if (effortMode === 'rir') {
        const rir = clamp(numeric, 0, 5);
        updateSet(exerciseIndex, setId, { rir: rir, rpe: 10 - rir });
      } else {
        const rpe = clamp(numeric, 5, 10);
        updateSet(exerciseIndex, setId, { rpe: rpe, rir: 10 - rpe });
      }
    }

    function addSet(exerciseIndex) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.map(function (exercise, index) {
            if (index !== exerciseIndex) return exercise;
            const sets = exercise.sets || [];
            let seed = null;
            for (let cursor = sets.length - 1; cursor >= 0; cursor -= 1) {
              const candidate = sets[cursor];
              const hasWeight = String(candidate.weight == null ? '' : candidate.weight).trim() !== '';
              const hasReps = String(candidate.reps == null ? '' : candidate.reps).trim() !== '';
              if (hasWeight || hasReps || candidate.completed) {
                seed = candidate;
                break;
              }
            }
            if (!seed && sets.length) seed = sets[sets.length - 1];
            const newSet = makeBlankSet({
              weight: seed && seed.weight != null ? seed.weight : '',
              reps: seed && seed.reps != null ? seed.reps : '',
              rir: seed && seed.rir != null ? seed.rir : 2,
              rpe: seed && seed.rpe != null ? seed.rpe : 8
            });
            return Object.assign({}, exercise, { sets: sets.concat(newSet) });
          })
        });
      });
    }

    function removeSet(exerciseIndex, setId) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.map(function (exercise, index) {
            if (index !== exerciseIndex) return exercise;
            return Object.assign({}, exercise, {
              sets: (exercise.sets || []).filter(function (set) { return set.id !== setId; })
            });
          })
        });
      });
    }

    function removeExercise(exerciseIndex) {
      const exercise = session.exercises[exerciseIndex];
      if (!exercise) return;
      const done = (exercise.sets || []).filter(function (set) { return set.completed; }).length;
      if (done > 0) {
        const confirmed = window.confirm('Este ejercicio tiene series completadas. ¿Quitarlo de la sesión?');
        if (!confirmed) return;
      }
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.filter(function (_, index) { return index !== exerciseIndex; })
        });
      });
    }

    function togglePause() {
      if (session.paused) {
        const pauseDuration = session.pauseStartedAt ? Math.max(0, Date.now() - Number(session.pauseStartedAt)) : 0;
        updateSession(function (current) {
          return Object.assign({}, current, {
            paused: false,
            pauseStartedAt: null,
            accumulatedPauseMs: (Number(current.accumulatedPauseMs) || 0) + pauseDuration
          });
        });
        toast('Cronómetro reanudado.', { icon: 'Play' });
      } else {
        updateSession(function (current) {
          return Object.assign({}, current, { paused: true, pauseStartedAt: Date.now() });
        });
        toast('Cronómetro en pausa.', { icon: 'Pause' });
      }
    }

    function applyClock(minutes, seconds) {
      const target = clamp((Number(minutes) || 0) * 60 + (Number(seconds) || 0), 0, 60 * 60 * 6);
      const nowMs = Date.now();
      const baseEnd = session.paused && session.pauseStartedAt ? Number(session.pauseStartedAt) : nowMs;
      const baseElapsedMs = baseEnd - Number(session.startedAt) - (Number(session.accumulatedPauseMs) || 0);
      updateSession(function (current) {
        return Object.assign({}, current, { elapsedOffsetMs: target * 1000 - baseElapsedMs });
      });
      setNow(nowMs);
      setClockOpen(false);
      toast('Cronómetro ajustado a ' + formatStopwatch(target) + '.');
    }

    function addExerciseToSession(exercise) {
      if ((session.exercises || []).some(function (item) { return item.exerciseId === exercise.id; })) {
        toast('Ese ejercicio ya está en la sesión.', { kind: 'error', icon: 'Info' });
        return;
      }
      addNewExercise(exercise);
    }

    function addNewExercise(exercise) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: (current.exercises || []).concat(Object.assign(snapshotExercise(exercise), {
            targetReps: '8–12',
            sets: [makeBlankSet(), makeBlankSet(), makeBlankSet()]
          }))
        });
      });
      setAddOpen(false);
      toast(exercise.name + ' añadido a la sesión.');
    }

    function finishSession() {
      if (!completedSets) {
        toast('Completa al menos una serie antes de terminar.', { kind: 'error', icon: 'Info' });
        return;
      }
      const finalDuration = Math.max(60, getSessionElapsed(session, Date.now()));
      const workout = Object.assign({}, session, {
        status: 'completed',
        completedAt: Date.now(),
        date: D.toISODate(new Date()),
        durationSec: finalDuration,
        notes: finishNotes.trim(),
        paused: false,
        pauseStartedAt: null
      });
      updateDb(function (prev) {
        return Object.assign({}, prev, {
          activeSession: null,
          workouts: [workout].concat(prev.workouts || [])
        });
      });
      setFinishOpen(false);
      const prs = getSessionTotals(workout).prs;
      toast('Sesión guardada en tu historial.', {
        detail: formatDuration(finalDuration) + ' · ' + totals.completedSets + ' series · ' + formatNumber(totals.volume) + ' kg' + (prs ? ' · ' + prs + ' PR' : ''),
        icon: 'Trophy',
        duration: 5000
      });
      navigate('entrenar');
    }

    function discardSession() {
      const confirmed = window.confirm('¿Descartar esta sesión? Se perderán las series registradas y no aparecerá en tu historial.');
      if (!confirmed) return;
      updateDb(function (prev) { return Object.assign({}, prev, { activeSession: null }); });
      toast('Sesión descartada.');
      navigate('entrenar');
    }

    function saveNotes(value) {
      setFinishNotes(value);
      updateSession(function (current) { return Object.assign({}, current, { notes: value }); });
    }

    const restVisible = rest && rest.visible;
    const restProgress = rest && rest.total ? clamp(restRemaining / rest.total, 0, 1) : 0;

    return (
      <div className="animate-fade-in">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-[.2em] text-[#A3A3A3]">Sesión activa</span>
            <Badge tone="solid">{session.name}</Badge>
            {session.paused && <Badge icon="Pause">En pausa</Badge>}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" icon="ArrowLeft" onClick={discardSession}>Descartar</Button>
            <Button size="sm" icon="CheckCheck" onClick={function () { setFinishOpen(true); }}>Terminar</Button>
          </div>
        </div>

        <section className="overflow-hidden rounded-[26px] border border-white/15 bg-[#0C0C0C] card-sheen">
          <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[.18em] text-[#777]">
                <Icon name="Clock" size={12} />
                Cronómetro global
                <span className="h-px w-6 bg-white/20" />
                {session.paused ? 'Detenido' : 'En marcha'}
              </div>
              <div className="mt-2 flex flex-wrap items-end gap-3">
                <button
                  type="button"
                  onClick={function () { setClockOpen(true); }}
                  className="group flex items-baseline gap-2 rounded-xl text-left focus-ring"
                  title="Editar tiempo transcurrido"
                >
                  <span className={'font-display text-[46px] font-semibold leading-none tracking-[-.07em] tabular sm:text-[58px] ' + (session.paused ? 'text-[#8A8A8A]' : 'text-white')}>{formatStopwatch(elapsed)}</span>
                  <Icon name="Pencil" size={14} className="mb-2 text-[#555] transition group-hover:text-white" />
                </button>
                <span className="mb-1 text-[10px] uppercase tracking-[.12em] text-[#666]">{formatDateLong(new Date())}</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={session.paused ? 'default' : 'secondary'}
                  icon={session.paused ? 'Play' : 'Pause'}
                  onClick={togglePause}
                >
                  {session.paused ? 'Reanudar' : 'Pausar'}
                </Button>
                <Button size="sm" variant="ghost" icon="TimerReset" onClick={function () { setClockOpen(true); }}>Ajustar reloj</Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[430px]">
              <div className="rounded-xl border border-line bg-black/40 p-3">
                <p className="text-[8px] uppercase tracking-[.14em] text-[#6B6B6B]">Volumen</p>
                <p className="mt-1 font-display text-lg font-semibold tracking-[-.04em] tabular">{formatNumber(totals.volume)} <span className="text-[9px] text-[#777]">kg</span></p>
              </div>
              <div className="rounded-xl border border-line bg-black/40 p-3">
                <p className="text-[8px] uppercase tracking-[.14em] text-[#6B6B6B]">Series</p>
                <p className="mt-1 font-display text-lg font-semibold tracking-[-.04em] tabular">{completedSets} <span className="text-[9px] text-[#777]">hechas</span></p>
              </div>
              <div className="rounded-xl border border-line bg-black/40 p-3">
                <p className="text-[8px] uppercase tracking-[.14em] text-[#6B6B6B]">Efectivas</p>
                <p className="mt-1 font-display text-lg font-semibold tracking-[-.04em] tabular">{totals.effectiveSets} <span className="text-[9px] text-[#777]">sets</span></p>
              </div>
              <div className="rounded-xl border border-line bg-black/40 p-3">
                <p className="text-[8px] uppercase tracking-[.14em] text-[#6B6B6B]">PRs</p>
                <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-semibold tracking-[-.04em] tabular">{totals.prs ? <Icon name="Trophy" size={14} /> : null}{totals.prs}</p>
              </div>
            </div>
          </div>

          <div className="border-t border-line bg-black/30 px-5 py-3.5 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">Descanso base</span>
                {[60, 90, 120, 180].map(function (seconds) {
                  const active = Number(restPreset) === seconds;
                  return (
                    <button
                      key={seconds}
                      type="button"
                      onClick={function () {
                        setRestPreset(seconds);
                        updateDb(function (prev) { return Object.assign({}, prev, { settings: Object.assign({}, prev.settings, { restDefault: seconds }) }); });
                      }}
                      className={['rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold tabular transition focus-ring', active ? 'border-white bg-white text-black' : 'border-line bg-[#111] text-[#888] hover:border-white/25 hover:text-white'].join(' ')}
                    >
                      {seconds}s
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5 text-[9px] uppercase tracking-[.1em] text-[#666]">
                  <Icon name={db.settings.autoRest ? 'Volume2' : 'VolumeX'} size={12} />
                  Auto-descanso {db.settings.autoRest ? 'activo' : 'inactivo'}
                </span>
                <span className="text-[9px] uppercase tracking-[.1em] text-[#666]">
                  {allExercises.filter(function (exercise) { return (session.exercises || []).some(function (item) { return item.exerciseId === exercise.id; }); }).some(function (exercise) { return exercise.type === 'compound'; }) ? 'Multi: 120–180 s · Aislamiento: 60–90 s' : 'Aislamiento: 60–90 s'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {restVisible && (
          <div className="sticky top-[72px] z-30 mt-4 flex items-center gap-3 rounded-2xl border border-white/20 bg-[#0D0D0D]/95 p-3 shadow-lift backdrop-blur-xl sm:gap-4 sm:p-4">
            <div className="relative h-12 w-12 shrink-0">
              <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90">
                <circle cx="22" cy="22" r="17" fill="none" stroke="#2A2A2A" strokeWidth="2.5" />
                <circle cx="22" cy="22" r="17" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={2 * Math.PI * 17} strokeDashoffset={2 * Math.PI * 17 * (1 - restProgress)} />
              </svg>
              <span className="absolute inset-0 grid place-items-center font-display text-[10px] font-semibold tabular">{rest.done ? 'OK' : formatStopwatch(restRemaining).slice(3)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">{rest.done ? 'Descanso completo' : 'Descanso en curso'}</p>
              <p className="truncate font-display text-base font-semibold tabular">{rest.done ? 'Vuelve a la serie con intención' : formatStopwatch(restRemaining)}</p>
              {rest.detail && <p className="truncate text-[9px] text-[#666]">{rest.detail}</p>}
            </div>
            {!rest.done && (
              <IconButton icon={rest.paused ? 'Play' : 'Pause'} label={rest.paused ? 'Reanudar descanso' : 'Pausar descanso'} onClick={rest.paused ? resumeRest : pauseRest} />
            )}
            <IconButton icon="X" label="Cerrar descanso" onClick={dismissRest} />
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[.2em] text-[#6D6D6D]">Bloque de hoy</p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-.04em]">Ejercicios</h2>
          </div>
          <Button size="sm" variant="secondary" icon="Plus" onClick={function () { setAddOpen(true); }}>Añadir ejercicio</Button>
        </div>

        <div className="mt-4 space-y-3">
          {(session.exercises || []).length ? session.exercises.map(function (exercise, exerciseIndex) {
            const previous = getPreviousSets(db, exercise.exerciseId, session.startedAt);
            const suggested = suggestRest(exercise);
            const exerciseTotals = getSessionExerciseTotals(exercise);
            return (
              <Card key={exercise.exerciseId} className="overflow-hidden" padded={false}>
                <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="grid h-6 w-6 place-items-center rounded-md border border-line bg-[#151515] text-[9px] font-bold text-[#B8B8B8]">{String(exerciseIndex + 1).padStart(2, '0')}</span>
                      <h3 className="font-display text-[17px] font-semibold tracking-[-.025em] text-white">{exercise.name}</h3>
                      {exercise.compound && <Badge tone="dim">Multi</Badge>}
                    </div>
                    <p className="mt-1.5 text-[10px] text-[#777]">{getMuscleLabel(exercise.muscle)} · {exercise.equipment || 'Libre'} · {exerciseTotals.effective} ef. · {formatNumber(exerciseTotals.volume)} kg</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={function () { startRest(suggested, exercise.name + ' · sugerido'); }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-[#111] px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[.08em] text-[#A3A3A3] transition hover:border-white/25 hover:text-white"
                    >
                      <Icon name="Timer" size={11} /> {suggested}s sugerido
                    </button>
                    <IconButton icon="Trash2" label="Quitar ejercicio" onClick={function () { removeExercise(exerciseIndex); }} />
                  </div>
                </div>

                <div className="border-b border-line bg-[#0A0A0A] px-4 py-2.5 sm:px-5">
                  <div className="flex items-start gap-2 text-[9px] leading-relaxed text-[#666]">
                    <Icon name="Clock" size={11} className="mt-0.5 shrink-0" />
                    {previous && previous.sets.length ? (
                      <span className="min-w-0">
                        <span className="text-[#8C8C8C]">Anterior ({formatDateShort(previous.date)}):</span>{' '}
                        {previous.sets.slice(0, 4).map(function (set) {
                          return (Number(set.weight) > 0 ? set.weight + ' kg' : 'PC') + ' × ' + set.reps;
                        }).join(' · ')}
                        {previous.sets.length > 4 ? ' +' + (previous.sets.length - 4) : ''}
                      </span>
                    ) : (
                      <span>Primera referencia de este ejercicio. Registra con técnica consistente.</span>
                    )}
                  </div>
                </div>

                <div className="px-3 py-3 sm:px-5">
                  <div className="grid grid-cols-[22px_1fr_1fr_1fr_38px_28px] items-center gap-1.5 px-1 pb-2 text-[8px] font-semibold uppercase tracking-[.1em] text-[#626262] sm:gap-3">
                    <span>#</span>
                    <span>Peso kg</span>
                    <span>Reps</span>
                    <span>{effortMode === 'rir' ? 'RIR' : 'RPE'} · DS</span>
                    <span className="text-center">Hecha</span>
                    <span />
                  </div>
                  <div className="space-y-1.5">
                    {(exercise.sets || []).map(function (set, setIndex) {
                      const effortValue = effortMode === 'rir' ? (set.rir == null ? 2 : set.rir) : (set.rpe == null ? 8 : set.rpe);
                      const dropList = Array.isArray(set.dropSets) ? set.dropSets : [];
                      const dropVolume = dropList.reduce(function (total, drop) {
                        return total + (Number(drop.weight) || 0) * (Number(drop.reps) || 0);
                      }, 0);
                      return (
                        <div
                          key={set.id}
                          className={['rounded-xl border transition', set.completed ? 'border-white/20 bg-white/[0.035]' : 'border-line bg-[#0D0D0D]'].join(' ')}
                        >
                          <div className="grid grid-cols-[22px_1fr_1fr_1fr_38px_28px] items-center gap-1.5 px-1 py-1.5 sm:gap-3">
                            <span className={['grid h-6 w-6 place-items-center rounded-md text-[9px] font-bold tabular', set.completed ? 'bg-white text-black' : 'border border-line bg-[#141414] text-[#888]'].join(' ')}>{setIndex + 1}</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="0.5"
                              value={set.weight}
                              onChange={function (event) { updateSet(exerciseIndex, set.id, { weight: event.target.value }); }}
                              placeholder="0"
                              aria-label={'Peso serie ' + (setIndex + 1)}
                              className="h-9 w-full rounded-lg border border-line bg-[#141414] px-2 text-[12px] font-medium tabular text-white outline-none transition focus:border-white/50"
                            />
                            <input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              step="1"
                              value={set.reps}
                              onChange={function (event) { updateSet(exerciseIndex, set.id, { reps: event.target.value }); }}
                              placeholder="—"
                              aria-label={'Repeticiones serie ' + (setIndex + 1)}
                              className="h-9 w-full rounded-lg border border-line bg-[#141414] px-2 text-[12px] font-medium tabular text-white outline-none transition focus:border-white/50"
                            />
                            <div className="flex min-w-0 items-center gap-1">
                              <div className="relative min-w-0 flex-1">
                                <select
                                  value={effortValue}
                                  onChange={function (event) { setEffort(exerciseIndex, set.id, event.target.value); }}
                                  aria-label={(effortMode === 'rir' ? 'RIR' : 'RPE') + ' serie ' + (setIndex + 1)}
                                  className="h-9 w-full appearance-none rounded-lg border border-line bg-[#141414] pl-1.5 pr-4 text-[11px] font-medium tabular text-white outline-none transition focus:border-white/50"
                                >
                                  {(effortMode === 'rir' ? [0, 1, 2, 3, 4, 5] : [10, 9, 8, 7, 6, 5]).map(function (value) {
                                    return <option key={value} value={value}>{value}</option>;
                                  })}
                                </select>
                                <Icon name="ChevronDown" size={9} className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[#666]" />
                              </div>
                              <button
                                type="button"
                                onClick={function () { toggleDropSet(exerciseIndex, set.id, !set.dropSet); }}
                                aria-pressed={Boolean(set.dropSet)}
                                aria-label={(set.dropSet ? 'Desactivar' : 'Activar') + ' drop set en la serie ' + (setIndex + 1)}
                                title={set.dropSet ? 'Desactivar drop set' : 'Activar drop set'}
                                className={['h-9 w-6 shrink-0 rounded-md border text-[7px] font-bold uppercase tracking-[.04em] transition focus-ring', set.dropSet ? 'border-[#F59E0B] bg-[#F59E0B] text-black' : 'border-line bg-[#141414] text-[#777] hover:border-[#F59E0B]/60 hover:text-[#FBBF24]'].join(' ')}
                              >
                                DS
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={function () { completeSet(exerciseIndex, set.id, !set.completed, exercise); }}
                              aria-label={set.completed ? 'Desmarcar serie' : 'Completar serie'}
                              className={['grid h-8 w-8 place-items-center rounded-lg border transition focus-ring', set.completed ? 'border-white bg-white text-black' : 'border-line bg-[#141414] text-[#666] hover:border-white/40 hover:text-white'].join(' ')}
                            >
                              <Icon name={set.completed ? 'Check' : 'Circle'} size={14} strokeWidth={2.2} />
                            </button>
                            <button
                              type="button"
                              onClick={function () { removeSet(exerciseIndex, set.id); }}
                              aria-label="Eliminar serie"
                              className="grid h-7 w-7 place-items-center rounded-md text-[#555] transition hover:text-white disabled:opacity-25"
                            >
                              <Icon name="X" size={12} />
                            </button>
                          </div>
                          {set.dropSet && (
                            <div className="mx-1.5 mb-2 rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/[0.06] p-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-1 text-[7px] font-bold uppercase tracking-[.12em] text-[#FBBF24]">
                                  <Icon name="Flame" size={9} /> Drop set
                                </span>
                                <span className="text-[8px] leading-relaxed text-[#9A855A]">Sin descanso tras la serie principal</span>
                              </div>
                              <div className="mt-2 grid grid-cols-[16px_1fr_1fr_22px] items-center gap-1.5 px-0.5 text-[7px] font-semibold uppercase tracking-[.1em] text-[#8A7448]">
                                <span>#</span>
                                <span>Peso kg</span>
                                <span>Reps</span>
                                <span />
                              </div>
                              <div className="mt-1 space-y-1">
                                {dropList.map(function (drop, dropIndex) {
                                  return (
                                    <div key={drop.id} className="grid grid-cols-[16px_1fr_1fr_22px] items-center gap-1.5">
                                      <span className="text-[9px] font-semibold tabular text-[#8A7448]">{dropIndex + 1}</span>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="0.5"
                                        value={drop.weight}
                                        onChange={function (event) { updateDropSet(exerciseIndex, set.id, drop.id, { weight: event.target.value }); }}
                                        placeholder="0"
                                        aria-label={'Peso descarga ' + (dropIndex + 1) + ' de la serie ' + (setIndex + 1)}
                                        className="h-8 w-full rounded-md border border-[#F59E0B]/25 bg-[#141414] px-2 text-[11px] font-medium tabular text-white outline-none transition focus:border-[#F59E0B]/70"
                                      />
                                      <input
                                        type="number"
                                        inputMode="numeric"
                                        min="0"
                                        step="1"
                                        value={drop.reps}
                                        onChange={function (event) { updateDropSet(exerciseIndex, set.id, drop.id, { reps: event.target.value }); }}
                                        placeholder="—"
                                        aria-label={'Repeticiones descarga ' + (dropIndex + 1) + ' de la serie ' + (setIndex + 1)}
                                        className="h-8 w-full rounded-md border border-[#F59E0B]/25 bg-[#141414] px-2 text-[11px] font-medium tabular text-white outline-none transition focus:border-[#F59E0B]/70"
                                      />
                                      <button
                                        type="button"
                                        onClick={function () { removeDropSet(exerciseIndex, set.id, drop.id); }}
                                        aria-label={'Quitar descarga ' + (dropIndex + 1) + ' de la serie ' + (setIndex + 1)}
                                        className="grid h-8 w-6 place-items-center rounded-md text-[#8A7448] transition hover:bg-white/[0.06] hover:text-white"
                                      >
                                        <Icon name="X" size={11} />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={function () { addDropSet(exerciseIndex, set.id); }}
                                  disabled={dropList.length >= 6}
                                  className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#F59E0B]/40 px-2 py-1 text-[8px] font-semibold uppercase tracking-[.08em] text-[#D6A94A] transition hover:border-[#F59E0B] hover:text-[#FBBF24] disabled:opacity-30"
                                >
                                  <Icon name="Plus" size={10} /> Añadir descarga
                                </button>
                                <span className="text-[8px] text-[#8A7448]">{dropList.length}/6 descargas · +{formatNumber(dropVolume)} kg</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {!(exercise.sets || []).length && (
                    <div className="rounded-lg border border-dashed border-line px-3 py-3 text-center text-[10px] text-[#777]">
                      Sin series en este ejercicio. Añade una cuando estés listo.
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
                    <button type="button" onClick={function () { addSet(exerciseIndex); }} title="La nueva serie hereda la última carga registrada" className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#343434] px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[.08em] text-[#888] transition hover:border-white/30 hover:text-white">
                      <Icon name="Plus" size={11} /> Añadir serie
                    </button>
                    <span className="flex items-center gap-2 text-[9px] text-[#626262]">
                      {setPrBadge(exercise)}
                      <span>{exerciseTotals.completed} completadas · {exerciseTotals.effective} efectivas</span>
                    </span>
                  </div>
                  {exercise.cue && (
                    <div className="mt-2 flex items-start gap-2 rounded-lg border border-line/70 bg-[#0A0A0A] px-2.5 py-2">
                      <Icon name="Info" size={11} className="mt-0.5 shrink-0 text-[#5E5E5E]" />
                      <p className="text-[9px] leading-relaxed text-[#747474]">{exercise.cue}</p>
                    </div>
                  )}
                </div>
              </Card>
            );
          }) : (
            <EmptyState
              icon="Dumbbell"
              title="La sesión está vacía"
              description="Añade tu primer ejercicio. Puedes combinar ejercicios de la biblioteca con tus variantes personalizadas."
              action={<Button icon="Plus" onClick={function () { setAddOpen(true); }}>Añadir ejercicio</Button>}
            />
          )}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={function () { setAddOpen(true); }} className="flex items-center justify-between gap-4 rounded-2xl border border-dashed border-[#303030] bg-[#080808] p-4 text-left transition hover:border-white/30">
            <span>
              <span className="block text-[12px] font-medium text-white">Añadir otro ejercicio</span>
              <span className="mt-0.5 block text-[9px] text-[#666]">Biblioteca de 146 bases + tus custom</span>
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-full border border-line text-[#888]"><Icon name="Plus" size={14} /></span>
          </button>
          <button type="button" onClick={function () { setFinishOpen(true); }} className="flex items-center justify-between gap-4 rounded-2xl border border-white/20 bg-[#111] p-4 text-left transition hover:border-white/45">
            <span>
              <span className="block text-[12px] font-medium text-white">Terminar y guardar</span>
              <span className="mt-0.5 block text-[9px] text-[#666]">{completedSets} series completadas · {totals.effectiveSets} efectivas</span>
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-black"><Icon name="CheckCheck" size={14} /></span>
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl border border-line bg-[#0A0A0A] p-1">
            <span className="px-2 text-[8px] font-semibold uppercase tracking-[.1em] text-[#666]">Esfuerzo</span>
            {[{ id: 'rir', label: 'RIR' }, { id: 'rpe', label: 'RPE' }].map(function (option) {
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={function () { setEffortMode(option.id); }}
                  className={['rounded-lg px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[.1em] transition', effortMode === option.id ? 'bg-white text-black' : 'text-[#777] hover:text-white'].join(' ')}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <p className="text-[9px] leading-relaxed text-[#666]">
            Una serie es efectiva si RIR ≤ 3 o RPE ≥ 7. El peso es la carga externa total movida.
          </p>
        </div>

        <Modal
          open={finishOpen}
          onClose={function () { setFinishOpen(false); }}
          title="Terminar sesión"
          subtitle="Guardar en el historial"
          footer={(
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[9px] leading-relaxed text-[#666]">Se guardará con el tiempo actual. Las series incompletas no cuentan para volumen.</p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={function () { setFinishOpen(false); }}>Seguir entrenando</Button>
                <Button size="sm" icon="CheckCheck" onClick={finishSession}>Guardar sesión</Button>
              </div>
            </div>
          )}
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StatTile label="Duración" value={Math.max(1, Math.round(elapsed / 60))} suffix="min" icon="Clock" />
            <StatTile label="Volumen" value={formatNumber(totals.volume)} suffix="kg" icon="Activity" />
            <StatTile label="Series" value={completedSets} suffix={totals.effectiveSets + ' ef.'} icon="CheckCheck" />
            <StatTile label="PRs" value={totals.prs} suffix="récords" icon="Trophy" />
          </div>
          <div className="mt-4 space-y-2">
            {(session.exercises || []).filter(function (exercise) { return (exercise.sets || []).some(function (set) { return set.completed; }); }).map(function (exercise) {
              return (
                <div key={exercise.exerciseId} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-[#0F0F0F] px-3 py-2">
                  <span className="truncate text-[11px] text-[#D4D4D4]">{exercise.name}</span>
                  <span className="shrink-0 text-[9px] tabular text-[#777]">{getSessionExerciseTotals(exercise).completed} × {getSessionExerciseTotals(exercise).effective} ef.</span>
                </div>
              );
            })}
          </div>
          <Field label="Notas de la sesión" optional className="mt-4">
            <TextArea value={finishNotes} onChange={function (event) { saveNotes(event.target.value); }} placeholder="Sensaciones, técnica, energía o un ajuste para la próxima…" rows={3} />
          </Field>
        </Modal>

        <ClockModal open={clockOpen} onClose={function () { setClockOpen(false); }} elapsed={elapsed} onSave={applyClock} />
        <AddExerciseToSessionModal open={addOpen} onClose={function () { setAddOpen(false); }} allExercises={allExercises} onAdd={addExerciseToSession} />
      </div>
    );
  }

  function setPrBadge(exercise) {
    const prs = (exercise.sets || []).filter(function (set) { return set.completed && set.isPr; }).length;
    if (!prs) return null;
    return <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-[.08em] text-white"><Icon name="Trophy" size={10} /> {prs} PR</span>;
  }

  function ClockModal({ open, onClose, elapsed, onSave }) {
    const [minutes, setMinutes] = useState('0');
    const [seconds, setSeconds] = useState('0');
    useEffect(function () {
      if (!open) return;
      setMinutes(String(Math.floor(elapsed / 60)));
      setSeconds(String(elapsed % 60));
    }, [open, elapsed]);
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Ajustar cronómetro"
        subtitle="Tiempo transcurrido"
        size="sm"
        footer={(
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
            <Button size="sm" icon="Save" onClick={function () { onSave(minutes, seconds); }}>Aplicar</Button>
          </div>
        )}
      >
        <p className="text-[11px] leading-relaxed text-[#8C8C8C]">Corrige el tiempo si empezaste a registrar tarde o pausaste sin usar el botón. El ajuste no modifica las series ni el volumen.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field label="Minutos">
            <TextInput type="number" inputMode="numeric" min="0" max="360" value={minutes} onChange={function (event) { setMinutes(event.target.value); }} />
          </Field>
          <Field label="Segundos">
            <TextInput type="number" inputMode="numeric" min="0" max="59" value={seconds} onChange={function (event) { setSeconds(event.target.value); }} />
          </Field>
        </div>
        <div className="mt-4 rounded-xl border border-line bg-[#0A0A0A] px-3 py-2.5 text-center">
          <p className="font-display text-2xl font-semibold tabular">{formatStopwatch((Number(minutes) || 0) * 60 + (Number(seconds) || 0))}</p>
        </div>
      </Modal>
    );
  }

  function AddExerciseToSessionModal({ open, onClose, allExercises, onAdd }) {
    const [query, setQuery] = useState('');
    const [muscle, setMuscle] = useState('todos');
    useEffect(function () {
      if (open) {
        setQuery('');
        setMuscle('todos');
      }
    }, [open]);
    const results = useMemo(function () {
      const needle = AI.normalizeText(query);
      return allExercises.filter(function (exercise) {
        return (!needle || AI.normalizeText(exercise.name).indexOf(needle) >= 0) && (muscle === 'todos' || exercise.muscle === muscle);
      }).slice(0, 60);
    }, [allExercises, query, muscle]);
    return (
      <Modal open={open} onClose={onClose} title="Añadir ejercicio" subtitle="Sesión activa" size="lg">
        <div className="grid gap-2 sm:grid-cols-[1fr_200px]">
          <div className="relative">
            <Icon name="Search" size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666]" />
            <input value={query} onChange={function (event) { setQuery(event.target.value); }} placeholder="Buscar en la biblioteca…" className={inputClass + ' pl-10'} autoFocus />
          </div>
          <Select value={muscle} onChange={function (event) { setMuscle(event.target.value); }}>
            <option value="todos">Todos los músculos</option>
            {D.MUSCLE_GROUPS.map(function (group) { return <option key={group.id} value={group.id}>{group.label}</option>; })}
          </Select>
        </div>
        <div className="mt-3 max-h-[55dvh] space-y-1.5 overflow-y-auto pr-1">
          {results.map(function (exercise) {
            return (
              <button
                key={exercise.id}
                type="button"
                onClick={function () { onAdd(exercise); }}
                className="flex w-full items-center gap-3 rounded-xl border border-line bg-[#0F0F0F] p-3 text-left transition hover:border-white/25 hover:bg-[#141414]"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-[#151515] text-[#B8B8B8]"><Icon name="Dumbbell" size={14} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium text-white">{exercise.name}</span>
                  <span className="mt-0.5 block text-[8px] uppercase tracking-[.08em] text-[#666]">{getMuscleLabel(exercise.muscle)} · {exercise.equipment} · {exercise.type === 'compound' ? 'Multiarticular' : 'Aislamiento'}</span>
                </span>
                <span className="grid h-7 w-7 place-items-center rounded-full border border-line text-[#888]"><Icon name="Plus" size={12} /></span>
              </button>
            );
          })}
          {!results.length && <p className="rounded-xl border border-dashed border-line p-5 text-center text-[11px] text-[#777]">No hay ejercicios con ese filtro.</p>}
        </div>
      </Modal>
    );
  }

  function ProfileModal({ open, onClose, db, onSave }) {
    const [form, setForm] = useState({});
    useEffect(function () {
      if (!open) return;
      setForm({
        name: db.profile.name || '',
        age: String(db.profile.age || 28),
        sex: db.profile.sex || 'masculino',
        weight: String(db.profile.weight || 75),
        height: String(db.profile.height || 175),
        level: db.profile.level || 'intermedio',
        goal: db.profile.goal || 'recomposicion',
        activity: db.profile.activity || 'moderado',
        trainingDays: String(db.profile.trainingDays || 3)
      });
    }, [open, db.profile]);
    const latestMeasurement = D.getLatestMeasurement(db.measurements);
    const band = D.getAgeBand(form.age);
    function update(key, value) {
      setForm(function (prev) { return Object.assign({}, prev, { [key]: value }); });
    }
    const valid = Boolean(form.name && form.name.trim() && Number(form.age) >= 13 && Number(form.age) <= 100 && Number(form.weight) > 25 && Number(form.height) > 100);
    function submit() {
      if (!valid) return;
      onSave({
        name: form.name.trim(),
        age: clamp(Number(form.age), 13, 100),
        sex: form.sex,
        weight: clamp(Number(form.weight), 25, 400),
        height: clamp(Number(form.height), 100, 250),
        level: form.level,
        goal: form.goal,
        activity: form.activity,
        trainingDays: clamp(Number(form.trainingDays) || 3, 1, 7)
      });
    }
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Tu perfil"
        subtitle="Datos que personalizan los motores"
        size="lg"
        footer={(
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xs text-[9px] leading-relaxed text-[#666]">Los estándares de fuerza se ajustan por sexo y edad. No sustituyen una evaluación clínica.</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
              <Button size="sm" icon="Save" onClick={submit} disabled={!valid}>Guardar perfil</Button>
            </div>
          </div>
        )}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre">
            <TextInput value={form.name || ''} onChange={function (event) { update('name', event.target.value); }} maxLength={40} placeholder="Tu nombre" />
          </Field>
          <Field label="Edad" hint={band ? band.label + '. ' + band.advice : undefined}>
            <TextInput type="number" inputMode="numeric" min="13" max="100" value={form.age || ''} onChange={function (event) { update('age', event.target.value); }} />
          </Field>
          <Field label="Sexo" hint="Se usa para los umbrales de referencia de fuerza.">
            <Select value={form.sex} onChange={function (event) { update('sex', event.target.value); }}>
              <option value="masculino">Masculino</option>
              <option value="femenino">Femenino</option>
            </Select>
          </Field>
          <Field label="Nivel de experiencia">
            <Select value={form.level} onChange={function (event) { update('level', event.target.value); }}>
              {D.EXPERIENCE_LEVELS.map(function (level) { return <option key={level.id} value={level.id}>{level.label}</option>; })}
            </Select>
          </Field>
          <Field label="Peso corporal (kg)" hint={latestMeasurement ? 'Última medición: ' + latestMeasurement.weight + ' kg el ' + formatDateMedium(latestMeasurement.date) + '.' : 'Registra medidas para que la tendencia se actualice.'}>
            <TextInput type="number" inputMode="decimal" min="25" max="400" step="0.1" value={form.weight || ''} onChange={function (event) { update('weight', event.target.value); }} />
          </Field>
          <Field label="Altura (cm)">
            <TextInput type="number" inputMode="decimal" min="100" max="250" value={form.height || ''} onChange={function (event) { update('height', event.target.value); }} />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Objetivo principal">
            <div className="grid gap-2 sm:grid-cols-3">
              {D.GOALS.map(function (goal) {
                const active = form.goal === goal.id;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={function () { update('goal', goal.id); }}
                    className={['rounded-xl border p-3 text-left transition', active ? 'border-white bg-white text-black' : 'border-line bg-[#101010] text-white hover:border-white/25'].join(' ')}
                  >
                    <span className="text-[11px] font-semibold">{goal.short}</span>
                    <span className={['mt-1 block text-[9px] leading-relaxed', active ? 'text-black/65' : 'text-[#777]'].join(' ')}>{goal.detail}</span>
                  </button>
                );
              })}
            </div>
          </Field>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Actividad diaria">
            <Select value={form.activity} onChange={function (event) { update('activity', event.target.value); }}>
              {D.ACTIVITY_LEVELS.map(function (activity) { return <option key={activity.id} value={activity.id}>{activity.label}</option>; })}
            </Select>
          </Field>
          <Field label="Días de entrenamiento / semana">
            <Select value={form.trainingDays} onChange={function (event) { update('trainingDays', event.target.value); }}>
              {[1, 2, 3, 4, 5, 6, 7].map(function (day) { return <option key={day} value={day}>{day} {day === 1 ? 'día' : 'días'}</option>; })}
            </Select>
          </Field>
        </div>
      </Modal>
    );
  }

  function SettingsModal({ open, onClose, db, session, online, standalone, installAvailable, onInstall, onSave, onExport, onImport, onReset, onLogout, toast }) {
    const [tab, setTab] = useState('general');
    const [form, setForm] = useState({});
    const [showKey, setShowKey] = useState(false);
    const fileRef = useRef(null);
    const latestMeasurement = D.getLatestMeasurement(db.measurements);
    const isGuest = !session || session.type === 'guest';
    useEffect(function () {
      if (!open) return;
      setTab('general');
      setForm({
        restDefault: String(db.settings.restDefault || 120),
        sound: Boolean(db.settings.sound),
        autoRest: Boolean(db.settings.autoRest),
        apiEnabled: Boolean(db.settings.apiEnabled),
        apiKey: db.settings.apiKey || '',
        apiEndpoint: db.settings.apiEndpoint || 'https://api.openai.com/v1/chat/completions',
        apiModel: db.settings.apiModel || 'gpt-4o-mini'
      });
      setShowKey(false);
    }, [open, db.settings]);
    function update(key, value) {
      setForm(function (prev) { return Object.assign({}, prev, { [key]: value }); });
    }
    function submit() {
      onSave({
        restDefault: clamp(Number(form.restDefault) || 120, 30, 600),
        sound: Boolean(form.sound),
        autoRest: Boolean(form.autoRest),
        apiEnabled: Boolean(form.apiEnabled),
        apiKey: String(form.apiKey || '').trim(),
        apiEndpoint: String(form.apiEndpoint || '').trim() || 'https://api.openai.com/v1/chat/completions',
        apiModel: String(form.apiModel || '').trim() || 'gpt-4o-mini'
      });
    }
    function chooseFile() {
      if (fileRef.current) fileRef.current.click();
    }
    function handleFile(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        onImport(String(reader.result || ''));
        event.target.value = '';
      };
      reader.onerror = function () { toast('No se pudo leer el archivo.', { kind: 'error' }); };
      reader.readAsText(file);
    }
    const mediaInstalled = standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Ajustes"
        subtitle="Preferencias y datos locales"
        size="lg"
        footer={(
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[9px] text-[#666]">Versión {D.APP_VERSION} · almacenamiento local</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>Cerrar</Button>
              <Button size="sm" icon="Save" onClick={submit}>Guardar ajustes</Button>
            </div>
          </div>
        )}
      >
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'general', label: 'General', icon: 'SlidersHorizontal' },
            { id: 'api', label: 'IA externa', icon: 'Cpu' },
            { id: 'data', label: 'Datos & app', icon: 'CloudDownload' }
          ]}
          className="mb-5"
        />

        {tab === 'general' && (
          <div className="space-y-4">
            <Field label="Descanso predeterminado" hint="Se usa al completar una serie si el auto-descanso está activo.">
              <Segmented
                value={String(form.restDefault)}
                onChange={function (value) { update('restDefault', value); }}
                options={[{ id: '60', label: '60 s' }, { id: '90', label: '90 s' }, { id: '120', label: '120 s' }, { id: '180', label: '180 s' }]}
              />
            </Field>
            <Toggle checked={form.autoRest} onChange={function (value) { update('autoRest', value); }} label="Auto-descanso al completar series" description="Lanza el cronómetro de descanso automáticamente. Puedes pausarlo o cerrarlo." />
            <Toggle checked={form.sound} onChange={function (value) { update('sound', value); }} label="Señal sonora suave" description="Un doble tono discreto al terminar el descanso. Requiere interacción previa con la app." />
            <div className="rounded-2xl border border-line bg-[#0A0A0A] p-4">
              <div className="flex items-start gap-3">
                <Icon name="Scale" size={16} className="mt-0.5 shrink-0 text-[#A3A3A3]" />
                <div>
                  <p className="text-[11px] font-semibold text-white">Peso de referencia para estándares</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#777]">{latestMeasurement ? latestMeasurement.weight + ' kg, según la última medición del ' + formatDateMedium(latestMeasurement.date) + '.' : 'Sin mediciones. Se usa el peso del perfil: ' + db.profile.weight + ' kg.'} Los ratios de fuerza se calculan con el peso de la medición más reciente.</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-[#0A0A0A] p-4">
              <div className="flex items-start gap-3">
                <Icon name="Ruler" size={16} className="mt-0.5 shrink-0 text-[#A3A3A3]" />
                <div>
                  <p className="text-[11px] font-semibold text-white">Perfil activo</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#777]">{db.profile.name} · {db.profile.age} años · {db.profile.weight} kg · {db.profile.height} cm · nivel {db.profile.level}. Edita estos datos desde el avatar de la cabecera.</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#111] p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-[12px] font-bold text-black">{safeInitial(db.profile.name)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold text-white">{db.profile.name}</p>
                    <Badge tone={isGuest ? 'dim' : 'solid'} icon={isGuest ? 'Sparkles' : 'ShieldCheck'}>{isGuest ? 'Invitado / demo' : 'Cuenta local'}</Badge>
                  </div>
                  <p className="mt-1 truncate text-[10px] leading-relaxed text-[#8A8A8A]">{isGuest ? 'Los datos de la demo viven en este navegador y no se mezclan con otras cuentas.' : 'Identificador: ' + (session.identifier || '—') + ' · datos en ' + getUserDataKey(session.id)}</p>
                  <button type="button" onClick={onLogout} className="mt-2.5 inline-flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-white hover:text-[#BFBFBF]">
                    <Icon name="LogOut" size={12} /> Cerrar sesión
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'api' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/15 bg-[#111] p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-black"><Icon name="ShieldCheck" size={17} /></span>
                <div>
                  <p className="text-[12px] font-semibold text-white">Los motores locales siempre funcionan</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#8A8A8A]">Las dos IA especializadas (hipertrofia y nutrición ecuatoriana) tienen bases de evidencia offline. La API externa es opcional y solo amplía la redacción, nunca desbloquea la app.</p>
                </div>
              </div>
            </div>
            <Toggle checked={form.apiEnabled} onChange={function (value) { update('apiEnabled', value); }} label="Activar motor externo compatible con OpenAI" description="Las preguntas de dominio y el contexto de tu perfil se enviarán al endpoint configurado." />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="API Key" className="sm:col-span-2" hint="Se guarda en localStorage de este navegador. No la compartas en capturas ni en repositorios públicos.">
                <div className="flex gap-2">
                  <TextInput type={showKey ? 'text' : 'password'} value={form.apiKey || ''} onChange={function (event) { update('apiKey', event.target.value); }} placeholder="sk-…" autoComplete="off" spellCheck="false" />
                  <IconButton icon={showKey ? 'EyeOff' : 'Eye'} label={showKey ? 'Ocultar API Key' : 'Mostrar API Key'} onClick={function () { setShowKey(!showKey); }} />
                </div>
              </Field>
              <Field label="Modelo">
                <TextInput value={form.apiModel || ''} onChange={function (event) { update('apiModel', event.target.value); }} placeholder="gpt-4o-mini" spellCheck="false" />
              </Field>
              <Field label="Endpoint compatible">
                <TextInput value={form.apiEndpoint || ''} onChange={function (event) { update('apiEndpoint', event.target.value); }} placeholder="https://api.openai.com/v1/chat/completions" spellCheck="false" />
              </Field>
            </div>
            <div className="rounded-xl border border-dashed border-[#333] bg-[#0A0A0A] p-3.5">
              <p className="text-[10px] leading-relaxed text-[#777]">Formato esperado: <span className="text-[#CFCFCF]">POST /chat/completions</span> con <span className="text-[#CFCFCF]">choices[0].message.content</span>. La app no envía tu API Key a ningún servidor propio: se usa directamente desde el navegador.</p>
            </div>
          </div>
        )}

        {tab === 'data' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
                <p className="text-[8px] uppercase tracking-[.14em] text-[#666]">Sesiones guardadas</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular">{(db.workouts || []).length}</p>
              </div>
              <div className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
                <p className="text-[8px] uppercase tracking-[.14em] text-[#666]">Mediciones</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular">{(db.measurements || []).length}</p>
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-[#0A0A0A] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-white">Backup completo en JSON</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#777]">Incluye perfil, entrenos, medidas, rutinas, plan nutricional e informes. Importa solo archivos creados por MyTrack.</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="secondary" icon="Download" onClick={onExport}>Exportar</Button>
                  <Button size="sm" icon="Upload" onClick={chooseFile}>Importar</Button>
                </div>
              </div>
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleFile} />
            </div>
            <div className="rounded-2xl border border-line bg-[#0A0A0A] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-white">Instalar MyTrack</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#777]">{mediaInstalled ? 'La app ya está instalada o abierta en modo standalone.' : online ? 'Añádela a tu pantalla de inicio y úsala como PWA también sin conexión.' : 'Conéctate una vez para que el service worker guarde los recursos y después podrás abrirla offline.'}</p>
                </div>
                <Button size="sm" variant={mediaInstalled ? 'ghost' : 'default'} icon="CloudDownload" onClick={onInstall} disabled={mediaInstalled}>{mediaInstalled ? 'Instalada' : installAvailable ? 'Instalar' : 'Cómo instalar'}</Button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-[#0A0A0A] p-4">
              <div>
                <p className="text-[11px] font-semibold text-white">Estado de conexión</p>
                <p className="mt-1 flex items-center gap-1.5 text-[10px] text-[#777]"><Icon name={online ? 'Wifi' : 'WifiOff'} size={11} /> {online ? 'En línea' : 'Offline · los datos se guardan localmente'}</p>
              </div>
              <Badge icon="ShieldCheck">local-first</Badge>
            </div>
            <div className="rounded-2xl border border-dashed border-[#3A3A3A] p-4">
              <p className="text-[11px] font-semibold text-white">Zona de riesgo</p>
              <p className="mt-1 text-[10px] leading-relaxed text-[#777]">{isGuest ? 'Restaurar el ejemplo reemplaza el historial de la sesión invitada. Exporta un backup antes de continuar.' : 'Restablecer la cuenta borra entrenos, medidas, rutinas personalizadas, plan nutricional e informes. El perfil de acceso y la contraseña se conservan. Exporta un backup antes de continuar.'}</p>
              <Button size="sm" variant="danger" icon="RotateCcw" onClick={onReset} className="mt-3">{isGuest ? 'Restaurar datos demo' : 'Restablecer mi cuenta'}</Button>
            </div>
          </div>
        )}
      </Modal>
    );
  }

  const BODY_BASE_PATHS = {
    head: 'M100 14 C110 14 118 22 119 34 C120 45 116 55 110 62 C107 66 104 67 100 67 C96 67 93 66 90 62 C84 55 80 45 81 34 C82 22 90 14 100 14 Z',
    neck: 'M90 56 L86 76 C86 87 92 93 100 93 C108 93 114 87 114 76 L110 56 Z',
    torso: 'M100 80 C109 80 118 82 127 86 C136 90 145 94 151 101 C157 108 160 117 159 127 C158 137 153 145 148 154 C143 163 141 174 140 185 C139 196 137 207 135 217 C133 227 133 237 136 246 C138 253 135 259 128 261 L113 263 L108 273 L92 273 L87 263 L72 261 C65 259 62 253 64 246 C67 237 67 227 65 217 C63 207 61 196 60 185 C59 174 57 163 52 154 C47 145 42 137 41 127 C40 117 43 108 49 101 C55 94 64 90 73 86 C82 82 91 80 100 80 Z',
    arm: 'M144 91 C154 89 163 95 168 105 C173 116 177 128 176 141 C175 153 172 165 171 176 C170 187 169 198 169 209 C169 220 168 231 168 242 C168 253 167 264 168 275 C169 285 171 295 172 304 C173 312 171 318 166 319 C161 320 158 314 157 307 C155 298 154 288 153 278 C152 267 150 256 149 245 C148 234 147 223 147 212 C147 201 148 190 149 179 C150 168 150 157 149 146 C148 136 146 126 144 116 C143 107 141 97 144 91 Z',
    leg: 'M101 264 C112 262 123 265 132 272 C141 280 146 292 148 306 C150 320 147 334 142 346 C138 356 135 365 135 375 C135 386 137 397 139 409 C141 421 141 433 138 443 C136 451 133 459 129 464 L135 476 C137 482 134 486 128 487 L115 487 C111 482 110 476 113 470 C116 462 116 454 115 446 C113 434 111 422 111 410 C111 398 113 386 114 374 C115 362 114 350 112 338 C110 326 106 314 105 301 C104 290 102 277 101 264 Z'
  };

  const FRONT_MUSCLES = [
    {
      group: 'pecho',
      label: 'Pectoral mayor',
      paths: [
        'M101 96 C112 94 125 97 136 103 C142 107 144 114 141 122 C136 132 125 138 114 137 C107 136 102 131 101 126 Z'
      ]
    },
    {
      group: 'hombroAnterior',
      label: 'Deltoides anterior',
      paths: ['M134 89 C141 87 148 91 152 99 C155 107 153 115 148 119 C143 123 138 119 135 112 C132 105 131 95 134 89 Z']
    },
    {
      group: 'hombroLateral',
      label: 'Deltoides lateral',
      paths: ['M149 94 C157 92 165 98 169 108 C173 119 171 130 165 136 C159 141 153 136 150 128 C147 119 146 104 149 94 Z']
    },
    {
      group: 'biceps',
      label: 'Bíceps braquial',
      paths: [
        'M144 125 C153 121 163 128 168 138 C172 149 171 162 167 175 C164 184 158 189 154 186 C150 183 147 174 147 163 C147 152 143 138 144 125 Z'
      ]
    },
    {
      group: 'core',
      label: 'Recto abdominal y oblicuos',
      paths: [
        'M101 145 C105 145 109 147 112 150 L111 158 C108 161 104 161 101 159 Z',
        'M101 163 C105 163 109 165 112 168 L111 177 C108 180 104 180 101 178 Z',
        'M101 182 C105 182 109 184 112 187 L111 196 C108 199 104 199 101 197 Z',
        'M101 201 C105 201 109 203 112 206 L109 220 C107 229 104 233 101 231 Z',
        'M113 147 C119 153 123 162 125 173 C127 185 126 198 122 211 C120 220 117 227 113 231 L111 224 C114 214 115 201 114 189 C113 177 112 162 111 153 Z'
      ]
    },
    {
      group: 'cuadriceps',
      label: 'Cuádriceps',
      paths: [
        'M103 269 C113 265 126 268 136 276 C145 284 149 297 147 311 C145 325 141 339 135 350 C131 356 126 355 122 349 C116 340 111 328 107 315 C104 302 102 285 103 269 Z'
      ]
    },
    {
      group: 'pantorrillas',
      label: 'Tibial anterior y pantorrilla',
      paths: [
        'M103 365 C111 361 121 365 126 373 C132 383 133 397 128 409 C124 418 118 421 114 415 C108 407 103 396 102 385 C101 376 101 369 103 365 Z'
      ]
    }
  ];

  const BACK_MUSCLES = [
    {
      group: 'espaldaAlta',
      label: 'Trapecio y espalda alta',
      paths: [
        'M101 82 C113 82 128 87 139 93 C143 95 142 100 137 99 C128 95 119 96 113 101 C108 105 105 113 104 121 C103 127 102 131 101 132 Z',
        'M101 127 C107 134 112 143 115 153 C117 160 115 166 111 167 C107 162 103 151 101 138 Z'
      ]
    },
    {
      group: 'dorsales',
      label: 'Dorsal ancho',
      paths: [
        'M101 132 C109 132 118 136 126 142 C135 148 141 157 143 168 C145 179 143 191 137 202 C131 213 123 221 114 225 C108 228 103 226 101 221 L102 207 C107 198 109 188 108 177 C106 160 103 146 101 132 Z',
        'M130 139 C137 143 141 151 142 160 L137 161 C134 153 130 147 125 143 Z'
      ]
    },
    {
      group: 'hombroPosterior',
      label: 'Deltoides posterior',
      paths: ['M150 95 C158 94 164 100 168 109 C171 119 169 129 163 135 C158 140 153 136 150 129 C147 121 146 106 150 95 Z']
    },
    {
      group: 'triceps',
      label: 'Tríceps braquial',
      paths: [
        'M144 126 C153 122 163 130 167 141 C170 153 169 167 165 180 C162 189 156 193 152 190 C149 186 146 176 146 165 C146 154 143 137 144 126 Z'
      ]
    },
    {
      group: 'gluteos',
      label: 'Glúteo mayor y medio',
      paths: [
        'M102 235 C112 231 124 235 131 243 C137 249 137 255 131 258 C123 261 113 258 106 252 C102 248 100 242 102 235 Z',
        'M101 248 C111 243 123 246 131 254 C139 262 141 274 137 284 C132 294 122 299 112 296 C105 294 101 287 101 278 Z'
      ]
    },
    {
      group: 'isquios',
      label: 'Isquiosurales',
      paths: [
        'M102 290 C112 287 124 290 131 298 C138 307 140 319 137 331 C134 344 128 353 121 354 C114 355 105 349 103 338 C100 327 99 312 100 302 C100 295 101 292 102 290 Z'
      ]
    },
    {
      group: 'pantorrillas',
      label: 'Gastrocnemio y sóleo',
      paths: [
        'M103 364 C110 360 121 364 126 372 C132 382 133 395 128 407 C124 416 118 420 114 414 C108 406 103 395 102 385 C101 375 101 368 103 364 Z',
        'M108 405 C113 403 118 408 120 415 C122 422 120 430 116 433 C113 435 110 431 109 424 Z'
      ]
    }
  ];

  const BODY_DETAIL_PATHS = {
    front: [
      'M92 68 C95 74 96 80 96 88 M108 68 C105 74 104 80 104 88',
      'M100 95 L100 137',
      'M104 133 C111 136 120 138 130 136',
      'M147 181 C150 186 151 193 150 200',
      'M108 351 C113 354 121 354 127 351',
      'M100 440 C105 442 110 442 115 440'
    ],
    back: [
      'M100 82 L100 132',
      'M101 276 C108 279 117 279 124 274',
      'M149 181 C152 187 153 194 151 201',
      'M114 438 C119 440 124 440 128 438'
    ]
  };

  const MUSCLE_CUT_PATHS = {
    front: [
      'M102 108 C112 106 124 109 136 115',
      'M105 120 C114 118 124 121 133 126',
      'M140 97 C144 100 147 105 148 110',
      'M153 101 C158 104 161 110 162 116',
      'M156 131 C158 144 158 158 156 172',
      'M112 153 L118 158 M112 162 L119 167 M113 171 L120 176',
      'M112 274 C115 294 116 317 117 340',
      'M123 271 C126 292 127 315 126 337',
      'M110 328 C115 325 120 328 122 335',
      'M130 307 C134 304 139 306 142 310',
      'M114 370 C116 383 116 397 114 409'
    ],
    back: [
      'M108 92 C116 98 122 106 126 115',
      'M109 105 C115 111 119 118 122 126',
      'M109 137 C113 155 115 175 113 195',
      'M119 141 C124 157 126 174 125 192',
      'M130 140 C135 153 137 168 135 183',
      'M156 132 C158 145 158 159 156 173',
      'M104 248 C111 251 117 256 121 262',
      'M110 299 C112 315 112 331 110 345',
      'M124 297 C127 311 127 326 124 341',
      'M113 369 C115 383 115 397 113 409',
      'M120 371 C122 384 122 398 120 410'
    ]
  };

  function muscleMapFill(count) {
    if (Number(count) > D.MAP_HIGH) return '#EF4444';
    if (Number(count) >= D.MAP_LOW) return '#3B82F6';
    if (Number(count) > 0) return '#22C55E';
    return '#1E293B';
  }

  function muscleMapStroke(count, active) {
    if (active) return '#FFFFFF';
    if (Number(count) > D.MAP_HIGH) return 'rgba(127,29,29,.92)';
    if (Number(count) >= D.MAP_LOW) return 'rgba(30,58,138,.92)';
    if (Number(count) > 0) return 'rgba(20,83,45,.92)';
    return 'rgba(255,255,255,.22)';
  }

  function getSilhouette(profile, measurement) {
    const p = profile || {};
    const m = measurement || {};
    const height = Number(p.height) || Number(m.height) || 172;
    const weight = Number(m.weight) || Number(p.weight) || 75;
    const chest = Number(m.chest) || 0;
    const waist = Number(m.waist) || 0;
    const hip = Number(m.hip) || 0;
    const sex = p.sex === 'female' ? 'female' : 'male';
    const bmi = weight / Math.pow(height / 100, 2);
    const chestWaistRatio = chest && waist ? chest / waist : 1.24;
    const hipWaistRatio = hip && waist ? hip / waist : sex === 'female' ? 1.04 : 0.96;
    const shoulderWidth = D.clamp(0.94 + (chestWaistRatio - 1.2) * 0.14 + (sex === 'female' ? 0 : 0.02) + (bmi - 23) * 0.003, 0.9, 1.1);
    const waistWidth = D.clamp(0.96 + (bmi - 23) * 0.01 - (chestWaistRatio - 1.2) * 0.05, 0.88, 1.12);
    const hipWidth = D.clamp(0.96 + (sex === 'female' ? 0.03 : 0) + (hipWaistRatio - 1.0) * 0.1 + (bmi - 23) * 0.005, 0.9, 1.12);
    const heightScale = D.clamp(height / 172, 0.965, 1.035);
    return {
      torsoWidth: D.round((shoulderWidth * 0.6) + (waistWidth * 0.4), 2),
      shoulderWidth: D.round(shoulderWidth, 2),
      waistWidth: D.round(waistWidth, 2),
      hipWidth: D.round(hipWidth, 2),
      heightScale: D.round(heightScale, 2),
      bmi: D.round(bmi, 1),
      height: height,
      weight: weight,
      chest: chest || null,
      waist: waist || null,
      hip: hip || null,
      sex: sex,
      label: 'Físico definido · ' + height + ' cm · ' + weight + ' kg'
    };
  }

  function BodyFigure({ view, volumeMap, selected, hovered, onSelect, onHover, shape }) {
    const muscles = view === 'front' ? FRONT_MUSCLES : BACK_MUSCLES;
    const detailPaths = BODY_DETAIL_PATHS[view] || BODY_DETAIL_PATHS.front;
    const cutPaths = MUSCLE_CUT_PATHS[view] || [];
    const label = view === 'front' ? 'Vista frontal' : 'Vista posterior';
    const clipId = 'body-clip-' + view;
    const outlineId = 'body-outline-' + view;
    const glowId = 'body-glow-' + view;
    const bodyScaleX = D.clamp(0.95 + ((Number(shape && shape.torsoWidth) || 1) - 0.9) * 0.4 + ((Number(shape && shape.hipWidth) || 1) - 0.9) * 0.15, 0.94, 1.05);
    const bodyScaleY = D.clamp(Number(shape && shape.heightScale) || 1, 0.965, 1.035);
    const bodyTransform = 'translate(100 260) scale(' + D.round(bodyScaleX, 3) + ' ' + D.round(bodyScaleY, 3) + ') translate(-100 -260)';
    function renderMuscle(muscle, mirrorSide) {
      const count = Number(volumeMap[muscle.group]) || 0;
      const group = D.MUSCLE_BY_ID[muscle.group] || { label: muscle.group };
      const active = selected === muscle.group;
      const isHovered = Boolean(hovered && hovered.id === muscle.group);
      const overreach = Number(count) > D.MAP_HIGH;
      const fill = muscleMapFill(count);
      const stroke = muscleMapStroke(count, active || isHovered);
      return (
        <g
          key={muscle.group + '-' + mirrorSide}
          opacity={selected && !active ? 0.5 : 1}
          tabIndex={mirrorSide === 'left' ? 0 : -1}
          role={mirrorSide === 'left' ? 'button' : undefined}
          aria-hidden={mirrorSide === 'right' ? 'true' : undefined}
          aria-label={mirrorSide === 'left' ? muscle.label + ', ' + group.label + ': ' + formatSeries(count) + ' series efectivas semanales' : undefined}
          onClick={function () { onSelect(muscle.group, muscle.label); }}
          onKeyDown={function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onSelect(muscle.group, muscle.label);
            }
          }}
          onMouseEnter={function () { onHover({ id: muscle.group, label: muscle.label }); }}
          onMouseLeave={function () { onHover(null); }}
          onFocus={function () { onHover({ id: muscle.group, label: muscle.label }); }}
          onBlur={function () { onHover(null); }}
          style={{ cursor: 'pointer', outline: 'none', transition: 'opacity .2s ease' }}
        >
          {muscle.paths.map(function (d, pathIndex) {
            return (
              <path
                key={pathIndex}
                d={d}
                fill={fill}
                stroke={stroke}
                strokeWidth={active ? 1.15 : isHovered ? 0.9 : 0.55}
                strokeLinejoin="round"
                strokeLinecap="round"
                className={overreach ? 'muscle-overreach' : undefined}
                style={{ transition: 'fill .2s ease, stroke .2s ease' }}
              />
            );
          })}
          <title>{muscle.label + ' · ' + group.label + ': ' + formatSeries(count) + ' series efectivas'}</title>
        </g>
      );
    }
    return (
      <div className="relative min-w-0 overflow-hidden rounded-xl border border-line bg-[#060606]">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-2.5 py-2">
          <span className="flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[.16em] text-[#8A8A8A]">
            <span className={['h-1.5 w-1.5 rounded-full', view === 'front' ? 'bg-white' : 'bg-[#666]'].join(' ')} />
            {view === 'front' ? 'Frontal' : 'Posterior'}
          </span>
          <span className="text-[8px] tabular text-[#5F5F5F]">13 grupos · 7d</span>
        </div>
        <svg viewBox="0 0 200 520" className="block w-full" role="group" aria-label={label + ' interactiva, series efectivas por grupo muscular'}>
          <defs>
            <radialGradient id={glowId} cx="50%" cy="32%" r="72%">
              <stop offset="0%" stopColor="#181818" />
              <stop offset="58%" stopColor="#0A0A0A" />
              <stop offset="100%" stopColor="#050505" />
            </radialGradient>
            <filter id={outlineId} x="-15%" y="-10%" width="130%" height="120%">
              <feMorphology in="SourceAlpha" operator="dilate" radius="1.1" result="expanded" />
              <feFlood floodColor="#4A4A4A" result="outlineColor" />
              <feComposite in="outlineColor" in2="expanded" operator="in" result="outline" />
              <feMerge>
                <feMergeNode in="outline" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <clipPath id={clipId}>
              <path d={BODY_BASE_PATHS.head} />
              <path d={BODY_BASE_PATHS.neck} />
              <path d={BODY_BASE_PATHS.torso} />
              <path d={BODY_BASE_PATHS.arm} />
              <path d={BODY_BASE_PATHS.arm} transform="translate(200 0) scale(-1 1)" />
              <path d={BODY_BASE_PATHS.leg} />
              <path d={BODY_BASE_PATHS.leg} transform="translate(200 0) scale(-1 1)" />
            </clipPath>
          </defs>
          <rect x="0" y="0" width="200" height="520" fill={'url(#' + glowId + ')'} />
          <g transform={bodyTransform}>
          <g fill="#0B0B0B" filter={'url(#' + outlineId + ')'}>
            <path d={BODY_BASE_PATHS.head} />
            <path d={BODY_BASE_PATHS.neck} />
            <path d={BODY_BASE_PATHS.torso} />
            <path d={BODY_BASE_PATHS.arm} />
            <path d={BODY_BASE_PATHS.arm} transform="translate(200 0) scale(-1 1)" />
            <path d={BODY_BASE_PATHS.leg} />
            <path d={BODY_BASE_PATHS.leg} transform="translate(200 0) scale(-1 1)" />
          </g>
          <g clipPath={'url(#' + clipId + ')'}>
            <g>{muscles.map(function (muscle) { return renderMuscle(muscle, 'left'); })}</g>
            <g transform="translate(200 0) scale(-1 1)">{muscles.map(function (muscle) { return renderMuscle(muscle, 'right'); })}</g>
          </g>
          <g pointerEvents="none" fill="none" stroke="rgba(0,0,0,.56)" strokeWidth="1" strokeLinecap="round" opacity=".95">
            {cutPaths.map(function (d, index) {
              return (
                <g key={'cut-' + index}>
                  <path d={d} />
                  <g transform="translate(200 0) scale(-1 1)"><path d={d} /></g>
                </g>
              );
            })}
          </g>
          <g pointerEvents="none" fill="none" stroke="rgba(255,255,255,.20)" strokeWidth="0.5" strokeLinecap="round" opacity=".7">
            {detailPaths.map(function (d, index) {
              return (
                <g key={'detail-' + index}>
                  <path d={d} />
                  <g transform="translate(200 0) scale(-1 1)"><path d={d} /></g>
                </g>
              );
            })}
          </g>
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex min-h-[24px] items-center justify-center rounded-lg border border-white/10 bg-black/85 px-2 py-1 text-center text-[8px] font-medium leading-tight text-[#B8B8B8] backdrop-blur">
          <span className="truncate">{hovered ? hovered.label + ' · ' + formatSeries(volumeMap[hovered.id]) + ' series' : 'Toca una zona muscular'}</span>
        </div>
      </div>
    );
  }

  function StrengthRankCard({ rank, onCalculate, onDetail }) {
    const accent = rank.rank.accent;
    const best = rank.best;
    return (
      <section className="relative mb-4 overflow-hidden rounded-2xl border bg-[#0B0F16] p-4 sm:p-5" style={{ borderColor: accent + '66' }}>
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full opacity-20 blur-3xl" style={{ background: accent }} />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border" style={{ borderColor: accent + '80', background: accent + '16', color: accent }}>
              <Icon name="Medal" size={26} />
            </span>
            <div>
              <p className="flex flex-wrap items-center gap-2 text-[8px] font-semibold uppercase tracking-[.18em] text-[#7A8494]">
                Rango de fuerza
                <span className="rounded-full border px-2 py-0.5 text-[8px]" style={{ borderColor: accent + '55', color: accent }}>5 niveles</span>
              </p>
              <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
                <h2 className="font-display text-[28px] font-semibold leading-none tracking-[-.05em]" style={{ color: accent }}>{rank.label}</h2>
                <p className="text-[10px] font-medium text-[#A3A3A3]">{rank.rank.text}</p>
              </div>
              <p className="mt-1.5 max-w-xl text-[10px] leading-relaxed text-[#7A8494]">
                {rank.hasData ? 'Calculado con tu 1RM relativo al peso corporal, edad y sexo. ' + rank.rank.description : 'Aún no hay levantamientos válidos. Registra una serie o usa la calculadora para obtener tu rango relativo.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[160px] flex-1 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5">
              <div className="flex items-center justify-between text-[8px] uppercase tracking-[.1em] text-[#6F7887]">
                <span>{rank.hasData ? 'Progreso a ' + rank.nextLabel : 'Sin datos'}</span>
                <span className="tabular text-white">{rank.hasData ? rank.progress + '%' : '—'}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full transition-all" style={{ width: (rank.hasData ? Math.max(3, rank.progress) : 0) + '%', background: accent }} />
              </div>
              <p className="mt-2 truncate text-[9px] text-[#A3A3A3]">{best ? 'Mejor: ' + best.name + ' · ' + best.ratio + '× PC · ' + formatNumber(best.oneRM) + ' kg e1RM' : 'Completa una serie efectiva para clasificar.'}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" icon="Calculator" onClick={onCalculate}>Calcular</Button>
              {rank.hasData && <Button size="sm" variant="secondary" icon="ArrowUpRight" onClick={onDetail}>Detalle</Button>}
            </div>
          </div>
        </div>
        <div className="relative mt-4 grid grid-cols-5 gap-1.5">
          {D.STRENGTH_RANKS.map(function (item, index) {
            const current = rank.hasData && index === rank.index;
            const passed = rank.hasData && index < rank.index;
            return (
              <div key={item.id} className="rounded-lg border px-2 py-1.5 text-center transition" style={{ borderColor: current ? item.accent + 'AA' : 'rgba(255,255,255,.08)', background: current ? item.accent + '18' : 'rgba(0,0,0,.22)', opacity: passed ? .66 : 1 }}>
                <p className="text-[8px] font-semibold uppercase tracking-[.08em]" style={{ color: current ? item.accent : '#7A8494' }}>{item.label}</p>
                <p className="mt-0.5 text-[7px] text-[#566070]">{index < rank.index ? 'superado' : index === rank.index ? 'actual' : 'objetivo'}</p>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  function getMuscleContributions(workouts, muscleId, days, now) {
    const recent = D.getRecentWorkouts(workouts, days || 7, now);
    let direct = 0;
    let indirect = 0;
    const byExercise = {};
    recent.forEach(function (workout) {
      (workout.exercises || []).forEach(function (exercise) {
        (exercise.sets || []).forEach(function (set) {
          const units = D.getSetEffectiveUnits(set);
          if (!units) return;
          let amount = 0;
          let role = '';
          if (exercise.muscle === muscleId) {
            amount = units;
            role = 'principal';
            direct += units;
          } else if ((exercise.secondary || []).indexOf(muscleId) >= 0) {
            amount = 0.5 * units;
            role = 'secundario';
            indirect += 0.5 * units;
          }
          if (!amount) return;
          const key = exercise.exerciseId + '|' + role;
          if (!byExercise[key]) {
            byExercise[key] = { name: exercise.name, muscle: exercise.muscle, role: role, sets: 0, amount: 0 };
          }
          byExercise[key].sets += units;
          byExercise[key].amount += amount;
        });
      });
    });
    const items = Object.values(byExercise).sort(function (a, b) { return b.amount - a.amount; });
    return { direct: D.round(direct, 1), indirect: D.round(indirect, 1), total: D.round(direct + indirect, 1), items: items };
  }

  function BodyPage({ db, navigate, openProfile }) {
    const [selectedMuscle, setSelectedMuscle] = useState('pecho');
    const [selectedRegion, setSelectedRegion] = useState('Pecho medio e inferior');
    const [hoveredMuscle, setHoveredMuscle] = useState(null);
    const [calculatorOpen, setCalculatorOpen] = useState(false);
    const [detailStandard, setDetailStandard] = useState(null);
    const volumeMap = useMemo(function () { return D.getWeeklyMuscleVolume(db.workouts, 7); }, [db.workouts]);
    const summary = useMemo(function () { return D.getWeeklySummary(db.workouts, 7); }, [db.workouts]);
    const latestMeasurement = useMemo(function () { return D.getLatestMeasurement(db.measurements); }, [db.measurements]);
    const bodyweight = Number(latestMeasurement && latestMeasurement.weight || db.profile.weight) || 75;
    const ageBand = D.getAgeBand(db.profile.age);
    const specialistReport = useMemo(function () {
      try { return AI.buildPriorityReport(db); } catch (error) { return null; }
    }, [db]);
    const entries = useMemo(function () {
      return D.MUSCLE_GROUPS.map(function (group) {
        const count = Number(volumeMap[group.id]) || 0;
        return Object.assign({}, group, { count: count, status: D.getMuscleStatus(count) });
      });
    }, [volumeMap]);
    const selected = D.MUSCLE_BY_ID[selectedMuscle] || D.MUSCLE_BY_ID.pecho;
    const selectedCount = Number(volumeMap[selected.id]) || 0;
    const selectedStatus = D.getMuscleStatus(selectedCount);
    const selectedContribution = useMemo(function () {
      return getMuscleContributions(db.workouts, selectedMuscle, 7);
    }, [db.workouts, selectedMuscle]);
    const optimalCount = entries.filter(function (entry) { return entry.status.id === 'optimo'; }).length;
    const lowCount = entries.filter(function (entry) { return entry.status.id === 'bajo'; }).length;
    const highCount = entries.filter(function (entry) { return entry.status.id === 'alto'; }).length;
    const strongestEntry = entries.slice().sort(function (a, b) { return b.count - a.count; })[0];
    const specialistDose = (function () {
      if (!specialistReport) return null;
      const priority = (specialistReport.priorities || []).find(function (group) { return group.id === selected.id; });
      if (priority) {
        return {
          label: 'Prioridad del especialista',
          text: priority.reason + ' Objetivo inmediato: ' + formatSeries(priority.target) + ' series efectivas semanales.',
          tone: 'solid',
          icon: 'ArrowUpRight'
        };
      }
      const reduce = (specialistReport.reduce || []).find(function (group) { return group.id === selected.id; });
      if (reduce) {
        return { label: 'Ajuste del especialista', text: reduce.instruction, tone: 'default', icon: 'ArrowDownRight' };
      }
      const maintain = (specialistReport.maintain || []).find(function (group) { return group.id === selected.id; });
      const watch = (specialistReport.watchlist || []).find(function (group) { return group.id === selected.id; });
      if (watch) {
        return {
          label: 'Foco secundario',
          text: 'Está por debajo de su MEV (' + watch.mev + ' series) y no entra en las 4 prioridades de este bloque. Si tu recuperación lo permite, añade 2 series en una sesión y revisa en 4 semanas; si no, mantén la dosis actual.',
          tone: 'dim',
          icon: 'Eye'
        };
      }
      if (maintain) {
        return { label: 'Dosis de mantenimiento', text: maintain.instruction, tone: 'dim', icon: 'Minus' };
      }
      return null;
    })();
    const standards = Object.values(D.STRENGTH_STANDARDS).map(function (standard) {
      const best = getBestSetForStandard(db, standard.id);
      const evaluation = best ? D.evaluateStrength({
        standardKey: standard.id,
        bodyweight: bodyweight,
        age: db.profile.age,
        sex: db.profile.sex,
        weight: best.weight,
        reps: best.reps,
        level: db.profile.level
      }) : null;
      return { standard: standard, best: best, evaluation: evaluation };
    });
    const silhouette = useMemo(function () {
      return getSilhouette(db.profile, latestMeasurement);
    }, [db.profile, latestMeasurement]);
    const strengthRank = D.getStrengthRank(standards.map(function (item) { return item.evaluation; }));
    const rankStandard = strengthRank.best ? standards.find(function (item) { return item.standard.id === strengthRank.best.standardKey; }) : null;
    const grouped = ['Torso', 'Hombros', 'Brazos', 'Piernas'].map(function (region) {
      return { region: region, entries: entries.filter(function (entry) { return entry.region === region; }) };
    });

    function muscleRecommendation(count) {
      if (count < D.MAP_LOW) {
        return 'Añade 2–4 series semanales, repartidas en dos sesiones, en ejercicios donde sientas el músculo trabajar. Vuelve a medir la dosis en 4 semanas.';
      }
      if (count <= D.MAP_HIGH) {
        return 'Estás en la ventana didáctica de 10–20 series. Mantén la dosis y busca progresión de carga o repeticiones; no añadas volumen por inercia.';
      }
      return 'Superas 20 series efectivas. Revisa si las últimas series mantienen calidad y si el rendimiento o las articulaciones se resienten: reduce 2–4 series esta semana.';
    }

    function selectFromMap(groupId, regionLabel) {
      setSelectedMuscle(groupId);
      setSelectedRegion(regionLabel);
    }

    function selectFromList(groupId) {
      setSelectedMuscle(groupId);
      setSelectedRegion(null);
    }

    const doseGapText = selectedCount < D.MAP_LOW
      ? 'Faltan ' + formatSeries(D.MAP_LOW - selectedCount) + ' series para entrar en 10'
      : selectedCount <= D.MAP_HIGH
        ? 'Dentro de la ventana 10–20'
        : 'Excede por ' + formatSeries(selectedCount - D.MAP_HIGH) + ' series';
    const mapMax = 30;
    const muscleList = D.MUSCLE_GROUPS;

    return (
      <div className="animate-fade-in">
        <PageHeader
          tab="cuerpo"
          actions={(
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" icon="Calculator" onClick={function () { setCalculatorOpen(true); }}>Calcular fuerza</Button>
              <Button size="sm" icon="Ruler" onClick={function () { navigate('progreso'); }}>Medidas</Button>
            </div>
          )}
        />

        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-[#151515] text-[#A3A3A3]"><Icon name="Info" size={14} /></span>
            <p className="text-[10px] leading-relaxed text-[#8C8C8C]">
              <span className="font-semibold text-white">Ventana de 7 días.</span> Cada serie efectiva suma 1.0 al músculo principal y 0.5 a cada músculo secundario único. Una serie es efectiva si RIR ≤ 3 o RPE ≥ 7. El mapa muestra los 13 grupos musculares en vistas frontal y posterior, con una zona clicable por grupo y lado. Los umbrales <span className="text-white">10–20</span> son una guía didáctica, no una ley universal.
            </p>
          </div>
          <button type="button" onClick={openProfile} className="inline-flex shrink-0 items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-white">
            Ajustar perfil <Icon name="ArrowUpRight" size={12} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Series efectivas / 7d" value={summary.effectiveSets} suffix="sets" icon="Target" hint="Primarias + indirectas ponderadas." emphasis />
          <StatTile label="Músculos en 10–20" value={optimalCount} suffix={'/ ' + D.MUSCLE_GROUPS.length} icon="CircleCheck" hint="Ventana didáctica de hipertrofia." />
          <StatTile label="Músculos bajo 10" value={lowCount} suffix="bajos" icon="CircleMinus" hint="Candidatos a priorizar." />
          <StatTile label="Músculos sobre 20" value={highCount} suffix="altos" icon="TriangleAlert" hint="Revisa recuperación y calidad." />
        </div>

        <div className="mt-5">
          <StrengthRankCard
            rank={strengthRank}
            onCalculate={function () { setCalculatorOpen(true); }}
            onDetail={function () {
              if (rankStandard && rankStandard.evaluation) {
                setDetailStandard({ standard: rankStandard.standard, best: rankStandard.best, evaluation: rankStandard.evaluation });
              }
            }}
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.1fr_.9fr]">
          <Card padded={false} className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#6F6F6F]">Mapa anatómico detallado</p>
                <h2 className="mt-1 font-display text-xl font-semibold tracking-[-.035em]">Series efectivas reales</h2>
                <p className="mt-1 text-[10px] leading-relaxed text-[#6F6F6F]">Frontal y posterior · zonas anatómicas simétricas y clicables por grupo muscular.</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[8px] text-[#5F6B7A]">
                  <Icon name="Scan" size={10} />
                  {silhouette.label} · hombros {silhouette.shoulderWidth}× · cintura {silhouette.waistWidth}× · cadera {silhouette.hipWidth}× · IMC {silhouette.bmi}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {[
                  { label: '0', className: 'bg-[#1E293B] border-white/35' },
                  { label: '1–9', className: 'bg-[#22C55E] border-[#BBF7D0]' },
                  { label: '10–20', className: 'bg-[#3B82F6] border-[#BFDBFE]' },
                  { label: '> 20', className: 'bg-[#EF4444] border-[#FCA5A5]' }
                ].map(function (legend) {
                  return (
                    <span key={legend.label} className="flex items-center gap-1.5 text-[8px] uppercase tracking-[.08em] text-[#777]">
                      <span className={['h-2.5 w-2.5 rounded-[2px] border', legend.className].join(' ')} />
                      {legend.label}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4">
              <BodyFigure view="front" volumeMap={volumeMap} selected={selectedMuscle} hovered={hoveredMuscle} onSelect={selectFromMap} onHover={setHoveredMuscle} shape={silhouette} />
              <BodyFigure view="back" volumeMap={volumeMap} selected={selectedMuscle} hovered={hoveredMuscle} onSelect={selectFromMap} onHover={setHoveredMuscle} shape={silhouette} />
            </div>
            <div className="border-t border-line bg-[#080808] px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] uppercase tracking-[.08em] text-[#686868]">
                <span className="flex items-center gap-1.5"><Icon name="Activity" size={11} /> {formatNumber(summary.volume)} kg movidos</span>
                <span>Mayor estímulo: <span className="text-[#CFCFCF]">{strongestEntry ? strongestEntry.label + ' · ' + formatSeries(strongestEntry.count) : '—'}</span></span>
              </div>
            </div>
          </Card>

          <Card className="flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#6F6F6F]">Músculo seleccionado</p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-.04em]">{selected.label}</h2>
                {selectedRegion && <p className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-line bg-[#101010] px-2 py-1 text-[8px] font-semibold uppercase tracking-[.08em] text-[#A3A3A3]"><Icon name="Scan" size={10} /> {selectedRegion}</p>}
                <p className="mt-1.5 text-[10px] leading-relaxed text-[#767676]">{selected.cue}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-display text-[36px] font-semibold leading-none tracking-[-.06em] tabular">{formatSeries(selectedCount)}</p>
                <p className="mt-1 text-[8px] uppercase tracking-[.13em] text-[#777]">series ef.</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone={selectedStatus.id === 'optimo' ? 'solid' : 'default'} icon={selectedStatus.id === 'optimo' ? 'CircleCheck' : selectedStatus.id === 'alto' ? 'TriangleAlert' : 'CircleMinus'}>
                {selectedStatus.label}
              </Badge>
              <Badge tone="dim">MEV {selected.mev}</Badge>
              <Badge tone="dim">MAV {selected.mav.join('–')}</Badge>
              <Badge tone="dim">MRV {selected.mrv}</Badge>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-[8px] uppercase tracking-[.1em] text-[#626262]">
                <span>Dosis semanal</span>
                <span>{formatSeries(selectedCount)} / {selected.mrv} MRV</span>
              </div>
              <div className="relative h-2.5 rounded-full bg-[#1B1B1B]">
                <div className="absolute inset-y-0 rounded-full bg-[#363636]" style={{ left: clamp((selected.mev / mapMax) * 100, 0, 100) + '%', width: clamp(((selected.mrv - selected.mev) / mapMax) * 100, 0, 100) + '%' }} />
                <div className="absolute inset-y-0 w-px bg-white/45" style={{ left: clamp((selected.mev / mapMax) * 100, 0, 100) + '%' }} />
                <div className="absolute inset-y-0 w-px bg-white/80" style={{ left: clamp((selected.mrv / mapMax) * 100, 0, 100) + '%' }} />
                <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-black bg-white shadow-[0_0_0_1px_#fff]" style={{ left: clamp((selectedCount / mapMax) * 100, 1, 99) + '%' }} />
              </div>
              <div className="mt-1.5 flex justify-between text-[8px] text-[#555]"><span>0</span><span>MEV</span><span>MRV</span><span>30</span></div>
              <p className="mt-2 text-[9px] font-medium text-[#A3A3A3]">{doseGapText} · guía didáctica 10–20 series.</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-line bg-[#101010] px-3 py-2">
                <p className="text-[8px] uppercase tracking-[.1em] text-[#626262]">Directas</p>
                <p className="mt-0.5 font-display text-sm font-semibold tabular">{formatSeries(selectedContribution.direct)}</p>
              </div>
              <div className="rounded-lg border border-line bg-[#101010] px-3 py-2">
                <p className="text-[8px] uppercase tracking-[.1em] text-[#626262]">Indirectas</p>
                <p className="mt-0.5 font-display text-sm font-semibold tabular">{formatSeries(selectedContribution.indirect)}</p>
              </div>
            </div>

            <div className="mt-4 min-h-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[9px] font-semibold uppercase tracking-[.15em] text-[#777]">Ejercicios que aportaron</p>
                <span className="text-[8px] tabular text-[#5F5F5F]">{selectedContribution.items.length} {plural(selectedContribution.items.length, 'ejercicio', 'ejercicios')}</span>
              </div>
              <div className="mt-2 space-y-1.5">
                {selectedContribution.items.slice(0, 4).map(function (item) {
                  return (
                    <div key={item.name + item.role} className="flex items-center justify-between gap-3 border-b border-line/60 pb-1.5 last:border-0">
                      <span className="min-w-0">
                        <span className="block truncate text-[10px] text-[#C7C7C7]">{item.name}</span>
                        <span className="mt-0.5 block text-[8px] uppercase tracking-[.06em] text-[#5F5F5F]">{item.role === 'principal' ? 'principal' : 'secundario'} · {item.sets} {plural(item.sets, 'serie', 'series')}</span>
                      </span>
                      <span className="shrink-0 text-[9px] tabular text-[#A3A3A3]">{formatSeries(item.amount)} <span className="uppercase tracking-[.06em] text-[#666]">ef.</span></span>
                    </div>
                  );
                })}
                {!selectedContribution.items.length && <p className="rounded-lg border border-dashed border-line p-3 text-[10px] leading-relaxed text-[#666]">Sin series efectivas para este grupo en los últimos 7 días.</p>}
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-white/15 bg-[#0D0D0D] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[.14em] text-[#8A8A8A]"><Icon name="Brain" size={11} /> IA #1 · Priorización de hipertrofia</p>
                {specialistDose && <Badge tone={specialistDose.tone} icon={specialistDose.icon}>{specialistDose.label}</Badge>}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-[#B8B8B8]">{specialistDose ? specialistDose.text : muscleRecommendation(selectedCount)}</p>
              <p className="mt-2 text-[8px] leading-relaxed text-[#5F5F5F]">Motor local basado en tus series efectivas, MEV/MAV/MRV y el contexto de tu perfil. No es diagnóstico médico.</p>
            </div>
            <button type="button" onClick={function () { navigate('coaches'); }} className="mt-3 inline-flex items-center gap-1.5 self-start text-[9px] font-semibold uppercase tracking-[.12em] text-white">
              Abrir informe del especialista <Icon name="ArrowRight" size={12} />
            </button>
          </Card>
        </div>

        <div className="mt-8 grid gap-6 xl:grid-cols-[.8fr_1.2fr]">
          <Card>
            <SectionHeading eyebrow="Detalle exacto" title="Auditoría por músculo" description="Los valores incluyen series directas e indirectas ponderadas." />
            <div className="space-y-4">
              {grouped.map(function (groupBlock) {
                return (
                  <div key={groupBlock.region}>
                    <p className="mb-2 text-[8px] font-semibold uppercase tracking-[.16em] text-[#666]">{groupBlock.region}</p>
                    <div className="space-y-1.5">
                      {groupBlock.entries.map(function (entry) {
                        const active = selectedMuscle === entry.id;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={function () { selectFromList(entry.id); }}
                            className={['grid w-full grid-cols-[1fr_56px_46px] items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition', active ? 'border-white/35 bg-[#151515]' : 'border-transparent hover:border-line hover:bg-[#101010]'].join(' ')}
                          >
                            <span className="truncate text-[10px] text-[#CFCFCF]">{entry.label}</span>
                            <span className="text-right text-[10px] font-medium tabular text-white">{formatSeries(entry.count)}</span>
                            <span className={['justify-self-end rounded-full border px-1.5 py-0.5 text-[7px] uppercase tracking-[.06em]', entry.status.id === 'optimo' ? 'border-white bg-white text-black' : entry.status.id === 'alto' ? 'border-white/40 text-white' : 'border-line text-[#777]'].join(' ')}>{entry.status.short}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <SectionHeading
              eyebrow="Fuerza ajustada"
              title="Tu estándar por edad y sexo"
              description={'Referencia actual con ' + bodyweight + ' kg de peso corporal y ' + ageBand.label + '.'}
              action={<Button size="sm" variant="secondary" icon="Calculator" onClick={function () { setCalculatorOpen(true); }}>Calcular</Button>}
            />
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-white/15 bg-[#111] p-3">
              <Icon name="ShieldCheck" size={14} className="mt-0.5 shrink-0 text-[#A3A3A3]" />
              <p className="text-[10px] leading-relaxed text-[#8C8C8C]">{ageBand.advice} El 1RM se estima con Epley y es una referencia, no un examen obligatorio.</p>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {standards.map(function (item) {
                const evaluation = item.evaluation;
                const categoryDots = evaluation ? evaluation.categoryIndex + 1 : 0;
                return (
                  <button
                    key={item.standard.id}
                    type="button"
                    onClick={function () { if (evaluation) setDetailStandard({ standard: item.standard, best: item.best, evaluation: evaluation }); else setCalculatorOpen(true); }}
                    className="group rounded-xl border border-line bg-[#101010] p-3.5 text-left transition hover:border-white/30 hover:bg-[#141414]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[.1em] text-[#8A8A8A]">{item.standard.short}</span>
                      <span className="flex gap-0.5">
                        {[0, 1, 2, 3].map(function (index) {
                          return <span key={index} className={['h-1.5 w-3 rounded-full', index < categoryDots ? 'bg-white' : 'bg-[#2C2C2C]'].join(' ')} />;
                        })}
                      </span>
                    </div>
                    {evaluation ? (
                      <>
                        <p className="mt-2 font-display text-[24px] font-semibold leading-none tracking-[-.05em] tabular">{formatNumber(evaluation.oneRM)} <span className="text-[9px] font-medium text-[#777]">kg e1RM</span></p>
                        <p className="mt-1.5 truncate text-[9px] text-[#A3A3A3]">{evaluation.category}</p>
                        <div className="mt-2 flex items-center justify-between gap-2 text-[8px] uppercase tracking-[.06em] text-[#5F5F5F]">
                          <span>{evaluation.ratio}× PC</span>
                          <span>{evaluation.progressToNext}% al siguiente</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="mt-2 font-display text-lg font-semibold text-[#6B6B6B]">Sin registro</p>
                        <p className="mt-1.5 text-[9px] leading-relaxed text-[#666]">Completa una serie válida o usa la calculadora.</p>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[9px] leading-relaxed text-[#626262]">Mejor referencia de cada patrón en todo tu historial. No se comparan ejercicios distintos.</p>
              <Icon name="ArrowUpRight" size={14} className="shrink-0 text-[#4F4F4F]" />
            </div>
          </Card>
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-[#090909] p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-[#121212] text-[#A3A3A3]"><Icon name="BookOpen" size={15} /></span>
            <div>
              <p className="text-[11px] font-semibold text-white">Cómo leer este mapa</p>
              <p className="mt-1 max-w-4xl text-[10px] leading-relaxed text-[#7A7A7A]">
                Las series efectivas buscan medir estímulo, no solo trabajo. Un press de banca cuenta 1.0 para pecho y 0.5 para tríceps y hombro anterior. Las series con RIR 4 o más no se incluyen. En un drop set, la serie principal y cada descarga completada suman una unidad efectiva al grupo principal (0.5 a los sinergistas) y su volumen también cuenta. El volumen no es ilimitado: si el rendimiento baja, el sueño se rompe o aparece dolor, el mapa es una señal para ajustar, no para acumular. La clasificación de fuerza usa umbrales orientativos relativos al peso corporal y factores de edad; no diagnostica salud ni rendimiento deportivo.
              </p>
            </div>
          </div>
        </div>

        <StrengthCalculatorModal open={calculatorOpen} onClose={function () { setCalculatorOpen(false); }} db={db} bodyweight={bodyweight} />
        <StrengthDetailModal open={Boolean(detailStandard)} onClose={function () { setDetailStandard(null); }} detail={detailStandard} />
      </div>
    );
  }

  function StrengthCalculatorModal({ open, onClose, db, bodyweight }) {
    const standardKeys = Object.keys(D.STRENGTH_STANDARDS);
    const [standardKey, setStandardKey] = useState(standardKeys[0]);
    const [weight, setWeight] = useState('60');
    const [reps, setReps] = useState('8');
    useEffect(function () {
      if (!open) return;
      const first = standardKeys[0];
      setStandardKey(first);
      const best = getBestSetForStandard(db, first);
      setWeight(String(best ? best.weight : 60));
      setReps(String(best ? Math.min(10, best.reps) : 8));
    }, [open]);
    const evaluation = D.evaluateStrength({
      standardKey: standardKey,
      bodyweight: bodyweight,
      age: db.profile.age,
      sex: db.profile.sex,
      weight: weight,
      reps: reps,
      level: db.profile.level
    });
    const standard = D.STRENGTH_STANDARDS[standardKey];
    const ageBand = D.getAgeBand(db.profile.age);
    function chooseStandard(key) {
      setStandardKey(key);
      const best = getBestSetForStandard(db, key);
      if (best) {
        setWeight(String(best.weight));
        setReps(String(Math.min(10, best.reps)));
      }
    }
    return (
      <Modal open={open} onClose={onClose} title="Calculadora de fuerza" subtitle="Epley + ajuste por edad y sexo" size="lg">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {standardKeys.map(function (key) {
            const item = D.STRENGTH_STANDARDS[key];
            const active = standardKey === key;
            return (
              <button key={key} type="button" onClick={function () { chooseStandard(key); }} className={['rounded-xl border px-2 py-2.5 text-[9px] font-semibold uppercase tracking-[.07em] transition', active ? 'border-white bg-white text-black' : 'border-line bg-[#101010] text-[#888] hover:text-white'].join(' ')}>
                {item.short}
              </button>
            );
          })}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Field label="Peso de la serie (kg)">
            <TextInput type="number" inputMode="decimal" min="1" step="0.5" value={weight} onChange={function (event) { setWeight(event.target.value); }} />
          </Field>
          <Field label="Repeticiones">
            <TextInput type="number" inputMode="numeric" min="1" max="30" value={reps} onChange={function (event) { setReps(event.target.value); }} />
          </Field>
          <Field label="Peso corporal">
            <div className="flex h-[46px] items-center rounded-xl border border-line bg-[#0E0E0E] px-3.5 text-sm text-[#A3A3A3]">{bodyweight} kg</div>
          </Field>
        </div>
        <p className="mt-2 text-[9px] leading-relaxed text-[#666]">1RM estimado = peso × (1 + reps / 30). Se compara contra umbrales de {standard.name.toLowerCase()} relativos al peso corporal y ajustados por tu banda de edad.</p>

        {evaluation ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-white/15 bg-[#101010]">
            <div className="flex flex-col gap-4 border-b border-line p-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">Resultado estimado</p>
                <p className="mt-1 font-display text-[44px] font-semibold leading-none tracking-[-.065em] tabular">{formatNumber(evaluation.oneRM)} <span className="text-sm font-medium text-[#777]">kg</span></p>
                <p className="mt-2 text-[11px] text-[#B8B8B8]">{evaluation.category} · {evaluation.ratio}× peso corporal</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-right">
                <div><p className="text-[8px] uppercase tracking-[.08em] text-[#666]">Promedio</p><p className="mt-1 text-[12px] font-semibold tabular">{evaluation.thresholds.average}×</p></div>
                <div><p className="text-[8px] uppercase tracking-[.08em] text-[#666]">Intermedio</p><p className="mt-1 text-[12px] font-semibold tabular">{evaluation.thresholds.intermediate}×</p></div>
                <div><p className="text-[8px] uppercase tracking-[.08em] text-[#666]">Avanzado</p><p className="mt-1 text-[12px] font-semibold tabular">{evaluation.thresholds.advanced}×</p></div>
              </div>
            </div>
            <div className="p-4">
              <div className="flex justify-between text-[8px] uppercase tracking-[.08em] text-[#626262]"><span>Progreso a la siguiente categoría</span><span>{evaluation.progressToNext}%</span></div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#282828]"><div className="h-full rounded-full bg-white" style={{ width: evaluation.progressToNext + '%' }} /></div>
              {evaluation.nextEightRepLoad && <p className="mt-3 text-[10px] leading-relaxed text-[#8C8C8C]">Para avanzar de categoría, una referencia orientativa sería ≈ <span className="text-white">{formatNumber(evaluation.nextEightRepLoad, 1)} kg × 8 reps</span> (e1RM {formatNumber(evaluation.next1RM)} kg). Progresa en pequeños pasos, sin testear 1RM si no es necesario.</p>}
              <div className="mt-3 rounded-xl border border-line bg-[#0A0A0A] p-3">
                <p className="text-[9px] font-semibold uppercase tracking-[.1em] text-[#777]">Progresión segura · {ageBand.label}</p>
                <p className="mt-1.5 text-[10px] leading-relaxed text-[#A3A3A3]">{evaluation.recommendation}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-line p-5 text-center text-[11px] text-[#777]">Introduce un peso y repeticiones válidos para evaluar.</div>
        )}
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[9px] leading-relaxed text-[#5F5F5F]">Clasificación orientativa. No es un diagnóstico ni una invitación a competir sin preparación.</p>
          <Button size="sm" onClick={onClose}>Cerrar</Button>
        </div>
      </Modal>
    );
  }

  function StrengthDetailModal({ open, onClose, detail }) {
    if (!detail) return null;
    const evaluation = detail.evaluation;
    const standard = detail.standard;
    return (
      <Modal open={open} onClose={onClose} title={standard.name} subtitle="Estándar ajustado por edad y sexo">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[9px] uppercase tracking-[.16em] text-[#777]">Mejor serie registrada</p>
            <p className="mt-1 font-display text-[30px] font-semibold leading-none tracking-[-.05em] tabular">{formatNumber(detail.best.weight)} <span className="text-sm text-[#777]">kg × {detail.best.reps}</span></p>
            <p className="mt-2 text-[11px] text-[#A3A3A3]">e1RM {formatNumber(evaluation.oneRM)} kg · {evaluation.ratio}× peso corporal</p>
          </div>
          <Badge tone="solid">{evaluation.category}</Badge>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-line bg-[#101010] p-3"><p className="text-[8px] uppercase tracking-[.08em] text-[#666]">Promedio</p><p className="mt-1 text-[15px] font-semibold tabular">{evaluation.thresholds.average}×</p></div>
          <div className="rounded-xl border border-line bg-[#101010] p-3"><p className="text-[8px] uppercase tracking-[.08em] text-[#666]">Intermedio</p><p className="mt-1 text-[15px] font-semibold tabular">{evaluation.thresholds.intermediate}×</p></div>
          <div className="rounded-xl border border-line bg-[#101010] p-3"><p className="text-[8px] uppercase tracking-[.08em] text-[#666]">Avanzado</p><p className="mt-1 text-[15px] font-semibold tabular">{evaluation.thresholds.advanced}×</p></div>
        </div>
        <div className="mt-4 rounded-xl border border-line bg-[#0A0A0A] p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[.12em] text-[#777]">Lectura segura</p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#B8B8B8]">{evaluation.recommendation}</p>
        </div>
        <p className="mt-3 text-[9px] leading-relaxed text-[#666]">{standard.note} Los estándares son referencias relativas, no una validación médica ni una comparación directa entre individuos con contextos distintos.</p>
        <div className="mt-4 flex justify-end"><Button size="sm" onClick={onClose}>Entendido</Button></div>
      </Modal>
    );
  }

  function MeasurementChart({ measurements, series, unit, title, description, emptyText }) {
    const gradientId = useId().replace(/:/g, '');
    const sorted = useMemo(function () {
      return (measurements || []).slice().sort(function (a, b) { return new Date(a.date).getTime() - new Date(b.date).getTime(); });
    }, [measurements]);
    const data = sorted.map(function (measurement) {
      const values = {};
      series.forEach(function (item) { values[item.key] = Number(measurement[item.key]); });
      return { date: measurement.date, values: values };
    });
    const allValues = [];
    data.forEach(function (point) {
      series.forEach(function (item) {
        const value = point.values[item.key];
        if (Number.isFinite(value) && value > 0) allValues.push(value);
      });
    });
    const width = 620;
    const height = 220;
    const pad = { left: 38, right: 14, top: 16, bottom: 30 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;
    const rawMin = allValues.length ? Math.min.apply(null, allValues) : 0;
    const rawMax = allValues.length ? Math.max.apply(null, allValues) : 1;
    const spread = rawMax - rawMin;
    const padding = spread === 0 ? Math.max(1, rawMax * 0.06) : Math.max(0.6, spread * 0.18);
    const min = Math.max(0, rawMin - padding);
    const max = rawMax + padding;
    function x(index) {
      if (data.length <= 1) return pad.left + innerW / 2;
      return pad.left + (index / (data.length - 1)) * innerW;
    }
    function y(value) {
      return pad.top + innerH - ((Number(value) - min) / (max - min || 1)) * innerH;
    }
    const ticks = 4;
    const styleList = [
      { stroke: '#FFFFFF', dash: undefined, width: 2 },
      { stroke: '#C7C7C7', dash: '6 4', width: 1.7 },
      { stroke: '#8A8A8A', dash: '2 4', width: 1.7 },
      { stroke: '#A3A3A3', dash: '9 4 2 4', width: 1.5 },
      { stroke: '#E5E5E5', dash: '3 3', width: 1.5 },
      { stroke: '#6F6F6F', dash: '12 5', width: 1.5 }
    ];
    const labelIndices = data.length <= 6
      ? data.map(function (_, index) { return index; })
      : Array.from(new Set([0, Math.floor((data.length - 1) / 3), Math.floor(((data.length - 1) * 2) / 3), data.length - 1]));
    return (
      <Card>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#6F6F6F]">{title}</p>
            {description && <p className="mt-1 text-[10px] leading-relaxed text-[#747474]">{description}</p>}
          </div>
          {unit && <Badge tone="dim">{unit}</Badge>}
        </div>
        {allValues.length ? (
          <>
            <svg viewBox={'0 0 ' + width + ' ' + height} className="h-auto w-full" role="img" aria-label={title + ': gráfico de tendencia'}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(255,255,255,.16)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </linearGradient>
              </defs>
              {Array.from({ length: ticks + 1 }).map(function (_, index) {
                const value = min + ((max - min) / ticks) * index;
                const ty = y(value);
                return (
                  <g key={index}>
                    <line x1={pad.left} x2={width - pad.right} y1={ty} y2={ty} stroke="#232323" strokeWidth="1" strokeDasharray={index === 0 ? undefined : '3 6'} />
                    <text x={pad.left - 7} y={ty + 3} textAnchor="end" fontSize="8" fill="#666">{Number(value).toFixed(value < 10 ? 1 : 0)}</text>
                  </g>
                );
              })}
              {series.map(function (item, seriesIndex) {
                const points = data.map(function (point, index) {
                  const value = Number(point.values[item.key]);
                  return Number.isFinite(value) && value > 0 ? { x: x(index), y: y(value), value: value, date: point.date } : null;
                }).filter(Boolean);
                const linePath = points.map(function (point, index) { return (index === 0 ? 'M' : 'L') + point.x + ' ' + point.y; }).join(' ');
                const style = styleList[seriesIndex % styleList.length];
                const areaPath = points.length ? linePath + ' L' + points[points.length - 1].x + ' ' + (pad.top + innerH) + ' L' + points[0].x + ' ' + (pad.top + innerH) + ' Z' : '';
                return (
                  <g key={item.key}>
                    {series.length === 1 && areaPath && <path d={areaPath} fill={'url(#' + gradientId + ')'} />}
                    {points.length > 1 && <path d={linePath} fill="none" stroke={style.stroke} strokeWidth={style.width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={style.dash} />}
                    {points.map(function (point) {
                      return (
                        <g key={point.date}>
                          <circle cx={point.x} cy={point.y} r="3.4" fill="#0D0D0D" stroke={style.stroke} strokeWidth="1.8">
                            <title>{item.label + ': ' + point.value + ' ' + (item.unit || '') + ' · ' + formatDateShort(point.date)}</title>
                          </circle>
                        </g>
                      );
                    })}
                  </g>
                );
              })}
              {data.map(function (point, index) {
                if (labelIndices.indexOf(index) < 0) return null;
                return <text key={point.date + index} x={x(index)} y={height - 8} textAnchor={index === 0 ? 'start' : index === data.length - 1 ? 'end' : 'middle'} fontSize="8" fill="#666">{formatDateShort(point.date)}</text>;
              })}
            </svg>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5">
              {series.map(function (item, seriesIndex) {
                const style = styleList[seriesIndex % styleList.length];
                return (
                  <span key={item.key} className="flex items-center gap-1.5 text-[8px] uppercase tracking-[.06em] text-[#777]">
                    <span className="inline-block h-0.5 w-4" style={{ backgroundColor: style.stroke }} />
                    {item.label}
                  </span>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-line text-center">
            <Icon name="ChartLine" size={18} className="text-[#555]" />
            <p className="mt-2 max-w-[240px] text-[10px] leading-relaxed text-[#666]">{emptyText || 'Necesitas al menos una medición con estos datos.'}</p>
          </div>
        )}
      </Card>
    );
  }

  function DeltaMetric({ label, value, unit, delta, deltaUnit, icon, hint }) {
    const hasDelta = Number.isFinite(delta) && delta !== 0;
    const positive = delta > 0;
    return (
      <div className="rounded-2xl border border-line bg-carbon p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">{label}</p>
          {icon && <Icon name={icon} size={14} className="text-[#606060]" />}
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="font-display text-[27px] font-semibold leading-none tracking-[-.055em] tabular">{value}<span className="ml-1 text-[9px] font-medium uppercase tracking-[.04em] text-[#6F6F6F]">{unit}</span></p>
          {hasDelta && (
            <span className="inline-flex items-center gap-0.5 rounded-md border border-line bg-[#101010] px-1.5 py-1 text-[8px] font-medium tabular text-[#ABABAB]">
              <Icon name={positive ? 'ArrowUpRight' : 'ArrowDownRight'} size={9} />
              {positive ? '+' : ''}{delta}{deltaUnit || unit}
            </span>
          )}
        </div>
        {hint && <p className="mt-2 text-[9px] leading-relaxed text-[#626262]">{hint}</p>}
      </div>
    );
  }

  function MeasurementModal({ open, onClose, measurement, onSave }) {
    const emptyForm = {
      id: null,
      date: D.toISODate(new Date()),
      weight: '',
      bodyFat: '',
      neck: '',
      waist: '',
      hip: '',
      chest: '',
      arm: '',
      thigh: '',
      notes: ''
    };
    const [form, setForm] = useState(emptyForm);
    useEffect(function () {
      if (!open) return;
      if (measurement) {
        setForm({
          id: measurement.id,
          date: measurement.date || D.toISODate(new Date()),
          weight: String(measurement.weight == null ? '' : measurement.weight),
          bodyFat: String(measurement.bodyFat == null ? '' : measurement.bodyFat),
          neck: String(measurement.neck == null ? '' : measurement.neck),
          waist: String(measurement.waist == null ? '' : measurement.waist),
          hip: String(measurement.hip == null ? '' : measurement.hip),
          chest: String(measurement.chest == null ? '' : measurement.chest),
          arm: String(measurement.arm == null ? '' : measurement.arm),
          thigh: String(measurement.thigh == null ? '' : measurement.thigh),
          notes: measurement.notes || ''
        });
      } else {
        setForm(Object.assign({}, emptyForm, { date: D.toISODate(new Date()) }));
      }
    }, [open, measurement]);
    function update(key, value) {
      setForm(function (prev) { return Object.assign({}, prev, { [key]: value }); });
    }
    function submit() {
      const weight = Number(form.weight);
      if (!(weight > 0)) return;
      const numericFields = ['bodyFat', 'neck', 'waist', 'hip', 'chest', 'arm', 'thigh'];
      const cleaned = Object.assign({}, form, {
        id: form.id || uid('measure'),
        date: form.date || D.toISODate(new Date()),
        weight: D.round(weight, 1),
        notes: String(form.notes || '').trim()
      });
      numericFields.forEach(function (key) {
        cleaned[key] = form[key] === '' ? null : D.round(Number(form[key]) || 0, 1);
      });
      onSave(cleaned);
    }
    return (
      <Modal
        open={open}
        onClose={onClose}
        title={measurement ? 'Editar medición' : 'Nueva medición'}
        subtitle="Composición corporal"
        footer={(
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[9px] leading-relaxed text-[#666]">Mide siempre en condiciones parecidas: misma cinta, misma hora y sin flexión.</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
              <Button size="sm" icon="Save" onClick={submit} disabled={!(Number(form.weight) > 0)}>Guardar medida</Button>
            </div>
          </div>
        )}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Fecha">
            <TextInput type="date" value={form.date} max={D.toISODate(new Date())} onChange={function (event) { update('date', event.target.value); }} />
          </Field>
          <Field label="Peso (kg)">
            <TextInput type="number" inputMode="decimal" min="25" max="400" step="0.1" value={form.weight} onChange={function (event) { update('weight', event.target.value); }} placeholder="78.8" />
          </Field>
          <Field label="Grasa corporal (%)" optional>
            <TextInput type="number" inputMode="decimal" min="2" max="65" step="0.1" value={form.bodyFat} onChange={function (event) { update('bodyFat', event.target.value); }} placeholder="16.8" />
          </Field>
        </div>
        <div className="mt-4 rounded-xl border border-line bg-[#0A0A0A] p-3">
          <p className="text-[9px] font-semibold uppercase tracking-[.14em] text-[#777]">Perímetros en centímetros</p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="Cuello" optional><TextInput type="number" inputMode="decimal" min="20" max="80" step="0.1" value={form.neck} onChange={function (event) { update('neck', event.target.value); }} /></Field>
            <Field label="Cintura" optional><TextInput type="number" inputMode="decimal" min="35" max="200" step="0.1" value={form.waist} onChange={function (event) { update('waist', event.target.value); }} /></Field>
            <Field label="Cadera" optional><TextInput type="number" inputMode="decimal" min="50" max="220" step="0.1" value={form.hip} onChange={function (event) { update('hip', event.target.value); }} /></Field>
            <Field label="Pecho" optional><TextInput type="number" inputMode="decimal" min="50" max="200" step="0.1" value={form.chest} onChange={function (event) { update('chest', event.target.value); }} /></Field>
            <Field label="Brazo" optional><TextInput type="number" inputMode="decimal" min="15" max="80" step="0.1" value={form.arm} onChange={function (event) { update('arm', event.target.value); }} /></Field>
            <Field label="Muslo" optional><TextInput type="number" inputMode="decimal" min="25" max="120" step="0.1" value={form.thigh} onChange={function (event) { update('thigh', event.target.value); }} /></Field>
          </div>
        </div>
        <Field label="Notas" optional className="mt-4">
          <TextArea value={form.notes} onChange={function (event) { update('notes', event.target.value); }} rows={3} placeholder="Condiciones de la medición, energía, adherencia…" />
        </Field>
      </Modal>
    );
  }

  function ProgressPage({ db, updateDb, toast }) {
    const [measurementOpen, setMeasurementOpen] = useState(false);
    const [editingMeasurement, setEditingMeasurement] = useState(null);
    const measurements = useMemo(function () {
      return (db.measurements || []).slice().sort(function (a, b) { return new Date(a.date).getTime() - new Date(b.date).getTime(); });
    }, [db.measurements]);
    const latest = measurements[measurements.length - 1] || null;
    const previous = measurements[measurements.length - 2] || null;
    const profile = db.profile;
    const recomp = useMemo(function () { return D.getRecompositionInsight(measurements); }, [measurements]);
    const whtr = latest ? D.calculateWHtR(latest.waist, profile.height) : null;
    const whr = latest ? D.calculateWHR(latest.waist, latest.hip) : null;
    const waistRisk = D.getWaistRisk(whtr);
    const hipRisk = D.getHipRisk(whr, profile.sex);
    const bodyweight = Number(latest && latest.weight || profile.weight) || 75;

    function delta(key) {
      if (!latest || !previous) return null;
      const current = Number(latest[key]) || 0;
      const prior = Number(previous[key]) || 0;
      if (!current || !prior) return null;
      return D.round(current - prior, 1);
    }

    function saveMeasurement(measurement) {
      updateDb(function (prev) {
        const exists = (prev.measurements || []).some(function (item) { return item.id === measurement.id; });
        const nextMeasurements = exists
          ? prev.measurements.map(function (item) { return item.id === measurement.id ? measurement : item; })
          : (prev.measurements || []).concat(measurement);
        const sorted = nextMeasurements.slice().sort(function (a, b) { return new Date(a.date).getTime() - new Date(b.date).getTime(); });
        const newest = sorted[sorted.length - 1];
        const shouldUpdateWeight = newest && newest.id === measurement.id;
        return Object.assign({}, prev, {
          measurements: nextMeasurements,
          profile: shouldUpdateWeight ? Object.assign({}, prev.profile, { weight: measurement.weight }) : prev.profile
        });
      });
      setMeasurementOpen(false);
      setEditingMeasurement(null);
      toast(editingMeasurement ? 'Medición actualizada.' : 'Medición guardada.', { detail: 'Los indicadores y gráficos ya reflejan la nueva tendencia.' });
    }

    function editMeasurement(measurement) {
      setEditingMeasurement(measurement);
      setMeasurementOpen(true);
    }

    function createMeasurement() {
      setEditingMeasurement(null);
      setMeasurementOpen(true);
    }

    function deleteMeasurement(measurement) {
      const confirmed = window.confirm('¿Eliminar la medición del ' + formatDateMedium(measurement.date) + '? Esta acción no se puede deshacer.');
      if (!confirmed) return;
      updateDb(function (prev) {
        return Object.assign({}, prev, {
          measurements: (prev.measurements || []).filter(function (item) { return item.id !== measurement.id; })
        });
      });
      toast('Medición eliminada.');
    }

    const waistDelta = recomp.available ? recomp.deltas.waist : 0;
    const muscleDelta = recomp.available ? Math.max(recomp.deltas.chest, recomp.deltas.arm, recomp.deltas.thigh) : 0;
    const recompPosition = recomp.available ? clamp(50 + waistDelta * 8, 4, 96) : 50;
    const whtrPosition = whtr == null ? 0 : clamp(((whtr - 0.35) / (0.7 - 0.35)) * 100, 2, 98);
    const waistMeasurementCount = measurements.filter(function (item) { return Number(item.waist) > 0; }).length;

    return (
      <div className="animate-fade-in">
        <PageHeader
          tab="progreso"
          actions={<Button size="sm" icon="Plus" onClick={createMeasurement}>Nueva medición</Button>}
        />
        {!measurements.length && (
          <EmptyState
            icon="Scale"
            title="Empieza con una medición"
            description="Registra peso, cintura y perímetros. Con dos mediciones la app puede mostrar tendencia y señales de recomposición."
            action={<Button icon="Plus" onClick={createMeasurement}>Registrar primera medida</Button>}
          />
        )}

        {latest && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <DeltaMetric label="Peso" value={formatNumber(latest.weight, 1)} unit="kg" delta={delta('weight')} icon="Scale" hint={latest.date ? 'Medición del ' + formatDateMedium(latest.date) : ''} />
              <DeltaMetric label="Grasa corporal" value={latest.bodyFat == null ? '—' : formatNumber(latest.bodyFat, 1)} unit="%" delta={delta('bodyFat')} icon="Dna" hint="Estimación; interpreta la tendencia, no una cifra aislada." />
              <DeltaMetric label="Cintura" value={latest.waist == null ? '—' : formatNumber(latest.waist, 1)} unit="cm" delta={delta('waist')} icon="Ruler" hint="La tendencia vale más que la variación diaria." />
              <DeltaMetric label="Cintura / altura" value={whtr == null ? '—' : whtr} unit="" icon="HeartPulse" hint={waistRisk.label + ' · referencia de tamizaje.'} />
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <Card>
                <SectionHeading
                  eyebrow="Recomposición"
                  title="Señal visual de tendencia"
                  description={recomp.available ? 'Comparación entre la primera y la última medición.' : recomp.detail}
                  action={<Badge tone={recomp.available ? 'solid' : 'dim'}>{recomp.label}</Badge>}
                />
                {recomp.available ? (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-line bg-[#101010] p-3">
                        <p className="text-[8px] uppercase tracking-[.1em] text-[#666]">Cintura</p>
                        <p className="mt-1 flex items-center gap-1 font-display text-lg font-semibold tabular"><Icon name={waistDelta <= 0 ? 'ArrowDownRight' : 'ArrowUpRight'} size={13} />{waistDelta > 0 ? '+' : ''}{waistDelta} <span className="text-[8px] text-[#777]">cm</span></p>
                      </div>
                      <div className="rounded-xl border border-line bg-[#101010] p-3">
                        <p className="text-[8px] uppercase tracking-[.1em] text-[#666]">Mejor perímetro</p>
                        <p className="mt-1 flex items-center gap-1 font-display text-lg font-semibold tabular"><Icon name={muscleDelta >= 0 ? 'ArrowUpRight' : 'ArrowDownRight'} size={13} />{muscleDelta > 0 ? '+' : ''}{D.round(muscleDelta, 1)} <span className="text-[8px] text-[#777]">cm</span></p>
                      </div>
                      <div className="rounded-xl border border-line bg-[#101010] p-3">
                        <p className="text-[8px] uppercase tracking-[.1em] text-[#666]">Ventana</p>
                        <p className="mt-1 text-[11px] font-medium text-white">{D.formatShortDate(recomp.from)} → {D.formatShortDate(recomp.to)}</p>
                      </div>
                    </div>
                    <div className="mt-6">
                      <div className="relative h-2.5 rounded-full bg-[#1B1B1B]">
                        <div className="absolute inset-y-0 left-0 w-1/3 rounded-l-full bg-[#2A2A2A]" />
                        <div className="absolute inset-y-0 left-1/3 w-1/3 bg-[#4A4A4A]" />
                        <div className="absolute inset-y-0 right-0 w-1/3 rounded-r-full bg-[#777]" />
                        <div className="absolute inset-y-0 left-1/2 w-px bg-white/40" />
                        <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-black bg-white shadow-[0_0_0_1px_#fff]" style={{ left: recompPosition + '%' }} />
                      </div>
                      <div className="mt-1.5 flex justify-between text-[8px] uppercase tracking-[.06em] text-[#5F5F5F]"><span>Cintura ↓</span><span>Estable</span><span>Cintura ↑</span></div>
                    </div>
                    <p className="mt-4 text-[10px] leading-relaxed text-[#8A8A8A]">{recomp.detail}</p>
                  </>
                ) : (
                  <div className="flex min-h-[150px] flex-col items-center justify-center rounded-xl border border-dashed border-line text-center">
                    <Icon name="ChartLine" size={20} className="text-[#555]" />
                    <p className="mt-2 max-w-[260px] text-[10px] leading-relaxed text-[#666]">Necesitas al menos dos mediciones comparables para ver la dirección de la recomposición.</p>
                  </div>
                )}
              </Card>

              <Card>
                <SectionHeading
                  eyebrow="Indicador visceral orientativo"
                  title="Cintura, altura y riesgo"
                  description="Tamizaje, no diagnóstico de grasa visceral."
                  action={<Badge tone={whtr != null && whtr >= 0.6 ? 'solid' : 'dim'}>{waistRisk.label}</Badge>}
                />
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-line bg-[#101010] p-3">
                    <p className="text-[8px] uppercase tracking-[.1em] text-[#666]">ICA</p>
                    <p className="mt-1 font-display text-2xl font-semibold tracking-[-.04em] tabular">{whtr == null ? '—' : whtr}</p>
                    <p className="mt-1 text-[9px] leading-relaxed text-[#666]">Cintura ÷ altura</p>
                  </div>
                  <div className="rounded-xl border border-line bg-[#101010] p-3">
                    <p className="text-[8px] uppercase tracking-[.1em] text-[#666]">Cintura-cadera</p>
                    <p className="mt-1 font-display text-2xl font-semibold tracking-[-.04em] tabular">{whr == null ? '—' : whr}</p>
                    <p className="mt-1 text-[9px] leading-relaxed text-[#666]">{hipRisk.label}</p>
                  </div>
                </div>
                {whtr != null ? (
                  <>
                    <div className="mt-6">
                      <div className="relative h-3 overflow-hidden rounded-full">
                        <div className="absolute inset-y-0 left-0 w-[43%] bg-[#252525]" />
                        <div className="absolute inset-y-0 left-[43%] w-[28%] bg-[#666]" />
                        <div className="absolute inset-y-0 right-0 w-[29%] bg-[#D9D9D9]" />
                        <div className="absolute inset-y-0 left-[43%] w-px bg-black/70" />
                        <div className="absolute inset-y-0 left-[71%] w-px bg-black/70" />
                        <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-black bg-white shadow-[0_0_0_1px_#fff]" style={{ left: whtrPosition + '%' }} />
                      </div>
                      <div className="mt-2 flex justify-between text-[8px] uppercase tracking-[.06em] text-[#5F5F5F]"><span>&lt; 0.50</span><span>0.50–0.59</span><span>≥ 0.60</span></div>
                    </div>
                    <p className="mt-4 text-[10px] leading-relaxed text-[#8A8A8A]">{waistRisk.detail} {whtr < 0.5 ? 'Mantén la tendencia y confirma con fuerza y medidas.' : 'Vigila la tendencia de cintura y consulta si hay otros factores de riesgo cardiometabólico.'}</p>
                  </>
                ) : (
                  <p className="mt-5 rounded-xl border border-dashed border-line p-3 text-[10px] leading-relaxed text-[#666]">Añade cintura a tus mediciones para calcular el índice cintura-altura.</p>
                )}
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-[#0A0A0A] p-2.5">
                  <Icon name="Info" size={11} className="mt-0.5 shrink-0 text-[#666]" />
                  <p className="text-[9px] leading-relaxed text-[#666]">El ICA es un tamizaje poblacional (Ashwell et al., 2012). No mide grasa visceral directamente ni sustituye una valoración clínica.</p>
                </div>
              </Card>
            </div>

            <div className="mt-8">
              <SectionHeading eyebrow="Gráficos" title="Tendencias corporales" description={'Datos ordenados por fecha. ' + measurements.length + ' ' + plural(measurements.length, 'medición registrada', 'mediciones registradas') + '.'} />
              <div className="grid gap-4 lg:grid-cols-2">
                <MeasurementChart
                  measurements={measurements}
                  title="Peso corporal"
                  description="Contexto: glucógeno, sodio y digestión mueven el peso a diario."
                  unit="kg"
                  series={[{ key: 'weight', label: 'Peso', unit: 'kg' }]}
                  emptyText="Registra tu peso para ver la tendencia."
                />
                <MeasurementChart
                  measurements={measurements}
                  title="Grasa corporal"
                  description="La estimación por bioimpedancia tiene error; observa la dirección."
                  unit="%"
                  series={[{ key: 'bodyFat', label: 'Grasa', unit: '%' }]}
                  emptyText="Añade el porcentaje de grasa en tus mediciones."
                />
                <MeasurementChart
                  measurements={measurements}
                  title="Cintura"
                  description="Misma cinta, misma referencia anatómica y sin contener la respiración."
                  unit="cm"
                  series={[{ key: 'waist', label: 'Cintura', unit: 'cm' }]}
                  emptyText="Necesitas al menos una medición de cintura."
                />
                <MeasurementChart
                  measurements={measurements}
                  title="Perímetros"
                  description="Cuello, cadera, pecho, brazo y muslo en centímetros."
                  unit="cm"
                  series={[
                    { key: 'neck', label: 'Cuello', unit: 'cm' },
                    { key: 'hip', label: 'Cadera', unit: 'cm' },
                    { key: 'chest', label: 'Pecho', unit: 'cm' },
                    { key: 'arm', label: 'Brazo', unit: 'cm' },
                    { key: 'thigh', label: 'Muslo', unit: 'cm' }
                  ]}
                  emptyText="Añade al menos un perímetro para graficarlo."
                />
              </div>
            </div>

            <div className="mt-8">
              <SectionHeading
                eyebrow="Registro"
                title="Historial de medidas"
                description="Edita una entrada si la mediste en otras condiciones o elimínala si fue un error."
                action={<Button size="sm" icon="Plus" onClick={createMeasurement}>Añadir</Button>}
              />
              <Card padded={false} className="overflow-hidden">
                <div className="hidden grid-cols-[1.1fr_.72fr_.72fr_.72fr_.72fr_.72fr_.8fr_72px] gap-2 border-b border-line px-4 py-2.5 text-[8px] font-semibold uppercase tracking-[.1em] text-[#666] lg:grid">
                  <span>Fecha</span><span>Peso</span><span>Grasa</span><span>Cintura</span><span>Cadera</span><span>Brazo</span><span>ICA</span><span className="text-right">Acciones</span>
                </div>
                <div className="divide-y divide-line">
                  {measurements.slice().reverse().map(function (measurement) {
                    const ratio = D.calculateWHtR(measurement.waist, profile.height);
                    return (
                      <div key={measurement.id} className="grid gap-2 px-4 py-3.5 lg:grid-cols-[1.1fr_.72fr_.72fr_.72fr_.72fr_.72fr_.8fr_72px] lg:items-center">
                        <div className="flex items-center justify-between gap-2 lg:block">
                          <p className="text-[11px] font-medium text-white">{formatDateMedium(measurement.date)}</p>
                          <span className="text-[8px] uppercase tracking-[.08em] text-[#666] lg:hidden">{measurement.weight} kg</span>
                        </div>
                        <div className="hidden lg:block"><span className="text-[10px] tabular text-[#C7C7C7]">{formatNumber(measurement.weight, 1)} kg</span></div>
                        <div className="hidden lg:block"><span className="text-[10px] tabular text-[#C7C7C7]">{measurement.bodyFat == null ? '—' : formatNumber(measurement.bodyFat, 1) + '%'}</span></div>
                        <div className="hidden lg:block"><span className="text-[10px] tabular text-[#C7C7C7]">{measurement.waist == null ? '—' : formatNumber(measurement.waist, 1) + ' cm'}</span></div>
                        <div className="hidden lg:block"><span className="text-[10px] tabular text-[#C7C7C7]">{measurement.hip == null ? '—' : formatNumber(measurement.hip, 1) + ' cm'}</span></div>
                        <div className="hidden lg:block"><span className="text-[10px] tabular text-[#C7C7C7]">{measurement.arm == null ? '—' : formatNumber(measurement.arm, 1) + ' cm'}</span></div>
                        <div className="hidden lg:block"><span className="text-[10px] tabular text-[#C7C7C7]">{ratio == null ? '—' : ratio}</span></div>
                        <div className="flex items-center justify-between gap-2 lg:justify-end">
                          <div className="flex flex-wrap gap-1.5 lg:hidden">
                            {measurement.bodyFat != null && <Badge tone="dim">{measurement.bodyFat}% grasa</Badge>}
                            {measurement.waist != null && <Badge tone="dim">Cintura {measurement.waist}</Badge>}
                            {ratio != null && <Badge tone="dim">ICA {ratio}</Badge>}
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <IconButton icon="Pencil" label="Editar medición" onClick={function () { editMeasurement(measurement); }} />
                            <IconButton icon="Trash2" label="Eliminar medición" onClick={function () { deleteMeasurement(measurement); }} />
                          </div>
                        </div>
                        {measurement.notes && <p className="text-[9px] leading-relaxed text-[#666] lg:col-span-7">{measurement.notes}</p>}
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          </>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            { icon: 'Ruler', title: 'Consistencia', text: 'Mide cintura sobre el ombligo o el punto más estrecho, siempre igual. No uses dos referencias distintas.' },
            { icon: 'Scale', title: 'Contexto', text: 'El peso diario fluctúa. Usa una media semanal y cruza con cintura, fuerza y sueño.' },
            { icon: 'HeartPulse', title: 'Salud', text: 'Los índices son tamizajes. Si hay síntomas o factores de riesgo, consulta a un profesional.' }
          ].map(function (item) {
            return (
              <div key={item.title} className="rounded-2xl border border-line bg-[#0A0A0A] p-4">
                <Icon name={item.icon} size={15} className="text-[#A3A3A3]" />
                <p className="mt-3 text-[11px] font-semibold text-white">{item.title}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-[#777]">{item.text}</p>
              </div>
            );
          })}
        </div>

        <MeasurementModal open={measurementOpen} onClose={function () { setMeasurementOpen(false); setEditingMeasurement(null); }} measurement={editingMeasurement} onSave={saveMeasurement} />
      </div>
    );
  }

  function NutritionPage({ db, updateDb, toast, navigate, openProfile }) {
    const latestMeasurement = D.getLatestMeasurement(db.measurements);
    const initialWeight = String(latestMeasurement ? latestMeasurement.weight : db.profile.weight || 75);
    const [form, setForm] = useState({
      weight: initialWeight,
      goal: db.profile.goal || 'recomposicion',
      activity: db.profile.activity || 'moderado',
      proteinGkg: db.profile.proteinTarget || 2.0,
      fatGkg: 0.9
    });
    const [foodQuery, setFoodQuery] = useState('');
    const [foodFilter, setFoodFilter] = useState('todos');
    const [selectedFood, setSelectedFood] = useState(null);
    const profile = db.profile;
    const calcProfile = Object.assign({}, profile, { goal: form.goal, activity: form.activity });
    const targets = useMemo(function () {
      return D.getNutrientTargets(calcProfile, Number(form.weight) || profile.weight, {
        goal: form.goal,
        proteinGkg: form.proteinGkg,
        fatGkg: form.fatGkg
      });
    }, [profile, form.goal, form.activity, form.weight, form.proteinGkg, form.fatGkg]);
    const generatedPlan = useMemo(function () {
      return AI.buildNutritionPlan(db, {
        goal: form.goal,
        activity: form.activity,
        weight: Number(form.weight) || profile.weight,
        proteinGkg: form.proteinGkg,
        fatGkg: form.fatGkg
      });
    }, [db, form.goal, form.activity, form.weight, form.proteinGkg, form.fatGkg]);
    const nutritionPlan = db.nutritionPlan || generatedPlan;
    const goal = D.GOALS.find(function (item) { return item.id === form.goal; }) || D.GOALS[2];

    function saveNutritionPlan(nextPlan) {
      updateDb(function (prev) {
        return Object.assign({}, prev, { nutritionPlan: nextPlan, nutritionPlansUpdatedAt: Date.now() });
      });
    }

    function regenerateNutritionPlan() {
      const indexes = {};
      nutritionPlan.meals.forEach(function (meal) {
        indexes[meal.id] = ((meal.optionIndex || 0) + 1) % Math.max(1, meal.optionCount || 1);
      });
      const next = AI.buildNutritionPlan(db, {
        goal: form.goal,
        activity: form.activity,
        weight: Number(form.weight) || profile.weight,
        proteinGkg: form.proteinGkg,
        fatGkg: form.fatGkg,
        optionIndexes: indexes
      });
      saveNutritionPlan(next);
      toast('Plan recalculado con nuevas alternativas.', { detail: 'Puedes ajustar gramos, cambiar comidas y marcar las completadas.', icon: 'RefreshCw' });
    }
    const proteinPercent = clamp(targets.proteinPercent || 0, 0, 100);
    const carbsPercent = clamp(targets.carbsPercent || 0, 0, 100);
    const fatPercent = clamp(targets.fatPercent || 0, 0, 100);
    const evidenceIds = ['protein', 'proteinISSN', 'energyDensity'];
    const evidence = evidenceIds.map(function (id) { return D.SCIENTIFIC_REFERENCES[id]; }).filter(Boolean);

    function update(key, value) {
      setForm(function (prev) { return Object.assign({}, prev, { [key]: value }); });
    }

    function syncProfile() {
      setForm({
        weight: String(latestMeasurement ? latestMeasurement.weight : profile.weight || 75),
        goal: profile.goal || 'recomposicion',
        activity: profile.activity || 'moderado',
        proteinGkg: profile.proteinTarget || 2.0,
        fatGkg: 0.9
      });
      toast('Cálculo sincronizado con tu perfil.', { detail: 'Puedes seguir ajustando los controles sin modificar tus datos.' });
    }

    const foodsWithGroup = D.FOODS.map(function (food) {
      const group = food.verdict === 'recomendado' ? 'recomendado' : food.verdict === 'evitar' ? 'evitar' : 'ajustar';
      return Object.assign({}, food, { verdictGroup: group });
    });
    const filteredFoods = foodsWithGroup.filter(function (food) {
      const q = AI.normalizeText(foodQuery);
      const matchesQuery = !q || AI.normalizeText(food.name).indexOf(q) >= 0 || AI.normalizeText(food.category).indexOf(q) >= 0;
      const matchesFilter = foodFilter === 'todos' || food.verdictGroup === foodFilter;
      return matchesQuery && matchesFilter;
    });
    const counts = {
      todos: foodsWithGroup.length,
      recomendado: foodsWithGroup.filter(function (food) { return food.verdictGroup === 'recomendado'; }).length,
      ajustar: foodsWithGroup.filter(function (food) { return food.verdictGroup === 'ajustar'; }).length,
      evitar: foodsWithGroup.filter(function (food) { return food.verdictGroup === 'evitar'; }).length
    };
    const mealProtein = targets.mealProtein;
    const mealTemplates = [
      {
        title: 'Desayuno',
        icon: 'Apple',
        food: 'Batido de avena, guineo y yogur griego',
        detail: 'Avena medida + yogur griego + guineo. Añade huevos si necesitas más proteína.',
        approxProtein: '26–38 g',
        note: 'Sin azúcar añadida; licúa solo lo que vayas a consumir.'
      },
      {
        title: 'Almuerzo',
        icon: 'Utensils',
        food: 'Seco de pollo sin piel + arroz + ensalada',
        detail: 'Proteína magra, carbohidrato medido y volumen vegetal. Pide la salsa aparte.',
        approxProtein: '35–45 g',
        note: 'Ajusta el arroz según el objetivo y tu hambre real.'
      },
      {
        title: 'Merienda',
        icon: 'Activity',
        food: 'Yogur griego + bowl de frutas locales',
        detail: 'Yogur natural o griego sin azúcar con papaya, piña, mora y semillas.',
        approxProtein: '20–25 g',
        note: 'Una opción práctica si el hambre aparece lejos de casa.'
      },
      {
        title: 'Cena',
        icon: 'Moon',
        food: 'Pescado a la plancha + verde asado + ensalada',
        detail: 'Pescado, verde asado y verduras de temporada. Usa poco aceite.',
        approxProtein: '35–42 g',
        note: 'Si entrenas tarde, incluye una porción medida de carbohidrato.'
      }
    ];

    return (
      <div className="animate-fade-in">
        <PageHeader
          tab="nutricion"
          actions={(
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" icon="UserRound" onClick={openProfile}>Perfil</Button>
              <Button size="sm" icon="RefreshCw" onClick={syncProfile}>Usar mi perfil</Button>
            </div>
          )}
        />

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Calorías objetivo" value={formatNumber(targets.calories)} suffix="kcal" icon="Flame" hint={targets.adjustmentLabel + ' · TDEE ' + formatNumber(targets.tdee) + ' kcal.'} emphasis />
          <StatTile label="Proteína" value={formatNumber(targets.protein)} suffix="g" icon="Beef" hint={targets.proteinGkg + ' g/kg · ' + targets.proteinPercent + '% de la energía.'} />
          <StatTile label="Carbohidratos" value={formatNumber(targets.carbs)} suffix="g" icon="Wheat" hint={'Resto de energía · ' + targets.carbsPercent + '%.'} />
          <StatTile label="Grasa" value={formatNumber(targets.fat)} suffix="g" icon="Droplets" hint={targets.fatGkg + ' g/kg · ' + targets.fatPercent + '%.'} />
        </div>

        <div className="mb-6">
          <NutritionPlanPanel
            db={db}
            plan={nutritionPlan}
            onUpdatePlan={saveNutritionPlan}
            onRegenerate={regenerateNutritionPlan}
            toast={toast}
            navigate={navigate}
            openProfile={openProfile}
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.15fr_.85fr]">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#6F6F6F]">Calculadora de macros</p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-.04em]">Energía para tu objetivo</h2>
                <p className="mt-1 max-w-lg text-[10px] leading-relaxed text-[#7A7A7A]">Mifflin-St Jeor + actividad. La proteína parte de 1.6–2.2 g/kg; el rango no es una cuota de “más es mejor”.</p>
              </div>
              <Badge tone="solid" icon="Apple">{goal.short}</Badge>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Peso para el cálculo (kg)">
                <TextInput type="number" inputMode="decimal" min="25" max="400" step="0.1" value={form.weight} onChange={function (event) { update('weight', event.target.value); }} />
              </Field>
              <Field label="Actividad diaria" hint={targets.activity.detail}>
                <Select value={form.activity} onChange={function (event) { update('activity', event.target.value); }}>
                  {D.ACTIVITY_LEVELS.map(function (activity) { return <option key={activity.id} value={activity.id}>{activity.label}</option>; })}
                </Select>
              </Field>
            </div>

            <div className="mt-4">
              <Field label="Objetivo energético">
                <div className="grid gap-2 sm:grid-cols-3">
                  {D.GOALS.map(function (item) {
                    const active = form.goal === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={function () { update('goal', item.id); }}
                        className={['rounded-xl border p-3 text-left transition', active ? 'border-white bg-white text-black' : 'border-line bg-[#101010] text-white hover:border-white/25'].join(' ')}
                      >
                        <span className="block text-[10px] font-semibold uppercase tracking-[.06em]">{item.short}</span>
                        <span className={['mt-1 block text-[9px] leading-relaxed', active ? 'text-black/65' : 'text-[#777]'].join(' ')}>{item.detail}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <label className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#A3A3A3]" htmlFor="protein-slider">Proteína</label>
                  <span className="font-display text-sm font-semibold tabular">{targets.proteinGkg} g/kg</span>
                </div>
                <input
                  id="protein-slider"
                  type="range"
                  min="1.6"
                  max="2.2"
                  step="0.1"
                  value={form.proteinGkg}
                  onChange={function (event) { update('proteinGkg', Number(event.target.value)); }}
                  className="w-full"
                  style={{ '--range-progress': ((form.proteinGkg - 1.6) / 0.6) * 100 + '%' }}
                  aria-label="Proteína en gramos por kilo"
                />
                <div className="mt-1.5 flex justify-between text-[8px] text-[#5F5F5F]"><span>1.6 mínimo</span><span>2.2</span></div>
                <p className="mt-2 text-[9px] leading-relaxed text-[#6D6D6D]">Morton et al. (2018): el efecto se estabiliza cerca de 1.6 g/kg, con incertidumbre hasta ~2.2. La ISSN respalda 1.4–2.0 para la mayoría.</p>
              </div>
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <label className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#A3A3A3]" htmlFor="fat-slider">Grasa</label>
                  <span className="font-display text-sm font-semibold tabular">{form.fatGkg} g/kg</span>
                </div>
                <input
                  id="fat-slider"
                  type="range"
                  min="0.7"
                  max="1.2"
                  step="0.1"
                  value={form.fatGkg}
                  onChange={function (event) { update('fatGkg', Number(event.target.value)); }}
                  className="w-full"
                  style={{ '--range-progress': ((form.fatGkg - 0.7) / 0.5) * 100 + '%' }}
                  aria-label="Grasa en gramos por kilo"
                />
                <div className="mt-1.5 flex justify-between text-[8px] text-[#5F5F5F]"><span>0.7 g/kg</span><span>1.2 g/kg</span></div>
                <p className="mt-2 text-[9px] leading-relaxed text-[#6D6D6D]">La grasa cubre funciones hormonales y absorción de vitaminas. El resto de la energía se reparte en carbohidratos según rendimiento y preferencia.</p>
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl border border-white/15 bg-[#101010]">
              <div className="flex flex-col gap-5 border-b border-line p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
                <div>
                  <p className="text-[8px] font-semibold uppercase tracking-[.16em] text-[#777]">Objetivo calórico diario</p>
                  <p className="mt-1 font-display text-[46px] font-semibold leading-none tracking-[-.07em] tabular sm:text-[52px]">{formatNumber(targets.calories)} <span className="text-[12px] font-medium tracking-normal text-[#777]">kcal</span></p>
                  <p className="mt-2 text-[10px] text-[#A3A3A3]">{targets.adjustmentLabel} · TDEE {targets.tdee} kcal · BMR {targets.bmr} kcal</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[8px] uppercase tracking-[.12em] text-[#666]">Proteína diaria</p>
                  <p className="mt-1 font-display text-2xl font-semibold tracking-[-.04em] tabular">{targets.protein} <span className="text-[10px] text-[#777]">g</span></p>
                  <p className="mt-0.5 text-[9px] text-[#666]">≈ {targets.proteinGkg} g/kg · {targets.proteinRange[0]}–{targets.proteinRange[1]} g de rango</p>
                </div>
              </div>
              <div className="p-4 sm:p-5">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#242424]">
                  <div className="h-full bg-white transition-all duration-300" style={{ width: proteinPercent + '%' }} />
                  <div className="h-full bg-[#8A8A8A] transition-all duration-300" style={{ width: carbsPercent + '%' }} />
                  <div className="h-full bg-[#4C4C4C] transition-all duration-300" style={{ width: fatPercent + '%' }} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-[8px] uppercase tracking-[.1em] text-[#777]"><span className="h-1.5 w-1.5 rounded-full bg-white" /> Proteína</p>
                    <p className="mt-1 font-display text-lg font-semibold tabular">{targets.protein} <span className="text-[9px] text-[#666]">g</span></p>
                    <p className="text-[8px] tabular text-[#5F5F5F]">{targets.proteinKcal} kcal · {targets.proteinPercent}%</p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 text-[8px] uppercase tracking-[.1em] text-[#777]"><span className="h-1.5 w-1.5 rounded-full bg-[#8A8A8A]" /> Carbos</p>
                    <p className="mt-1 font-display text-lg font-semibold tabular">{targets.carbs} <span className="text-[9px] text-[#666]">g</span></p>
                    <p className="text-[8px] tabular text-[#5F5F5F]">{targets.carbsKcal} kcal · {targets.carbsPercent}%</p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 text-[8px] uppercase tracking-[.1em] text-[#777]"><span className="h-1.5 w-1.5 rounded-full bg-[#4C4C4C]" /> Grasa</p>
                    <p className="mt-1 font-display text-lg font-semibold tabular">{targets.fat} <span className="text-[9px] text-[#666]">g</span></p>
                    <p className="text-[8px] tabular text-[#5F5F5F]">{targets.fatKcal} kcal · {targets.fatPercent}%</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3">
                  <div>
                    <p className="text-[8px] uppercase tracking-[.1em] text-[#666]">Fibra orientativa</p>
                    <p className="mt-1 text-[11px] font-medium tabular text-white">{targets.fiber} g</p>
                  </div>
                  <div>
                    <p className="text-[8px] uppercase tracking-[.1em] text-[#666]">Proteína por comida</p>
                    <p className="mt-1 text-[11px] font-medium tabular text-white">≈ {targets.mealProtein} g × 4</p>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-[9px] leading-relaxed text-[#626262]">Estimación orientativa, no una prescripción médica. Ajusta según hambre, rendimiento, adherencia y evolución de peso/cintura durante 2–4 semanas.</p>
          </Card>

          <div className="space-y-4">
            <Card>
              <SectionHeading eyebrow="Reparto práctico" title="Cuatro comidas, proteína alta" />
              <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-[#101010] px-3 py-2.5">
                <span className="text-[9px] uppercase tracking-[.1em] text-[#777]">Objetivo por comida</span>
                <span className="font-display text-lg font-semibold tabular">{mealProtein} g</span>
              </div>
              <div className="space-y-2">
                {mealTemplates.map(function (meal) {
                  return (
                    <div key={meal.title} className="rounded-xl border border-line bg-[#0F0F0F] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-[#151515] text-[#A3A3A3]"><Icon name={meal.icon} size={13} /></span>
                          <div>
                            <p className="text-[9px] font-semibold uppercase tracking-[.1em] text-[#777]">{meal.title}</p>
                            <p className="mt-0.5 text-[11px] font-medium text-white">{meal.food}</p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[9px] tabular text-[#999]">{meal.approxProtein}</span>
                      </div>
                      <p className="mt-2 text-[9px] leading-relaxed text-[#707070]">{meal.detail}</p>
                      <p className="mt-1 text-[8px] leading-relaxed text-[#5B5B5B]">{meal.note}</p>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="bg-[#090909]">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-[#131313] text-[#A3A3A3]"><Icon name="ShieldCheck" size={16} /></span>
                <div>
                  <p className="text-[11px] font-semibold text-white">Evidencia que sostiene los números</p>
                  <div className="mt-2 space-y-2.5">
                    {evidence.map(function (reference, index) {
                      return (
                        <div key={index} className="border-t border-line/70 pt-2.5 first:border-0 first:pt-0">
                          <p className="text-[9px] font-medium leading-relaxed text-[#D4D4D4]">{reference.authors} ({reference.year})</p>
                          <p className="mt-0.5 text-[8px] leading-relaxed text-[#6F6F6F]">{reference.source}</p>
                          <p className="mt-1 text-[9px] leading-relaxed text-[#8A8A8A]">{reference.finding}</p>
                          <a href={'https://pubmed.ncbi.nlm.nih.gov/' + (reference.pmid || '') + '/'} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[8px] font-semibold uppercase tracking-[.08em] text-white hover:text-[#BFBFBF]">
                            PMID {reference.pmid || 'N/D'} <Icon name="ArrowUpRight" size={9} />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>

        <div className="mt-8">
          <SectionHeading
            eyebrow="Semáforo ecuatoriano"
            title="Lo que se sienta a tu mesa"
            description="Veredictos de estilo de vida, no prohibiciones. La porción, la cocción y el contexto diario cambian el resultado."
            action={<Badge tone="dim">{filteredFoods.length} platos</Badge>}
          />
          <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Icon name="Search" size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666]" />
              <input value={foodQuery} onChange={function (event) { setFoodQuery(event.target.value); }} placeholder="Buscar encebollado, seco, bolón…" className={inputClass + ' pl-10'} aria-label="Buscar comida ecuatoriana" />
            </div>
            <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-line bg-[#0A0A0A] p-1" style={{ scrollbarWidth: 'none' }}>
              {[
                { id: 'todos', label: 'Todos', count: counts.todos },
                { id: 'recomendado', label: 'Recomendado', count: counts.recomendado },
                { id: 'ajustar', label: 'Con ajustes', count: counts.ajustar },
                { id: 'evitar', label: 'Evitar exceso', count: counts.evitar }
              ].map(function (filter) {
                const active = foodFilter === filter.id;
                return (
                  <button key={filter.id} type="button" onClick={function () { setFoodFilter(filter.id); }} className={['flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[9px] font-semibold uppercase tracking-[.08em] transition', active ? 'bg-white text-black' : 'text-[#777] hover:text-white'].join(' ')}>
                    {filter.label} <span className={['rounded-full px-1.5 py-0.5 text-[8px] tabular', active ? 'bg-black/10 text-black' : 'bg-white/[0.06] text-[#666]'].join(' ')}>{filter.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredFoods.map(function (food) {
              const verdict = D.FOOD_VERDICTS[food.verdict] || D.FOOD_VERDICTS.ajustes;
              const isRecommended = food.verdictGroup === 'recomendado';
              const isAvoid = food.verdictGroup === 'evitar';
              return (
                <button
                  key={food.id}
                  type="button"
                  onClick={function () { setSelectedFood(food); }}
                  className="group flex min-h-[190px] flex-col justify-between rounded-2xl border border-line bg-carbon p-4 text-left transition hover:border-white/25 hover:bg-[#111] focus-ring"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span className={['grid h-8 w-8 shrink-0 place-items-center rounded-lg border', isRecommended ? 'border-white bg-white text-black' : isAvoid ? 'border-white/35 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.18)_0,rgba(255,255,255,.18)_1px,transparent_1px,transparent_5px)] text-white' : 'border-line bg-[#141414] text-[#A3A3A3]'].join(' ')}>
                        <Icon name={verdict.icon === 'check' ? 'Check' : verdict.icon === 'x' ? 'X' : 'Minus'} size={14} strokeWidth={2.2} />
                      </span>
                      <Badge tone={isRecommended ? 'solid' : 'dim'}>{verdict.label}</Badge>
                    </div>
                    <h3 className="mt-3 font-display text-[17px] font-semibold leading-tight tracking-[-.025em] text-white">{food.name}</h3>
                    <p className="mt-1 text-[9px] uppercase tracking-[.08em] text-[#656565]">{food.category} · {food.meal}</p>
                    <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-[#818181]">{food.why}</p>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
                    <div>
                      <p className="text-[8px] uppercase tracking-[.1em] text-[#626262]">Porción de referencia</p>
                      <p className="mt-1 text-[11px] font-medium tabular text-[#CFCFCF]">{food.macros.kcal} kcal · {food.macros.protein} g proteína</p>
                    </div>
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-line bg-[#121212] text-[#777] transition group-hover:border-white group-hover:bg-white group-hover:text-black"><Icon name="ArrowUpRight" size={13} /></span>
                  </div>
                </button>
              );
            })}
          </div>

          {!filteredFoods.length && (
            <EmptyState icon="Search" title="Sin resultados" description="Prueba con el nombre de un plato o cambia el filtro del semáforo." action={<Button variant="secondary" onClick={function () { setFoodQuery(''); setFoodFilter('todos'); }}>Limpiar filtros</Button>} />
          )}
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            { icon: 'Target', title: 'Método, no alimento mágico', text: 'Ningún plato aislado define tu composición corporal. Tu patrón semanal y la adherencia mandan.' },
            { icon: 'Utensils', title: 'Porción explícita', text: 'Mide el arroz, el aceite y los acompañamientos fritos. La diferencia está en la cantidad y la frecuencia.' },
            { icon: 'Info', title: 'Datos aproximados', text: 'Los valores de los platos son referencias para planificar, no análisis de laboratorio de tu receta.' }
          ].map(function (item) {
            return (
              <div key={item.title} className="rounded-2xl border border-line bg-[#0A0A0A] p-4">
                <Icon name={item.icon} size={15} className="text-[#A3A3A3]" />
                <p className="mt-3 text-[11px] font-semibold text-white">{item.title}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-[#777]">{item.text}</p>
              </div>
            );
          })}
        </div>

        <FoodDetailModal food={selectedFood} open={Boolean(selectedFood)} onClose={function () { setSelectedFood(null); }} />
      </div>
    );
  }

  function FoodDetailModal({ food, open, onClose }) {
    if (!food) return null;
    const verdict = D.FOOD_VERDICTS[food.verdict] || D.FOOD_VERDICTS.ajustes;
    return (
      <Modal open={open} onClose={onClose} title={food.name} subtitle={food.category + ' · ' + food.serving} size="lg">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={food.verdictGroup === 'recomendado' ? 'solid' : 'default'} icon={food.verdictGroup === 'recomendado' ? 'Check' : food.verdictGroup === 'evitar' ? 'X' : 'Minus'}>{verdict.label}</Badge>
          <Badge tone="dim">{food.meal}</Badge>
          <Badge tone="dim">Referencia por porción</Badge>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {[
            { label: 'Calorías', value: food.macros.kcal, unit: 'kcal' },
            { label: 'Proteína', value: food.macros.protein, unit: 'g' },
            { label: 'Carbos', value: food.macros.carbs, unit: 'g' },
            { label: 'Grasa', value: food.macros.fat, unit: 'g' }
          ].map(function (macro) {
            return (
              <div key={macro.label} className="rounded-xl border border-line bg-[#101010] p-2.5 sm:p-3">
                <p className="text-[7px] uppercase tracking-[.08em] text-[#666] sm:text-[8px]">{macro.label}</p>
                <p className="mt-1 font-display text-base font-semibold tabular sm:text-lg">{macro.value}<span className="ml-0.5 text-[8px] font-normal text-[#666]">{macro.unit}</span></p>
              </div>
            );
          })}
        </div>
        <div className="mt-4 space-y-3">
          {[
            { title: 'Por qué sí', text: food.why, icon: 'Check' },
            { title: 'Fisiología y contexto', text: food.physiology, icon: 'Activity' },
            { title: 'Cómo ajustarlo', text: food.adjust, icon: 'SlidersHorizontal' }
          ].map(function (block) {
            return (
              <div key={block.title} className="rounded-xl border border-line bg-[#0F0F0F] p-3.5">
                <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]"><Icon name={block.icon} size={11} /> {block.title}</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#B8B8B8]">{block.text}</p>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-[#0A0A0A] p-3">
          <Icon name="BookOpen" size={12} className="mt-0.5 shrink-0 text-[#666]" />
          <p className="text-[9px] leading-relaxed text-[#777]">{food.evidence} Los valores son aproximados y dependen de la receta, el aceite y el tamaño de la porción.</p>
        </div>
        <div className="mt-4 flex justify-end"><Button size="sm" onClick={onClose}>Cerrar</Button></div>
      </Modal>
    );
  }

  function renderInlineMarkdown(text) {
    const source = String(text || '');
    const parts = source.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(function (part) { return part !== ''; });
    return parts.map(function (part, index) {
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        return <strong key={index} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
      }
      if (/^`[^`]+`$/.test(part)) {
        return <code key={index} className="rounded bg-[#1B1B1B] px-1 py-0.5 font-mono text-[10px] text-[#E5E5E5]">{part.slice(1, -1)}</code>;
      }
      return <React.Fragment key={index}>{part}</React.Fragment>;
    });
  }

  function MarkdownText({ text }) {
    const lines = String(text || '').split(/\r?\n/);
    const blocks = [];
    let list = null;
    let key = 0;
    function flushList() {
      if (!list) return;
      const Tag = list.type === 'ol' ? 'ol' : 'ul';
      blocks.push(
        <Tag key={'list-' + key++} className={list.type === 'ol' ? 'ml-4 list-decimal space-y-1.5' : 'ml-4 list-disc space-y-1.5'}>
          {list.items.map(function (item, index) {
            return <li key={index} className="pl-1 text-[#C4C4C4]">{renderInlineMarkdown(item)}</li>;
          })}
        </Tag>
      );
      list = null;
    }
    lines.forEach(function (line) {
      const trimmed = line.trim();
      if (!trimmed) {
        flushList();
        return;
      }
      const heading = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        flushList();
        const level = heading[1].length;
        const content = heading[2];
        blocks.push(
          <p key={'heading-' + key++} className={level <= 2 ? 'mt-4 font-display text-[15px] font-semibold tracking-[-.02em] text-white first:mt-0' : 'mt-3 text-[11px] font-semibold uppercase tracking-[.08em] text-[#E5E5E5] first:mt-0'}>
            {renderInlineMarkdown(content)}
          </p>
        );
        return;
      }
      const bullet = trimmed.match(/^[-*•]\s+(.*)$/);
      if (bullet) {
        if (!list || list.type !== 'ul') {
          flushList();
          list = { type: 'ul', items: [] };
        }
        list.items.push(bullet[1]);
        return;
      }
      const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
      if (numbered) {
        if (!list || list.type !== 'ol') {
          flushList();
          list = { type: 'ol', items: [] };
        }
        list.items.push(numbered[1]);
        return;
      }
      flushList();
      blocks.push(
        <p key={'paragraph-' + key++} className="text-[11px] leading-relaxed text-[#C4C4C4]">
          {renderInlineMarkdown(trimmed)}
        </p>
      );
    });
    flushList();
    return <div className="space-y-1.5">{blocks}</div>;
  }

  function ReferenceList({ references, title }) {
    if (!references || !references.length) return null;
    return (
      <div className="mt-4 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.14em] text-[#A3A3A3]">
            <Icon name="BookOpen" size={11} />
            {title || 'Referencias científicas (PubMed / consensos)'}
          </p>
          <span className="text-[8px] tabular text-[#5F5F5F]">{references.length}</span>
        </div>
        <div className="mt-2.5 space-y-2.5">
          {references.map(function (reference, index) {
            return (
              <div key={(reference.pmid || reference.title || index) + '-' + index} className="rounded-xl border border-line/80 bg-[#0A0A0A] p-3">
                <p className="text-[10px] font-medium leading-relaxed text-[#D4D4D4]">{reference.authors} ({reference.year}). <span className="font-normal text-[#A3A3A3]">{reference.title}</span></p>
                <p className="mt-1 text-[9px] leading-relaxed text-[#6F6F6F]">{reference.source}</p>
                {reference.finding && <p className="mt-1.5 text-[9px] leading-relaxed text-[#8C8C8C]">{reference.finding}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {reference.pmid && (
                    <a href={'https://pubmed.ncbi.nlm.nih.gov/' + reference.pmid + '/'} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[8px] font-semibold uppercase tracking-[.07em] text-white hover:text-[#BFBFBF]">
                      PMID {reference.pmid} <Icon name="ArrowUpRight" size={9} />
                    </a>
                  )}
                  {reference.doi && (
                    <a href={'https://doi.org/' + reference.doi} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[8px] text-[#7B7B7B] hover:text-white">
                      DOI {reference.doi}
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function SpecialistDoseBar({ item }) {
    const max = Math.max(24, Number(item.mrv) + 4, Number(item.target) + 2, Number(item.current) + 1);
    function pct(value) {
      return clamp((Number(value) / max) * 100, 1, 99);
    }
    return (
      <div>
        <div className="relative h-2 rounded-full bg-[#1B1B1B]">
          <div className="absolute inset-y-0 left-0 rounded-full bg-[#2D2D2D]" style={{ width: pct(item.mrv) + '%' }} />
          <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: pct(item.current) + '%' }} />
          <div className="absolute -bottom-1 -top-1 w-px bg-white/45" style={{ left: pct(item.mev) + '%' }} />
          <div className="absolute -bottom-1 -top-1 w-px bg-white" style={{ left: pct(item.target) + '%' }} />
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[8px] tabular text-[#5F5F5F]">
          <span>{formatSeries(item.current)} actuales</span>
          <span className="text-white">objetivo {formatSeries(item.target)}</span>
          <span>MRV {item.mrv}</span>
        </div>
      </div>
    );
  }

  function SpecialistPanel({ db, updateDb, toast, externalReady, openSettings }) {
    const [activeReportId, setActiveReportId] = useState(null);
    const [externalLoading, setExternalLoading] = useState(false);
    const [copied, setCopied] = useState(false);
    const reports = db.specialistReports || [];
    const freshReport = useMemo(function () {
      return AI.buildPriorityReport(db);
    }, [db.workouts, db.measurements, db.profile, db.customExercises]);
    const savedReport = activeReportId ? reports.find(function (item) { return item.id === activeReportId; }) : null;
    const report = savedReport || freshReport;
    const isSaved = Boolean(savedReport);
    const priorityCount = report.priorities.length;
    const reduceCount = report.reduce.length;

    function persistReport(nextReport) {
      updateDb(function (prev) {
        const existing = (prev.specialistReports || []).some(function (item) { return item.id === nextReport.id; });
        const nextReports = existing
          ? (prev.specialistReports || []).map(function (item) { return item.id === nextReport.id ? nextReport : item; })
          : [nextReport].concat(prev.specialistReports || []);
        return Object.assign({}, prev, { specialistReports: nextReports.slice(0, 12) });
      });
      setActiveReportId(nextReport.id);
    }

    function saveCurrent() {
      if (isSaved) {
        toast('Este informe ya está guardado.', { icon: 'Check' });
        return;
      }
      persistReport(report);
      toast('Informe guardado en el historial local.', { detail: 'Podrás volver a consultarlo o exportarlo cuando quieras.', icon: 'Save' });
    }

    function regenerate() {
      const next = AI.buildPriorityReport(db);
      persistReport(next);
      toast('Auditoría recalculada y guardada.', { detail: 'Se usaron tus series efectivas y medidas más recientes.', icon: 'RefreshCw' });
    }

    async function requestExternal() {
      if (!externalReady) {
        openSettings();
        return;
      }
      setExternalLoading(true);
      try {
        const result = await AI.askExternalSpecialist(report, db, db.settings);
        const updated = Object.assign({}, report, {
          externalNarrative: {
            text: result.text,
            model: result.model,
            createdAt: Date.now()
          }
        });
        persistReport(updated);
        toast('Lectura externa añadida al informe.', { detail: 'La auditoría local sigue siendo la fuente de prioridades.', icon: 'Sparkles' });
      } catch (error) {
        toast('El motor externo no respondió.', { kind: 'error', detail: String(error.message || error).slice(0, 220) });
      } finally {
        setExternalLoading(false);
      }
    }

    async function copyReport() {
      try {
        await copyToClipboard(AI.reportToText(report));
        setCopied(true);
        setTimeout(function () { setCopied(false); }, 1800);
      } catch (error) {
        toast('No se pudo copiar el informe.', { kind: 'error' });
      }
    }

    function exportReport() {
      downloadText(AI.reportToText(report), 'mytrack-informe-' + D.toISODate(new Date()) + '.txt');
      toast('Informe exportado como texto.', { icon: 'Download' });
    }

    function deleteReport(item) {
      const confirmed = window.confirm('¿Eliminar el informe del ' + formatDateMedium(item.createdAt) + '? Esta acción no se puede deshacer.');
      if (!confirmed) return;
      updateDb(function (prev) {
        return Object.assign({}, prev, {
          specialistReports: (prev.specialistReports || []).filter(function (entry) { return entry.id !== item.id; })
        });
      });
      if (activeReportId === item.id) setActiveReportId(null);
      toast('Informe eliminado.');
    }

    const metrics = [
      { label: 'Series efectivas', value: report.keyMetrics.effectiveSets, suffix: '/ 7d' },
      { label: 'Proyectadas', value: report.projectedEffectiveSets, suffix: 'tras sumar' },
      { label: 'Prioridades', value: priorityCount, suffix: 'grupos' },
      { label: 'Sobre MRV', value: reduceCount, suffix: reduceCount ? 'reducir' : 'ninguno' }
    ];

    return (
      <div className="space-y-4">
        <section className="overflow-hidden rounded-[26px] border border-white/15 bg-[#0C0C0C] card-sheen">
          <div className="flex flex-col gap-4 border-b border-line p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-black"><Icon name="Brain" size={17} /></span>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">IA #1 · Hipertrofia y priorización</p>
                  <h2 className="font-display text-[20px] font-semibold leading-tight tracking-[-.03em] text-white">Auditoría y priorización muscular</h2>
                </div>
              </div>
              <p className="mt-3 max-w-2xl text-[10px] leading-relaxed text-[#8C8C8C]">{report.dataQuality} {report.period} · {report.profileName} · {report.ageBand} · objetivo {report.goal.toLowerCase()}.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="solid" icon="WifiOff">motor local</Badge>
              <Badge tone="dim" icon={isSaved ? 'Save' : 'Pencil'}>{isSaved ? 'guardado' : 'sin guardar'}</Badge>
              <Button size="sm" variant="secondary" icon="RefreshCw" onClick={regenerate}>Reauditar</Button>
              <Button size="sm" icon="Save" onClick={saveCurrent} disabled={isSaved}>Guardar</Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4 sm:p-5">
            {metrics.map(function (metric) {
              return (
                <div key={metric.label} className="rounded-xl border border-line bg-black/40 p-3">
                  <p className="text-[8px] uppercase tracking-[.13em] text-[#666]">{metric.label}</p>
                  <p className="mt-1 font-display text-[24px] font-semibold leading-none tracking-[-.05em] tabular">{metric.value}</p>
                  <p className="mt-1 text-[8px] uppercase tracking-[.08em] text-[#5F5F5F]">{metric.suffix}</p>
                </div>
              );
            })}
          </div>

          <div className="border-t border-line bg-black/30 px-4 py-4 sm:px-5">
            <p className="text-[10px] leading-relaxed text-[#B8B8B8]">{report.summary}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" icon="Download" onClick={exportReport}>Exportar .txt</Button>
              <Button size="sm" variant="secondary" icon={copied ? 'Check' : 'Copy'} onClick={copyReport}>{copied ? 'Copiado' : 'Copiar informe'}</Button>
              <Button
                size="sm"
                variant="secondary"
                icon={externalLoading ? 'Loader2' : 'Cpu'}
                onClick={requestExternal}
                disabled={externalLoading}
              >
                {externalLoading ? 'Generando…' : externalReady ? 'Lectura externa IA' : 'Configurar IA externa'}
              </Button>
            </div>
          </div>
        </section>

        <Card>
          <SectionHeading
            eyebrow="Prioridad del bloque"
            title="Añade series aquí"
            description="Los grupos se ordenan por déficit respecto a su MEV y por el valor visual de espalda y hombros. La dosis añadida es una propuesta conservadora."
            action={<Badge tone={priorityCount ? 'solid' : 'dim'}>{priorityCount ? priorityCount + ' ' + plural(priorityCount, 'grupo') : 'sin déficit'}</Badge>}
          />
          {priorityCount ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {report.priorities.map(function (item, index) {
                return (
                  <div key={item.id} className="rounded-2xl border border-white/15 bg-[#101010] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-[10px] font-bold tabular text-black">{String(index + 1).padStart(2, '0')}</span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-[15px] font-semibold tracking-[-.02em] text-white">{item.label}</p>
                          <p className="mt-0.5 text-[8px] uppercase tracking-[.08em] text-[#666]">{item.status}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-white bg-white px-2 py-1 text-[10px] font-bold tabular text-black">+{item.addSets} sets</span>
                    </div>
                    <div className="mt-4">
                      <SpecialistDoseBar item={item} />
                    </div>
                    <p className="mt-3 text-[10px] leading-relaxed text-[#9A9A9A]">{item.reason}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Badge tone="dim">actual {formatSeries(item.current)}</Badge>
                      <Badge tone="dim">MEV {item.mev}</Badge>
                      <Badge tone="dim">MAV {item.mav.join('–')}</Badge>
                      <Badge tone="dim">MRV {item.mrv}</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-line p-5 text-center">
              <Icon name="Check" size={17} className="mx-auto text-[#8A8A8A]" />
              <p className="mt-2 text-[11px] font-medium text-white">No hay un déficit claro que justifique añadir series.</p>
              <p className="mx-auto mt-1 max-w-md text-[10px] leading-relaxed text-[#6F6F6F]">Mantén la dosis, progresa en carga o repeticiones y revisa el mapa después de tu próximo bloque. Añadir volumen por inercia no es una estrategia.</p>
            </div>
          )}
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <SectionHeading
              eyebrow="Mantener"
              title="No tocar la dosis"
              description="Suficiente estímulo o grupos fuera de la prioridad principal."
              action={<Badge tone="dim">{report.maintain.length}</Badge>}
            />
            <div className="space-y-1.5">
              {report.maintain.map(function (item) {
                return (
                  <div key={item.id} className="rounded-lg border border-line/70 bg-[#0B0B0B] px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] font-medium text-[#CFCFCF]">{item.label}</span>
                      <span className="shrink-0 text-[9px] tabular text-[#777]">{formatSeries(item.current)} <span className="text-[#4F4F4F]">/ MEV {item.mev}</span></span>
                    </div>
                    <p className="mt-1 text-[9px] leading-relaxed text-[#666]">{item.instruction}</p>
                  </div>
                );
              })}
              {!report.maintain.length && <p className="rounded-lg border border-dashed border-line p-3 text-[10px] text-[#666]">Todos los grupos están en prioridad o por encima del MRV.</p>}
            </div>
          </Card>

          <Card>
            <SectionHeading
              eyebrow="Reducir"
              title="Fatiga fuera de rango"
              description="Solo si superas el MRV estimado. La calidad manda sobre la cantidad."
              action={<Badge tone={reduceCount ? 'solid' : 'dim'} icon={reduceCount ? 'TriangleAlert' : 'Check'}>{reduceCount || 'ninguno'}</Badge>}
            />
            {reduceCount ? (
              <div className="space-y-2">
                {report.reduce.map(function (item) {
                  return (
                    <div key={item.id} className="rounded-xl border border-white/25 bg-[#111] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-white">{item.label}</span>
                        <span className="text-[10px] font-medium tabular text-white">{formatSeries(item.current)} <span className="text-[8px] text-[#888]">/ MRV {item.mrv}</span></span>
                      </div>
                      <p className="mt-1.5 text-[9px] leading-relaxed text-[#8C8C8C]">{item.instruction}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-line p-4">
                <p className="flex items-center gap-1.5 text-[10px] font-medium text-white"><Icon name="Check" size={12} /> Ningún grupo supera su MRV estimado.</p>
                <p className="mt-1.5 text-[9px] leading-relaxed text-[#6F6F6F]">No recortes volumen por recortar. Si el rendimiento cae, el sueño se rompe o aparece dolor, reduce la dosis aunque el mapa no lo indique.</p>
              </div>
            )}
          </Card>
        </div>

        <Card>
          <SectionHeading
            eyebrow="Cruce con medidas"
            title="Volumen no es recomposición"
            description="La cintura y los perímetros contextualizan el estímulo, pero no miden grasa visceral directamente."
            action={<Badge tone="dim" icon="Ruler">composición</Badge>}
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              { label: 'Cintura', value: report.keyMetrics.waist == null ? '—' : formatNumber(report.keyMetrics.waist, 1), unit: 'cm' },
              { label: 'ICA', value: formatRatio(report.keyMetrics.waistToHeight, 3), unit: 'cintura/altura' },
              { label: 'Cintura-cadera', value: formatRatio(report.keyMetrics.waistToHip, 3), unit: 'ratio' },
              { label: 'Cintura-pecho', value: formatRatio(report.keyMetrics.waistChestRatio, 3), unit: 'ratio' },
              { label: 'Grasa', value: report.keyMetrics.bodyFat == null ? '—' : formatNumber(report.keyMetrics.bodyFat, 1), unit: '%' }
            ].map(function (metric) {
              return (
                <div key={metric.label} className="rounded-xl border border-line bg-[#0F0F0F] p-3">
                  <p className="text-[8px] uppercase tracking-[.08em] text-[#666]">{metric.label}</p>
                  <p className="mt-1 font-display text-[19px] font-semibold tracking-[-.04em] tabular">{metric.value}</p>
                  <p className="mt-0.5 text-[8px] text-[#555]">{metric.unit}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 rounded-xl border border-line bg-[#0A0A0A] p-3 text-[10px] leading-relaxed text-[#9A9A9A]">{report.crossAnalysis}</p>
        </Card>

        <Card>
          <SectionHeading eyebrow="Ejecución" title="Mesociclo de 4 semanas" description="Una progresión conservadora. Si la recuperación falla, mantén o descarga antes de sumar más series." />
          <div className="grid gap-2 sm:grid-cols-2">
            {report.mesocycle.map(function (week) {
              return (
                <div key={week.week} className="rounded-xl border border-line bg-[#0E0E0E] p-3.5">
                  <div className="flex items-center gap-2">
                    <span className={['grid h-7 w-7 place-items-center rounded-lg text-[10px] font-bold tabular', week.week === 4 ? 'bg-white text-black' : 'border border-line bg-[#151515] text-[#A3A3A3]'].join(' ')}>{week.week}</span>
                    <p className="text-[10px] font-semibold text-white">{week.title}</p>
                  </div>
                  <p className="mt-2 text-[9px] leading-relaxed text-[#7A7A7A]">{week.instruction}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#111] p-3.5">
            <div>
              <p className="text-[9px] uppercase tracking-[.1em] text-[#777]">Proteína objetivo</p>
              <p className="mt-1 font-display text-lg font-semibold tabular">{report.keyMetrics.proteinTarget} g <span className="text-[8px] font-normal text-[#777]">/ día</span></p>
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-[.1em] text-[#777]">Calorías</p>
              <p className="mt-1 font-display text-lg font-semibold tabular">{formatNumber(report.keyMetrics.calories)} kcal</p>
            </div>
            <div className="max-w-sm text-right">
              <p className="text-[9px] leading-relaxed text-[#666]">La proteína y la energía sostienen el bloque. Sin adherencia, el mejor plan de volumen no se ejecuta.</p>
            </div>
          </div>
        </Card>

        {report.externalNarrative && (
          <Card>
            <SectionHeading
              eyebrow="Ampliación opcional"
              title="Lectura del motor externo"
              description={'Modelo ' + (report.externalNarrative.model || 'externo') + '. Texto generado por la API; las prioridades y referencias verificadas son las del motor local.'}
              action={<Badge tone="dim" icon="Cpu">API</Badge>}
            />
            <div className="rounded-xl border border-line bg-[#0B0B0B] p-3.5">
              <MarkdownText text={report.externalNarrative.text} />
            </div>
          </Card>
        )}

        <Card>
          <SectionHeading eyebrow="Trazabilidad" title="Evidencia y límites" description="El especialista cita la literatura que sostiene el manejo de volumen y el tamizaje por cintura." />
          <ReferenceList references={report.references} />
          <p className="mt-3 rounded-xl border border-line bg-[#0A0A0A] p-3 text-[9px] leading-relaxed text-[#666]">{report.disclaimer}</p>
        </Card>

        <Card>
          <SectionHeading
            eyebrow="Historial local"
            title="Informes guardados"
            description="Se guardan en este navegador. Exporta un backup si quieres conservarlos al cambiar de dispositivo."
            action={<Badge tone="dim">{reports.length} / 12</Badge>}
          />
          <button
            type="button"
            onClick={function () { setActiveReportId(null); }}
            className={['mb-2 flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left transition', activeReportId === null ? 'border-white/35 bg-[#141414]' : 'border-line bg-[#0B0B0B] hover:border-white/20'].join(' ')}
          >
            <span>
              <span className="block text-[10px] font-semibold text-white">Auditoría actual</span>
              <span className="mt-0.5 block text-[9px] text-[#666]">Calculada con los datos de este momento · {formatSeries(report.keyMetrics.effectiveSets)} series efectivas</span>
            </span>
            <span className={['h-4 w-4 rounded-full border', activeReportId === null ? 'border-white bg-white' : 'border-[#444]'].join(' ')} />
          </button>
          <div className="space-y-1.5">
            {reports.map(function (item) {
              const active = activeReportId === item.id;
              return (
                <div key={item.id} className={['flex items-center gap-2 rounded-xl border px-3 py-2.5 transition', active ? 'border-white/35 bg-[#141414]' : 'border-line bg-[#0B0B0B]'].join(' ')}>
                  <button type="button" onClick={function () { setActiveReportId(item.id); }} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[10px] font-medium text-[#D4D4D4]">{formatDateMedium(item.createdAt)} · {formatTime(item.createdAt)}</span>
                    <span className="mt-0.5 block truncate text-[9px] text-[#666]">{item.priorities.length} prioridades · {item.reduce.length} sobre MRV · {formatSeries(item.keyMetrics.effectiveSets)} series</span>
                  </button>
                  <IconButton icon="Trash2" label="Eliminar informe" onClick={function () { deleteReport(item); }} />
                </div>
              );
            })}
            {!reports.length && <p className="rounded-lg border border-dashed border-line p-3 text-[10px] leading-relaxed text-[#666]">Aún no has guardado informes. Usa “Guardar” o “Reauditar” para fijar una foto de tus próximas cuatro semanas.</p>}
          </div>
        </Card>
      </div>
    );
  }

  function SpecialistSidePanel({ context, externalReady, openSettings }) {
    return (
      <div className="space-y-4">
        <Card>
          <SectionHeading eyebrow="Contexto del motor" title="Lo que audita de ti" />
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Perfil</span>
              <span className="text-right text-[10px] font-medium text-white">{context.profile.name || 'Atleta'} · {context.age} años</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Ventana</span>
              <span className="text-[10px] font-medium text-white">7 días · {context.weeklySummary.sessionCount} {plural(context.weeklySummary.sessionCount, 'sesión', 'sesiones')}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Series efectivas</span>
              <span className="text-[10px] font-medium tabular text-white">{formatSeries(context.weeklySummary.effectiveSets)}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Músculos bajo 10</span>
              <span className="text-[10px] font-medium tabular text-white">{context.lowMuscles.length} / {D.MUSCLE_GROUPS.length}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Medidas</span>
              <span className="text-[10px] font-medium text-white">{context.recomposition.available ? 'comparables' : 'insuficientes'}</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-[10px] text-[#777]">Proteína</span>
              <span className="text-right text-[10px] font-medium tabular text-white">{context.nutrientTargets.protein} g</span>
            </div>
          </div>
          <p className="mt-3 text-[9px] leading-relaxed text-[#5F5F5F]">El informe se recalcula con tus sesiones y medidas locales. No se envía nada a internet salvo que pidas la lectura externa.</p>
        </Card>

        <Card>
          <SectionHeading eyebrow="Método" title="Cómo decide" />
          <div className="space-y-2.5">
            {[
              'Cada serie efectiva suma 1.0 al músculo principal y 0.5 a cada secundario único.',
              'Prioriza déficits frente al MEV y da un pequeño extra a dorsales y deltoides por su valor visual, sin prometer grasa localizada.',
              'Mantiene los grupos que ya cubren su estímulo y reduce los que superan el MRV.',
              'Cruza el volumen con cintura, ICA y perímetros, pero no interpreta el mapa como diagnóstico.'
            ].map(function (text) {
              return <p key={text} className="flex items-start gap-2 text-[10px] leading-relaxed text-[#A3A3A3]"><Icon name="Check" size={11} className="mt-0.5 shrink-0 text-white" />{text}</p>;
            })}
          </div>
          <Divider className="my-3" />
          <p className="text-[9px] leading-relaxed text-[#666]">MEV, MAV y MRV son herramientas de manejo de volumen, no constantes fisiológicas universales. La respuesta individual manda.</p>
        </Card>

        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#6F6F6F]">Motor externo</p>
              <p className="mt-1 text-[12px] font-semibold text-white">{externalReady ? 'Configurado' : 'Opcional'}</p>
            </div>
            <Badge tone={externalReady ? 'solid' : 'dim'} icon={externalReady ? 'Wifi' : 'WifiOff'}>{externalReady ? 'API activa' : 'offline'}</Badge>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-[#777]">{externalReady ? 'La “Lectura externa IA” envía el informe y tu contexto al endpoint configurado. Las prioridades locales nunca se reemplazan.' : 'El especialista funciona completo sin internet. La API compatible con OpenAI solo añade una segunda lectura.'}</p>
          <Button size="sm" variant="secondary" icon="KeyRound" onClick={openSettings} className="mt-3" full>{externalReady ? 'Revisar conexión' : 'Configurar API'}</Button>
        </Card>

        <div className="rounded-2xl border border-line bg-[#080808] p-4">
          <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#777]"><Icon name="ShieldCheck" size={11} /> Regla de citas</p>
          <p className="mt-1.5 text-[9px] leading-relaxed text-[#666]">Las referencias incluyen autores, año, revista o consenso, DOI y PMID cuando existe. MyTrack no inventa citas ni sustituye a un profesional de salud.</p>
        </div>
      </div>
    );
  }

  function NutritionPlanPanel({ db, plan, onUpdatePlan, onRegenerate, toast, navigate, openProfile, compact }) {
    const completed = plan.meals.filter(function (meal) { return meal.completed; }).length;
    const kcalPct = clamp((plan.totals.kcal / Math.max(1, plan.targets.calories)) * 100, 0, 140);
    const proteinPct = clamp((plan.totals.protein / Math.max(1, plan.targets.protein)) * 100, 0, 140);
    const macros = [
      { label: 'Calorías', value: plan.totals.kcal, target: plan.targets.calories, unit: 'kcal', pct: kcalPct, color: '#38BDF8' },
      { label: 'Proteína', value: plan.totals.protein, target: plan.targets.protein, unit: 'g', pct: proteinPct, color: '#22C55E' },
      { label: 'Carbos', value: plan.totals.carbs, target: plan.targets.carbs, unit: 'g', pct: clamp((plan.totals.carbs / Math.max(1, plan.targets.carbs)) * 100, 0, 140), color: '#F4C95D' },
      { label: 'Grasa', value: plan.totals.fat, target: plan.targets.fat, unit: 'g', pct: clamp((plan.totals.fat / Math.max(1, plan.targets.fat)) * 100, 0, 140), color: '#C4B5FD' }
    ];

    function patchMeal(mealId, updater) {
      const nextMeals = plan.meals.map(function (meal) {
        return meal.id === mealId ? updater(meal) : meal;
      });
      const nextPlan = AI.recalculateNutritionPlan(Object.assign({}, plan, {
        meals: nextMeals,
        updatedAt: new Date().toISOString()
      }));
      onUpdatePlan(nextPlan);
    }

    function adjustGram(meal, component, delta) {
      const grams = clamp((Number(component.grams) || 0) + delta, 5, 800);
      patchMeal(meal.id, function (current) {
        return Object.assign({}, current, {
          components: current.components.map(function (item) {
            return item.foodId === component.foodId ? Object.assign({}, item, { grams: grams }) : item;
          })
        });
      });
    }

    function setGram(meal, component, value) {
      const grams = clamp(Number(value) || 0, 0, 800);
      patchMeal(meal.id, function (current) {
        return Object.assign({}, current, {
          components: current.components.map(function (item) {
            return item.foodId === component.foodId ? Object.assign({}, item, { grams: grams }) : item;
          })
        });
      });
    }

    function toggleCompleted(meal) {
      patchMeal(meal.id, function (current) {
        return Object.assign({}, current, { completed: !current.completed });
      });
    }

    function nextAlternative(meal) {
      const nextPlan = AI.cycleNutritionMeal(plan, meal.id);
      onUpdatePlan(nextPlan);
      toast('Alternativa cambiada.', { detail: meal.title + ' tiene una nueva combinación de alimentos locales.', icon: 'RefreshCw' });
    }

    function exportPlan() {
      downloadText(AI.nutritionPlanToText(plan), 'mytrack-plan-nutricional-' + D.toISODate(new Date()) + '.txt');
      toast('Plan exportado como texto.', { icon: 'Download' });
    }

    return (
      <div className="space-y-4">
        <section className="overflow-hidden rounded-[24px] border border-[#22C55E]/30 bg-[#08120D]">
          <div className="flex flex-col gap-4 border-b border-white/[0.07] p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#22C55E] text-black"><Icon name="Apple" size={17} /></span>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#86EFAC]">IA #2 · Nutricionista ecuatoriana</p>
                  <h2 className="font-display text-[21px] font-semibold leading-tight tracking-[-.03em] text-white">Plan diario con alimentos locales</h2>
                </div>
              </div>
              <p className="mt-3 max-w-2xl text-[10px] leading-relaxed text-[#8FA99A]">{plan.profileName} · {plan.goal} · {plan.targets.trainingDays} días de entrenamiento · {formatNumber(plan.targets.calories)} kcal objetivo. Seis tomas: desayuno, media mañana, almuerzo, pre-entreno, post-entreno y snack.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="solid" icon="WifiOff">motor local</Badge>
              <Badge tone="dim" icon="Check">{completed}/6 completadas</Badge>
              <Button size="sm" variant="secondary" icon="RefreshCw" onClick={onRegenerate}>Regenerar</Button>
              <Button size="sm" variant="secondary" icon="Download" onClick={exportPlan}>Exportar</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4 sm:p-5">
            {macros.map(function (macro) {
              return (
                <div key={macro.label} className="rounded-xl border border-white/10 bg-black/25 p-3">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[8px] uppercase tracking-[.1em] text-[#7A8C81]">{macro.label}</p>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: macro.color }} />
                  </div>
                  <p className="mt-1 font-display text-[21px] font-semibold leading-none tracking-[-.04em] tabular text-white">{formatNumber(macro.value)}<span className="ml-1 text-[8px] font-normal text-[#6F7A73]">{macro.unit}</span></p>
                  <p className="mt-1 text-[8px] tabular text-[#6F7A73]">meta {formatNumber(macro.target)} · {Math.round(macro.pct)}%</p>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] px-4 py-3 text-[9px] text-[#7A8C81] sm:px-5">
            <span className="flex items-center gap-1.5"><Icon name="Droplets" size={11} /> Agua orientativa: <span className="text-white">{formatNumber(plan.metrics.waterMl)} ml</span></span>
            <span>Fibra {plan.totals.fiber} g · IMC {plan.metrics.bmi} · cintura {plan.metrics.waist == null ? 'sin dato' : plan.metrics.waist + ' cm'}</span>
            <button type="button" onClick={onRegenerate} className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[.1em] text-[#86EFAC] hover:text-white">Nueva combinación <Icon name="RefreshCw" size={10} /></button>
          </div>
        </section>

        <div className={['grid gap-3', compact ? 'sm:grid-cols-2' : 'lg:grid-cols-2'].join(' ')}>
          {plan.meals.map(function (meal) {
            const done = meal.completed;
            return (
              <article key={meal.id} className={['rounded-2xl border p-3.5 transition', done ? 'border-[#22C55E]/50 bg-[#0B1710]' : 'border-line bg-[#0D0F0D]'].join(' ')}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={['grid h-8 w-8 shrink-0 place-items-center rounded-lg border', done ? 'border-[#22C55E] bg-[#22C55E] text-black' : 'border-line bg-[#151515] text-[#A3A3A3]'].join(' ')}><Icon name={meal.icon} size={14} /></span>
                    <div className="min-w-0">
                      <p className="text-[8px] font-semibold uppercase tracking-[.12em] text-[#7A8C81]">{meal.title} · {meal.time}</p>
                      <p className="mt-0.5 truncate text-[11px] font-semibold text-white">{meal.name}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={function () { toggleCompleted(meal); }}
                    aria-pressed={done}
                    className={['shrink-0 rounded-full border px-2 py-1 text-[8px] font-semibold uppercase tracking-[.06em] transition', done ? 'border-[#22C55E] bg-[#22C55E] text-black' : 'border-line bg-[#111] text-[#777] hover:border-[#22C55E]/60 hover:text-white'].join(' ')}
                  >
                    {done ? 'Completa' : 'Marcar'}
                  </button>
                </div>
                <div className="mt-2.5 space-y-1">
                  {meal.components.map(function (component) {
                    return (
                      <div key={component.foodId} className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-black/20 px-2 py-1.5">
                        <span className="min-w-0 flex-1 truncate text-[9px] text-[#B8B8B8]">{component.name}</span>
                        <button type="button" onClick={function () { adjustGram(meal, component, -5); }} className="grid h-5 w-5 shrink-0 place-items-center rounded border border-line text-[#8A8A8A] hover:border-white/40 hover:text-white" aria-label={'Quitar 5 g de ' + component.name}>−</button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          max="800"
                          step="5"
                          value={component.grams}
                          onChange={function (event) { setGram(meal, component, event.target.value); }}
                          className="w-11 rounded border border-line bg-[#101010] px-1 py-0.5 text-center text-[9px] tabular text-white focus:border-[#22C55E] focus:outline-none"
                          aria-label={'Gramos de ' + component.name}
                        />
                        <span className="text-[8px] text-[#6F7A73]">g</span>
                        <button type="button" onClick={function () { adjustGram(meal, component, 5); }} className="grid h-5 w-5 shrink-0 place-items-center rounded border border-line text-[#8A8A8A] hover:border-white/40 hover:text-white" aria-label={'Añadir 5 g de ' + component.name}>+</button>
                        <span className="w-16 shrink-0 text-right text-[8px] tabular text-[#6F7A73]">{component.kcal} kcal · {component.protein} g P</span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-[8px] leading-relaxed text-[#65756A]">{meal.note}</p>
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
                  <span className="text-[9px] tabular text-[#9AA89D]">{meal.totals.kcal} kcal · {meal.totals.protein} g P · {meal.totals.carbs} g C · {meal.totals.fat} g G</span>
                  <button type="button" onClick={function () { nextAlternative(meal); }} className="inline-flex shrink-0 items-center gap-1 text-[8px] font-semibold uppercase tracking-[.08em] text-[#86EFAC] hover:text-white">
                    Alternativa <span className="tabular text-[#5F7A66]">{(meal.optionIndex || 0) + 1}/{meal.optionCount}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-[#0A0A0A] p-3.5">
            <p className="text-[9px] font-semibold uppercase tracking-[.12em] text-[#7A8C81]">Cómo ejecutarlo</p>
            <div className="mt-2 space-y-1.5">
              {plan.notes.map(function (note) {
                return <p key={note} className="flex items-start gap-1.5 text-[9px] leading-relaxed text-[#8FA99A]"><Icon name="Check" size={10} className="mt-0.5 shrink-0 text-[#22C55E]" />{note}</p>;
              })}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-[#0A0A0A] p-3.5">
            <p className="text-[9px] font-semibold uppercase tracking-[.12em] text-[#7A8C81]">Contexto y límites</p>
            <p className="mt-2 text-[9px] leading-relaxed text-[#8FA99A]">{plan.disclaimer}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="dim">Mifflin-St Jeor</Badge>
              <Badge tone="dim">alimentos EC</Badge>
              <Badge tone="dim">offline</Badge>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" icon="UserRound" onClick={openProfile}>Ajustar perfil</Button>
              {navigate && <Button size="sm" variant="secondary" icon="Apple" onClick={function () { navigate('nutricion'); }}>Abrir Nutrición EC</Button>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function NutritionCoachSidePanel({ context, plan, openSettings, navigate }) {
    const targets = plan.targets;
    return (
      <div className="space-y-4">
        <Card>
          <SectionHeading eyebrow="Contexto de la IA #2" title="Lo que calcula de ti" />
          <div className="space-y-2.5">
            {[
              { label: 'Edad', value: targets.age + ' años' },
              { label: 'Sexo', value: context.profile.sex === 'female' ? 'Femenino' : 'Masculino' },
              { label: 'Peso / estatura', value: targets.weight + ' kg · ' + targets.height + ' cm' },
              { label: 'Actividad', value: targets.activity.label },
              { label: 'Entrenamiento', value: targets.trainingDays + ' días / semana' },
              { label: 'Objetivo', value: plan.goal },
              { label: 'Cintura / cadera', value: (plan.metrics.waist == null ? '—' : plan.metrics.waist + ' cm') + ' / ' + (plan.metrics.hip == null ? '—' : plan.metrics.hip + ' cm') },
              { label: 'Agua orientativa', value: formatNumber(targets.waterMl) + ' ml' }
            ].map(function (row) {
              return (
                <div key={row.label} className="flex items-center justify-between gap-3 border-b border-line/70 pb-2 last:border-0 last:pb-0">
                  <span className="text-[10px] text-[#777]">{row.label}</span>
                  <span className="text-right text-[10px] font-medium text-white">{row.value}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[9px] leading-relaxed text-[#5F5F5F]">El plan usa Mifflin-St Jeor, actividad y días de entrenamiento. No diagnostica deficiencias ni sustituye a un nutricionista.</p>
        </Card>
        <Card>
          <SectionHeading eyebrow="Método" title="Cómo construye el plan" />
          <div className="space-y-2.5">
            {[
              'Calcula energía con Mifflin-St Jeor + actividad + ajuste por días de entrenamiento.',
              'Distribuye proteína en seis tomas y escala las porciones al objetivo calórico.',
              'Usa alimentos ecuatorianos reales: avena, verde, yuca, menestra, pescado, pollo, frutas y lácteos.',
              'Permite cambiar alternativas, ajustar gramos y marcar comidas completadas.'
            ].map(function (text) {
              return <p key={text} className="flex items-start gap-2 text-[10px] leading-relaxed text-[#A3A3A3]"><Icon name="Check" size={11} className="mt-0.5 shrink-0 text-[#22C55E]" />{text}</p>;
            })}
          </div>
          <Divider className="my-3" />
          <Button size="sm" variant="secondary" icon="Apple" full onClick={function () { navigate('nutricion'); }}>Ver biblioteca y calculadora</Button>
        </Card>
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#6F6F6F]">Motor externo</p>
              <p className="mt-1 text-[12px] font-semibold text-white">Opcional</p>
            </div>
            <Badge tone="dim" icon="WifiOff">offline</Badge>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-[#777]">La IA #2 funciona completa sin internet. La API compatible con OpenAI solo puede añadir una lectura externa si la configuras.</p>
          <Button size="sm" variant="secondary" icon="KeyRound" onClick={openSettings} className="mt-3" full>Configurar API</Button>
        </Card>
      </div>
    );
  }

  function CoachesPage({ db, updateDb, toast, navigate, openSettings }) {
    const [mode, setMode] = useState('hipertrofia');
    const settings = db.settings || {};
    const externalReady = Boolean(settings.apiEnabled && settings.apiKey && settings.apiEndpoint && settings.apiModel);
    const context = useMemo(function () { return AI.buildUserContext(db); }, [db]);
    const lowCount = context.lowMuscles.length;
    const nutritionPlan = useMemo(function () {
      return db.nutritionPlan || AI.buildNutritionPlan(db);
    }, [db]);

    function saveNutritionPlan(nextPlan) {
      updateDb(function (prev) {
        return Object.assign({}, prev, { nutritionPlan: nextPlan, nutritionPlansUpdatedAt: Date.now() });
      });
    }

    function regenerateNutritionPlan() {
      const indexes = {};
      nutritionPlan.meals.forEach(function (meal) {
        indexes[meal.id] = ((meal.optionIndex || 0) + 1) % Math.max(1, meal.optionCount || 1);
      });
      const next = AI.buildNutritionPlan(db, { optionIndexes: indexes });
      saveNutritionPlan(next);
      toast('Nuevas alternativas generadas.', { detail: 'Se mantienen tus objetivos; cambian las combinaciones de alimentos.', icon: 'RefreshCw' });
    }

    return (
      <div className="animate-fade-in">
        <PageHeader
          tab="coaches"
          actions={<Button size="sm" variant="secondary" icon="KeyRound" onClick={openSettings}>Ajustes IA</Button>}
        />

        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/15 bg-[#151515] text-white"><Icon name="Sparkles" size={15} /></span>
            <p className="text-[10px] leading-relaxed text-[#8C8C8C]"><span className="font-semibold text-white">Exactamente dos IA especializadas.</span> La IA #1 prioriza hipertrofia con tus series efectivas; la IA #2 genera un plan nutricional ecuatoriano completo. No hay chat general.</p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <Badge tone="dim" icon="WifiOff">offline</Badge>
            <Badge tone="dim" icon="Cpu">API opcional</Badge>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Sesiones · 7d" value={context.weeklySummary.sessionCount} suffix="sesiones" icon="Dumbbell" hint="Base reciente para ambos motores." />
          <StatTile label="Series efectivas" value={formatSeries(context.weeklySummary.effectiveSets)} suffix="sets" icon="Target" hint="Dosis registrada con RIR ≤ 3 o RPE ≥ 7." emphasis />
          <StatTile label="Músculos bajo 10" value={lowCount} suffix={'/ ' + D.MUSCLE_GROUPS.length} icon="CircleMinus" hint="Candidatos que la IA #1 puede priorizar." />
          <StatTile label="Plan del día" value={formatNumber(nutritionPlan.targets.calories)} suffix="kcal" icon="Apple" hint={'IA #2 · ' + nutritionPlan.targets.protein + ' g de proteína y 6 tomas.'} />
        </div>

        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={function () { setMode('hipertrofia'); }}
            className={['group flex items-start gap-3 rounded-2xl border p-4 text-left transition focus-ring', mode === 'hipertrofia' ? 'border-white bg-white text-black' : 'border-line bg-[#0B0B0B] text-white hover:border-white/25'].join(' ')}
          >
            <span className={['grid h-10 w-10 shrink-0 place-items-center rounded-xl', mode === 'hipertrofia' ? 'bg-black text-white' : 'border border-line bg-[#151515] text-[#A3A3A3]'].join(' ')}><Icon name="Brain" size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-semibold uppercase tracking-[.14em] opacity-60">IA #1</span>
                <span className={['rounded-full border px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[.06em]', mode === 'hipertrofia' ? 'border-black/15 text-black/60' : 'border-line text-[#777]'].join(' ')}>hipertrofia</span>
              </span>
              <span className="mt-1 block font-display text-[17px] font-semibold tracking-[-.025em]">Especialista en priorización</span>
              <span className={['mt-1 block text-[9px] leading-relaxed', mode === 'hipertrofia' ? 'text-black/60' : 'text-[#6F6F6F]'].join(' ')}>{lowCount} músculos bajo 10 series. Añade, mantiene o reduce con MEV/MAV/MRV.</span>
            </span>
            <Icon name={mode === 'hipertrofia' ? 'Check' : 'ArrowRight'} size={15} className={mode === 'hipertrofia' ? 'text-black' : 'text-[#555]'} />
          </button>
          <button
            type="button"
            onClick={function () { setMode('nutricion'); }}
            className={['group flex items-start gap-3 rounded-2xl border p-4 text-left transition focus-ring', mode === 'nutricion' ? 'border-[#22C55E] bg-[#22C55E] text-black' : 'border-line bg-[#0B0B0B] text-white hover:border-[#22C55E]/40'].join(' ')}
          >
            <span className={['grid h-10 w-10 shrink-0 place-items-center rounded-xl', mode === 'nutricion' ? 'bg-black text-[#22C55E]' : 'border border-line bg-[#151515] text-[#A3A3A3]'].join(' ')}><Icon name="Apple" size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-semibold uppercase tracking-[.14em] opacity-60">IA #2</span>
                <span className={['rounded-full border px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[.06em]', mode === 'nutricion' ? 'border-black/15 text-black/60' : 'border-line text-[#777]'].join(' ')}>nutrición EC</span>
              </span>
              <span className="mt-1 block font-display text-[17px] font-semibold tracking-[-.025em]">Nutricionista ecuatoriana</span>
              <span className={['mt-1 block text-[9px] leading-relaxed', mode === 'nutricion' ? 'text-black/60' : 'text-[#6F6F6F]'].join(' ')}>{formatNumber(nutritionPlan.targets.calories)} kcal · 6 tomas · alternativas, gramos y comidas completas.</span>
            </span>
            <Icon name={mode === 'nutricion' ? 'Check' : 'ArrowRight'} size={15} className={mode === 'nutricion' ? 'text-black' : 'text-[#555]'} />
          </button>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {mode === 'hipertrofia' ? (
              <SpecialistPanel
                db={db}
                updateDb={updateDb}
                toast={toast}
                externalReady={externalReady}
                openSettings={openSettings}
              />
            ) : (
              <NutritionPlanPanel
                db={db}
                plan={nutritionPlan}
                onUpdatePlan={saveNutritionPlan}
                onRegenerate={regenerateNutritionPlan}
                toast={toast}
                navigate={navigate}
                openProfile={function () { navigate('progreso'); }}
              />
            )}
          </div>
          <div className="min-w-0">
            {mode === 'hipertrofia' ? (
              <SpecialistSidePanel context={context} externalReady={externalReady} openSettings={openSettings} />
            ) : (
              <NutritionCoachSidePanel context={context} plan={nutritionPlan} openSettings={openSettings} navigate={navigate} />
            )}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-[#09090B] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-[#121214] text-[#A3A3A3]"><Icon name="ShieldCheck" size={15} /></span>
              <div>
                <p className="text-[11px] font-semibold text-white">Dos motores, una regla: no inventar.</p>
                <p className="mt-1 max-w-3xl text-[10px] leading-relaxed text-[#777]">La IA de hipertrofia y la IA de nutrición son módulos educativos. No diagnostican lesiones ni enfermedades, no prescriben medicación y no prometen resultados. Si aparece dolor agudo, pérdida de fuerza o síntomas sistémicos, consulta a un profesional.</p>
              </div>
            </div>
            <Button size="sm" variant="secondary" icon="Settings" onClick={openSettings}>Configurar API</Button>
          </div>
        </div>
      </div>
    );
  }

  const rootElement = document.getElementById('app');
  if (!rootElement) {
    throw new Error('MyTrack necesita el contenedor #app.');
  }
  ReactDOM.createRoot(rootElement).render(
    <ErrorBoundary>
      <Root />
    </ErrorBoundary>
  );
})();
