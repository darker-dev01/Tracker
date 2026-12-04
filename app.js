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
    { id: 'coaches', label: 'Coaches IA', short: 'Coaches IA', icon: 'Sparkles' }
  ];

  const PAGE_META = {
    entrenar: { eyebrow: 'Centro de entrenamiento', title: 'Entrenar', description: 'Registra cada serie. La intención se convierte en datos.' },
    cuerpo: { eyebrow: 'Auditoría anatómica', title: 'Cuerpo & Volumen', description: 'Series efectivas por músculo, ajustadas a lo que realmente registraste.' },
    progreso: { eyebrow: 'Composición corporal', title: 'Progreso', description: 'Menos ruido visual. Más tendencia, medidas y señales de recomposición.' },
    nutricion: { eyebrow: 'Nutrición ecuatoriana', title: 'Nutrición EC', description: 'Ciencia aplicada a los platos que realmente se sientan a tu mesa.' },
    coaches: { eyebrow: 'Doble motor experto', title: 'Coaches IA', description: 'Un coach científico con dominio estricto y un auditor de volumen conectado a tus datos.' }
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
    merged.chatHistory = Array.isArray(source.chatHistory) ? source.chatHistory : [];
    merged.specialistReports = Array.isArray(source.specialistReports) ? source.specialistReports : [];
    merged.activeSession = source.activeSession && typeof source.activeSession === 'object' ? source.activeSession : null;
    return merged;
  }

  function loadDb() {
    try {
      const raw = window.localStorage.getItem(D.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (D.validateImportedState(parsed)) return normaliseDb(parsed);
      }
    } catch (error) {
      console.warn('MyTrack no pudo leer localStorage:', error);
    }
    return D.createSeedState();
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

  function makeBlankSet(overrides) {
    return Object.assign({
      id: uid('set'),
      weight: '',
      reps: '',
      rir: 2,
      rpe: 8,
      completed: false,
      isPr: false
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
    const effective = (exercise.sets || []).filter(D.isEffectiveSet);
    const volume = completed.reduce(function (total, set) { return total + (Number(set.weight) || 0) * (Number(set.reps) || 0); }, 0);
    return { completed: completed.length, effective: effective.length, volume: Math.round(volume) };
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
        volume += (Number(set.weight) || 0) * (Number(set.reps) || 0);
        if (D.isEffectiveSet(set)) effectiveSets += 1;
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

  function makeSessionFromRoutine(routine, exercises, nameOverride) {
    const resolved = [];
    (routine ? routine.exercises : []).forEach(function (item) {
      const exercise = findExercise(exercises, item.exerciseId);
      if (!exercise) return;
      const count = clamp(item.sets || 3, 1, 10);
      resolved.push(Object.assign(snapshotExercise(exercise), {
        targetReps: item.targetReps || '',
        sets: Array.from({ length: count }, function () { return makeBlankSet(); })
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
          <div className="flex min-h-screen items-center justify-center bg-black px-6 text-white">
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

  function App() {
    const [db, setDb] = useState(loadDb);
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
        window.localStorage.setItem(D.STORAGE_KEY, JSON.stringify(db));
        window.__MYTRACK_READY__ = true;
      } catch (error) {
        if (!saveErrorRef.current) {
          saveErrorRef.current = true;
          toast('No se pudo guardar en este navegador.', { kind: 'error', detail: 'Revisa el espacio de almacenamiento o el modo privado.' });
        }
      }
    }, [db, toast]);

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
        setDb(next);
        setSettingsOpen(false);
        setTab('entrenar');
        window.history.pushState(null, '', '#entrenar');
        toast('Backup importado correctamente.', { detail: 'Perfil, sesiones y medidas restaurados.' });
      } catch (error) {
        toast('No se pudo importar el backup.', { kind: 'error', detail: error.message });
      }
    }, [toast]);

    const exportBackup = useCallback(function () {
      const data = Object.assign({}, db, {
        meta: Object.assign({}, db.meta, { exportedAt: new Date().toISOString() })
      });
      downloadJson(data, 'mytrack-backup-' + D.toISODate(new Date()) + '.json');
      toast('Backup exportado.', { detail: 'Guarda el archivo en un lugar seguro.' });
    }, [db, toast]);

    function saveProfile(profile) {
      updateDb(function (prev) {
        return Object.assign({}, prev, {
          profile: Object.assign({}, prev.profile, profile),
          meta: Object.assign({}, prev.meta, { isDemo: false })
        });
      });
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

    function resetDemo() {
      const confirmed = window.confirm('¿Restaurar el perfil y los datos de ejemplo? Se reemplazarán tus datos actuales.');
      if (!confirmed) return;
      setDb(D.createSeedState());
      setSettingsOpen(false);
      setTab('entrenar');
      window.history.pushState(null, '', '#entrenar');
      setDemoDismissed(false);
      toast('Datos de ejemplo restaurados.');
    }

    const activeRestSession = rest && rest.visible && !(db.activeSession && tab === 'entrenar');

    return (
      <div className="min-h-screen bg-black text-white">
        <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-black/80 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
            <div className="flex items-center gap-6">
              <Logo onClick={function () { navigate('entrenar'); }} />
              <div className="hidden items-center gap-1 lg:flex">
                {NAV_ITEMS.map(function (item) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={function () { navigate(item.id); }}
                      className={['rounded-lg px-3 py-2 text-[10px] font-semibold uppercase tracking-[.12em] transition', tab === item.id ? 'text-white' : 'text-[#666] hover:text-[#D4D4D4]'].join(' ')}
                    >
                      {item.short}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!online && (
                <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[9px] uppercase tracking-[.12em] text-[#999] sm:inline-flex">
                  <Icon name="WifiOff" size={11} />
                  Offline
                </span>
              )}
              <button
                type="button"
                onClick={function () { setProfileOpen(true); }}
                className="flex items-center gap-2 rounded-full border border-line bg-[#101010] py-1 pl-1 pr-2.5 transition hover:border-white/25 focus-ring sm:pr-3"
                title="Editar perfil"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-[11px] font-bold text-black">{safeInitial(db.profile.name)}</span>
                <span className="hidden text-left sm:block">
                  <span className="block text-[10px] font-semibold leading-none text-white">{db.profile.name}</span>
                  <span className="mt-1 block text-[8px] uppercase tracking-[.1em] leading-none text-[#777]">{db.profile.level} · {db.profile.age} años</span>
                </span>
              </button>
              <IconButton icon="Settings" label="Ajustes" onClick={function () { setSettingsOpen(true); }} />
            </div>
          </div>
        </header>

        <main key={tab} className="mx-auto min-h-[calc(100vh-64px)] max-w-7xl px-4 pb-32 pt-5 animate-fade-in sm:px-6 sm:pt-8 lg:px-10">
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

        <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-6" aria-label="Navegación principal">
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
          online={online}
          standalone={standalone}
          installAvailable={Boolean(installPrompt)}
          onInstall={installApp}
          onSave={saveSettings}
          onExport={exportBackup}
          onImport={importBackup}
          onReset={resetDemo}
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
                const totalSets = (routine.exercises || []).reduce(function (acc, item) { return acc + (Number(item.sets) || 0); }, 0);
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
                  const totalSets = (routine.exercises || []).reduce(function (sumSets, item) { return sumSets + (Number(item.sets) || 0); }, 0);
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
                      </span>
                    );
                  })}
                  {!totals.completed && <span className="text-[10px] text-[#666]">Sin series completadas.</span>}
                </div>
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
    const [selectedExercise, setSelectedExercise] = useState(null);
    const [createOpen, setCreateOpen] = useState(false);
    const filtered = useMemo(function () {
      const q = AI.normalizeText(query);
      return allExercises.filter(function (exercise) {
        const matchesQuery = !q || AI.normalizeText(exercise.name).indexOf(q) >= 0 || AI.normalizeText(getMuscleLabel(exercise.muscle)).indexOf(q) >= 0;
        const matchesMuscle = muscleFilter === 'todos' || exercise.muscle === muscleFilter;
        const matchesType = typeFilter === 'todos' || exercise.type === typeFilter;
        return matchesQuery && matchesMuscle && matchesType;
      });
    }, [allExercises, query, muscleFilter, typeFilter]);
    return (
      <div className="animate-fade-in">
        <SectionHeading
          eyebrow="50 bases + tus variantes"
          title="Biblioteca de ejercicios"
          description="Filtra por anatomía, equipo o patrón. Cada ejercicio guarda su propio historial y referencia de rendimiento."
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
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[10px] uppercase tracking-[.12em] text-[#686868]">{filtered.length} {plural(filtered.length, 'ejercicio')} encontrados</p>
          {query && <button type="button" onClick={function () { setQuery(''); }} className="text-[9px] uppercase tracking-[.1em] text-[#777] hover:text-white">Limpiar búsqueda</button>}
        </div>
        {filtered.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(function (exercise) {
              const lastBest = getBestSetForExercise(db, exercise.id);
              return (
                <button
                  type="button"
                  key={exercise.id}
                  onClick={function () { setSelectedExercise(exercise); }}
                  className="group flex min-h-[150px] flex-col justify-between rounded-2xl border border-line bg-carbon p-4 text-left transition hover:border-white/25 hover:bg-[#111] focus-ring"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-lg border border-line bg-[#151515] px-2 py-1 text-[8px] font-semibold uppercase tracking-[.12em] text-[#A3A3A3]">{exercise.equipment}</span>
                      <div className="flex items-center gap-1">
                        {exercise.custom && <Badge tone="dim">Custom</Badge>}
                        <Badge tone={exercise.type === 'compound' ? 'solid' : 'default'}>{exercise.type === 'compound' ? 'Multi' : 'Aislamiento'}</Badge>
                      </div>
                    </div>
                    <h3 className="mt-3 font-display text-[17px] font-semibold leading-tight tracking-[-.025em] text-white">{exercise.name}</h3>
                    <p className="mt-1 text-[10px] text-[#737373]">{getMuscleLabel(exercise.muscle)}{exercise.secondary && exercise.secondary.length ? ' · ' + exercise.secondary.map(getMuscleLabel).join(', ') : ''}</p>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
                    <div>
                      <p className="text-[8px] uppercase tracking-[.12em] text-[#616161]">Mejor e1RM</p>
                      <p className="mt-0.5 text-[11px] font-medium tabular text-[#C7C7C7]">{lastBest ? formatNumber(lastBest.oneRM) + ' kg' : 'Sin registro'}</p>
                    </div>
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-line bg-[#121212] text-[#777] transition group-hover:border-white group-hover:bg-white group-hover:text-black">
                      <Icon name="ArrowUpRight" size={13} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState icon="Search" title="No hay coincidencias" description="Prueba con otro nombre, cambia el filtro muscular o crea tu propio ejercicio." action={<Button variant="secondary" onClick={function () { setQuery(''); setMuscleFilter('todos'); setTypeFilter('todos'); }}>Limpiar filtros</Button>} />
        )}
        <ExerciseDetailModal
          exercise={selectedExercise}
          open={Boolean(selectedExercise)}
          onClose={function () { setSelectedExercise(null); }}
          db={db}
          onTrain={onTrainExercise}
          onDelete={onDeleteCustom}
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
            <Button icon="Play" onClick={function () { onTrain(exercise); onClose(); }}>Entrenar este ejercicio</Button>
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
            <p className="text-[10px] leading-relaxed text-[#777]">Registra la carga externa total movida. Si usas dos mancuernas de 20 kg, introduce 40 kg. El volumen de la app es la suma de peso × repeticiones completadas.</p>
          </div>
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
    const totalSets = (routine.exercises || []).reduce(function (acc, item) { return acc + (Number(item.sets) || 0); }, 0);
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
                <span className="shrink-0 text-[9px] uppercase tracking-[.08em] text-[#686868]">{item.sets} × {item.targetReps}</span>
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
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('todos');

    useEffect(function () {
      if (!open || !routine) return;
      setName(routine.name || '');
      setFocus(routine.focus || '');
      setDescription(routine.description || '');
      setItems((routine.exercises || []).map(function (item) {
        return { exerciseId: item.exerciseId, sets: clamp(item.sets || 3, 1, 10), targetReps: item.targetReps || '8–12' };
      }));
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
    const totalSets = items.reduce(function (total, item) { return total + Number(item.sets || 0); }, 0);

    function addExercise(exercise) {
      if (selectedIds.indexOf(exercise.id) >= 0) return;
      setItems(function (prev) { return prev.concat({ exerciseId: exercise.id, sets: 3, targetReps: '8–12' }); });
    }
    function updateItem(exerciseId, key, value) {
      setItems(function (prev) { return prev.map(function (item) { return item.exerciseId === exerciseId ? Object.assign({}, item, { [key]: value }) : item; }); });
    }
    function removeItem(exerciseId) {
      setItems(function (prev) { return prev.filter(function (item) { return item.exerciseId !== exerciseId; }); });
    }
    function submit() {
      if (!name.trim() || !items.length) return;
      onSave(Object.assign({}, routine, {
        name: name.trim(),
        focus: focus.trim() || 'Rutina personalizada',
        description: description.trim(),
        exercises: items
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
                <div className="mt-2 max-h-[320px] space-y-2 overflow-y-auto pr-1">
                  {items.map(function (item, index) {
                    const exercise = findExercise(allExercises, item.exerciseId);
                    if (!exercise) return null;
                    return (
                      <div key={item.exerciseId} className="rounded-lg border border-line bg-[#111] p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 gap-2">
                            <span className="mt-0.5 text-[9px] font-semibold text-[#5F5F5F]">{String(index + 1).padStart(2, '0')}</span>
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-medium text-white">{exercise.name}</p>
                              <p className="mt-0.5 text-[8px] uppercase tracking-[.08em] text-[#5E5E5E]">{getMuscleLabel(exercise.muscle)}</p>
                            </div>
                          </div>
                          <button type="button" onClick={function () { removeItem(item.exerciseId); }} className="rounded p-1 text-[#666] hover:text-white" aria-label="Quitar ejercicio">
                            <Icon name="X" size={12} />
                          </button>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="mb-1 block text-[8px] uppercase tracking-[.1em] text-[#666]">Series</span>
                            <input
                              type="number"
                              min="1"
                              max="10"
                              value={item.sets}
                              onChange={function (event) { updateItem(item.exerciseId, 'sets', clamp(event.target.value, 1, 10)); }}
                              className="w-full rounded-md border border-line bg-[#0A0A0A] px-2 py-1.5 text-[11px] text-white outline-none focus:border-white/40"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[8px] uppercase tracking-[.1em] text-[#666]">Reps objetivo</span>
                            <input
                              value={item.targetReps}
                              onChange={function (event) { updateItem(item.exerciseId, 'targetReps', event.target.value); }}
                              className="w-full rounded-md border border-line bg-[#0A0A0A] px-2 py-1.5 text-[11px] text-white outline-none focus:border-white/40"
                              maxLength={12}
                            />
                          </label>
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
        startRest(restPreset, exercise.name + ' · descanso base');
        if (suggestRest(exercise) !== restPreset) {
          toast('Descanso de ' + restPreset + ' s iniciado.', {
            detail: 'Sugerencia para este ejercicio: ' + suggestRest(exercise) + ' s.',
            duration: 2600
          });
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
            const last = exercise.sets && exercise.sets.length ? exercise.sets[exercise.sets.length - 1] : null;
            const newSet = makeBlankSet({
              weight: last ? last.weight : '',
              reps: last ? last.reps : '',
              rir: last && last.rir != null ? last.rir : 2,
              rpe: last && last.rpe != null ? last.rpe : 8
            });
            return Object.assign({}, exercise, { sets: (exercise.sets || []).concat(newSet) });
          })
        });
      });
    }

    function removeSet(exerciseIndex, setId) {
      updateSession(function (current) {
        return Object.assign({}, current, {
          exercises: current.exercises.map(function (exercise, index) {
            if (index !== exerciseIndex) return exercise;
            if (!exercise.sets || exercise.sets.length <= 1) return exercise;
            return Object.assign({}, exercise, {
              sets: exercise.sets.filter(function (set) { return set.id !== setId; })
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
                    <span>{effortMode === 'rir' ? 'RIR' : 'RPE'}</span>
                    <span className="text-center">Hecha</span>
                    <span />
                  </div>
                  <div className="space-y-1.5">
                    {(exercise.sets || []).map(function (set, setIndex) {
                      const effortValue = effortMode === 'rir' ? (set.rir == null ? 2 : set.rir) : (set.rpe == null ? 8 : set.rpe);
                      return (
                        <div
                          key={set.id}
                          className={['grid grid-cols-[22px_1fr_1fr_1fr_38px_28px] items-center gap-1.5 rounded-xl border px-1 py-1.5 transition sm:gap-3', set.completed ? 'border-white/20 bg-white/[0.035]' : 'border-line bg-[#0D0D0D]'].join(' ')}
                        >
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
                          <div className="relative">
                            <select
                              value={effortValue}
                              onChange={function (event) { setEffort(exerciseIndex, set.id, event.target.value); }}
                              aria-label={(effortMode === 'rir' ? 'RIR' : 'RPE') + ' serie ' + (setIndex + 1)}
                              className="h-9 w-full appearance-none rounded-lg border border-line bg-[#141414] pl-2 pr-5 text-[12px] font-medium tabular text-white outline-none transition focus:border-white/50"
                            >
                              {(effortMode === 'rir' ? [0, 1, 2, 3, 4, 5] : [10, 9, 8, 7, 6, 5]).map(function (value) {
                                return <option key={value} value={value}>{value}</option>;
                              })}
                            </select>
                            <Icon name="ChevronDown" size={11} className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[#666]" />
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
                            disabled={(exercise.sets || []).length <= 1}
                            aria-label="Eliminar serie"
                            className="grid h-7 w-7 place-items-center rounded-md text-[#555] transition hover:text-white disabled:opacity-25"
                          >
                            <Icon name="X" size={12} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
                    <button type="button" onClick={function () { addSet(exerciseIndex); }} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#343434] px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[.08em] text-[#888] transition hover:border-white/30 hover:text-white">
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
              <span className="mt-0.5 block text-[9px] text-[#666]">Biblioteca de 50 bases + tus custom</span>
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

  function SettingsModal({ open, onClose, db, online, standalone, installAvailable, onInstall, onSave, onExport, onImport, onReset, toast }) {
    const [tab, setTab] = useState('general');
    const [form, setForm] = useState({});
    const [showKey, setShowKey] = useState(false);
    const fileRef = useRef(null);
    const latestMeasurement = D.getLatestMeasurement(db.measurements);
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
            { id: 'api', label: 'Coach externo', icon: 'Cpu' },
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
          </div>
        )}

        {tab === 'api' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/15 bg-[#111] p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-black"><Icon name="ShieldCheck" size={17} /></span>
                <div>
                  <p className="text-[12px] font-semibold text-white">Los motores locales siempre funcionan</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#8A8A8A]">Coach científico y Especialista tienen bases de evidencia offline. La API externa es opcional y sirve para ampliar la redacción, nunca para desbloquear la app.</p>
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
                  <p className="mt-1 text-[10px] leading-relaxed text-[#777]">Incluye perfil, entrenos, medidas, rutinas, chat e informes. Importa solo archivos creados por MyTrack.</p>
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
              <p className="mt-1 text-[10px] leading-relaxed text-[#777]">Restaurar el ejemplo reemplaza todo tu historial actual. Exporta un backup antes de continuar.</p>
              <Button size="sm" variant="danger" icon="RotateCcw" onClick={onReset} className="mt-3">Restaurar datos demo</Button>
            </div>
          </div>
        )}
      </Modal>
    );
  }

  const BODY_BASE_PATHS = {
    head: 'M73 32 C73 14 107 14 107 32 C107 48 102 56 90 56 C78 56 73 48 73 32 Z',
    neck: 'M82 50 L82 64 C82 70 98 70 98 64 L98 50 Z',
    torso: 'M64 60 C54 65 48 78 48 96 L50 138 C50 154 56 164 64 170 L75 175 L105 175 L116 170 C124 164 130 154 130 138 L132 96 C132 78 126 65 116 60 C103 56 77 56 64 60 Z',
    upperArm: 'M50 68 C42 78 39 94 37 112 L33 154 C32 164 39 169 44 160 L50 136 L56 106 L60 82 Z',
    forearm: 'M33 152 C29 174 28 198 30 218 C31 225 39 226 41 218 L46 182 L48 158 Z',
    hand: 'M30 220 C29 226 31 232 36 233 C41 233 43 228 42 222 C41 217 32 215 30 220 Z',
    pelvis: 'M62 162 C63 180 62 190 68 197 L79 201 L101 201 L112 197 C118 190 117 180 118 162 L101 172 L79 172 Z',
    thigh: 'M67 190 C60 212 57 242 58 270 C58 282 65 289 73 287 L81 284 L83 246 L86 196 Z',
    calf: 'M59 284 C56 306 58 330 61 349 C62 357 69 360 74 354 L80 323 L81 286 Z',
    foot: 'M58 354 C53 361 54 369 63 370 L79 370 L81 356 Z'
  };

  const FRONT_MUSCLES = [
    { id: 'hombroLateral', d: 'M53 74 C47 80 45 92 46 104 C46 110 50 114 54 111 L61 98 L63 83 Z' },
    { id: 'hombroAnterior', d: 'M64 68 C56 68 50 77 50 88 L52 100 C58 104 66 101 69 95 L68 78 Z' },
    { id: 'pecho', d: 'M66 87 C72 80 84 79 90 85 L90 111 C82 117 71 116 65 108 C62 100 63 93 66 87 Z' },
    { id: 'biceps', d: 'M47 112 C43 126 40 142 39 156 L46 167 C53 154 57 135 59 116 Z' },
    { id: 'core', d: 'M72 113 C78 109 86 110 90 113 L90 158 C84 163 74 162 69 156 C67 142 68 126 72 113 Z' },
    { id: 'cuadriceps', d: 'M65 192 C59 216 57 246 59 272 C60 282 66 287 74 285 L81 283 L83 244 L85 196 L74 191 Z' }
  ];

  const BACK_MUSCLES = [
    { id: 'espaldaAlta', d: 'M68 64 C76 59 84 58 90 59 L90 102 C80 105 72 101 67 94 C64 84 65 72 68 64 Z' },
    { id: 'hombroPosterior', d: 'M58 70 C52 75 48 85 48 96 C53 104 62 107 68 100 L68 82 Z' },
    { id: 'dorsales', d: 'M64 102 C56 108 55 124 60 140 C66 154 80 160 90 156 L90 106 C82 106 72 104 64 102 Z' },
    { id: 'triceps', d: 'M47 112 C43 127 40 143 39 156 L46 167 C52 152 56 135 58 116 Z' },
    { id: 'gluteos', d: 'M64 164 C59 174 61 190 68 198 C76 204 85 199 90 190 L90 165 C81 170 71 170 64 164 Z' },
    { id: 'isquios', d: 'M65 202 C59 225 57 252 60 274 C61 283 69 287 76 282 L81 240 L83 202 Z' },
    { id: 'pantorrillas', d: 'M59 284 C56 305 58 330 62 348 C63 356 70 359 75 353 L79 321 L80 286 Z' }
  ];

  function muscleMapFill(count) {
    if (Number(count) > D.MAP_HIGH) return '#E5E5E5';
    if (Number(count) >= D.MAP_LOW) return '#8F8F8F';
    if (Number(count) > 0) return '#242424';
    return '#161616';
  }

  function muscleMapStroke(count, active) {
    if (active) return Number(count) > D.MAP_HIGH ? '#000000' : '#FFFFFF';
    if (Number(count) > D.MAP_HIGH) return '#FFFFFF';
    if (Number(count) >= D.MAP_LOW) return '#CFCFCF';
    return '#3F3F3F';
  }

  function BodyFigure({ view, volumeMap, selected, hovered, onSelect, onHover }) {
    const muscles = view === 'front' ? FRONT_MUSCLES : BACK_MUSCLES;
    const label = view === 'front' ? 'Vista frontal' : 'Vista posterior';
    function renderMuscle(muscle, mirrorSide) {
      const count = Number(volumeMap[muscle.id]) || 0;
      const group = D.MUSCLE_BY_ID[muscle.id];
      const active = selected === muscle.id;
      const isHovered = hovered === muscle.id;
      return (
        <path
          key={muscle.id + '-' + mirrorSide}
          d={muscle.d}
          fill={muscleMapFill(count)}
          stroke={muscleMapStroke(count, active || isHovered)}
          strokeWidth={active ? 2.4 : isHovered ? 1.8 : 1}
          strokeLinejoin="round"
          strokeDasharray={active ? '4 2.5' : undefined}
          opacity={selected && !active ? 0.68 : 1}
          tabIndex={0}
          role="button"
          aria-label={group.label + ': ' + formatSeries(count) + ' series efectivas semanales'}
          onClick={function () { onSelect(muscle.id); }}
          onKeyDown={function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onSelect(muscle.id);
            }
          }}
          onMouseEnter={function () { onHover(muscle.id); }}
          onMouseLeave={function () { onHover(null); }}
          onFocus={function () { onHover(muscle.id); }}
          onBlur={function () { onHover(null); }}
          style={{ cursor: 'pointer', outline: 'none', transition: 'opacity .2s ease, stroke .2s ease' }}
        >
          <title>{group.label + ': ' + formatSeries(count) + ' series efectivas'}</title>
        </path>
      );
    }
    return (
      <div className="relative min-w-0 overflow-hidden rounded-xl border border-line bg-[#080808] px-1 pb-1 pt-2">
        <div className="flex items-center justify-between px-2">
          <span className="text-[8px] font-semibold uppercase tracking-[.16em] text-[#777]">{view === 'front' ? 'Frontal' : 'Posterior'}</span>
          <span className="text-[8px] tabular text-[#5F5F5F]">7 días</span>
        </div>
        <svg viewBox="0 0 180 400" className="body-figure w-full" role="group" aria-label={label + ' interactiva, series efectivas por músculo'}>
          <defs>
            <radialGradient id={'body-glow-' + view} cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#202020" />
              <stop offset="100%" stopColor="#0A0A0A" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="180" height="400" fill={'url(#body-glow-' + view + ')'} />
          <g fill="#1A1A1A" stroke="#3A3A3A" strokeWidth="1.2" strokeLinejoin="round">
            <path d={BODY_BASE_PATHS.head} />
            <path d={BODY_BASE_PATHS.neck} />
            <path d={BODY_BASE_PATHS.torso} />
            <path d={BODY_BASE_PATHS.pelvis} />
            <g>
              <path d={BODY_BASE_PATHS.upperArm} />
              <path d={BODY_BASE_PATHS.forearm} />
              <path d={BODY_BASE_PATHS.hand} />
              <path d={BODY_BASE_PATHS.thigh} />
              <path d={BODY_BASE_PATHS.calf} />
              <path d={BODY_BASE_PATHS.foot} />
            </g>
            <g transform="translate(180 0) scale(-1 1)">
              <path d={BODY_BASE_PATHS.upperArm} />
              <path d={BODY_BASE_PATHS.forearm} />
              <path d={BODY_BASE_PATHS.hand} />
              <path d={BODY_BASE_PATHS.thigh} />
              <path d={BODY_BASE_PATHS.calf} />
              <path d={BODY_BASE_PATHS.foot} />
            </g>
          </g>
          <g>{muscles.map(function (muscle) { return renderMuscle(muscle, 'left'); })}</g>
          <g transform="translate(180 0) scale(-1 1)">{muscles.map(function (muscle) { return renderMuscle(muscle, 'right'); })}</g>
          <g pointerEvents="none">
            {view === 'front' && (
              <g fill="#0A0A0A" opacity=".55">
                <path d="M73 120 L89 120 L89 154 L73 151 Z" />
                <path d="M91 120 L107 120 L107 151 L91 154 Z" />
                <path d="M73 127 L89 127 M73 136 L89 136 M73 145 L89 145" stroke="#5A5A5A" strokeWidth=".8" />
                <path d="M91 127 L107 127 M91 136 L107 136 M91 145 L107 145" stroke="#5A5A5A" strokeWidth=".8" />
              </g>
            )}
            {view === 'back' && (
              <path d="M90 59 L90 156 M58 100 C68 110 76 114 90 116 C104 114 112 110 122 100" fill="none" stroke="#5A5A5A" strokeWidth=".8" opacity=".5" />
            )}
          </g>
        </svg>
        <div className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-black/80 px-2.5 py-1 text-[8px] font-medium text-[#B8B8B8] backdrop-blur">
          {hovered ? getMuscleLabel(hovered) + ' · ' + formatSeries(volumeMap[hovered]) : 'Toca un músculo'}
        </div>
      </div>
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
          if (!D.isEffectiveSet(set)) return;
          let amount = 0;
          let role = '';
          if (exercise.muscle === muscleId) {
            amount = 1;
            role = 'principal';
            direct += 1;
          } else if ((exercise.secondary || []).indexOf(muscleId) >= 0) {
            amount = 0.5;
            role = 'secundario';
            indirect += 0.5;
          }
          if (!amount) return;
          const key = exercise.exerciseId + '|' + role;
          if (!byExercise[key]) {
            byExercise[key] = { name: exercise.name, muscle: exercise.muscle, role: role, sets: 0, amount: 0 };
          }
          byExercise[key].sets += 1;
          byExercise[key].amount += amount;
        });
      });
    });
    const items = Object.values(byExercise).sort(function (a, b) { return b.amount - a.amount; });
    return { direct: D.round(direct, 1), indirect: D.round(indirect, 1), total: D.round(direct + indirect, 1), items: items };
  }

  function BodyPage({ db, navigate, openProfile }) {
    const [selectedMuscle, setSelectedMuscle] = useState('pecho');
    const [hoveredMuscle, setHoveredMuscle] = useState(null);
    const [calculatorOpen, setCalculatorOpen] = useState(false);
    const [detailStandard, setDetailStandard] = useState(null);
    const volumeMap = useMemo(function () { return D.getWeeklyMuscleVolume(db.workouts, 7); }, [db.workouts]);
    const summary = useMemo(function () { return D.getWeeklySummary(db.workouts, 7); }, [db.workouts]);
    const latestMeasurement = useMemo(function () { return D.getLatestMeasurement(db.measurements); }, [db.measurements]);
    const bodyweight = Number(latestMeasurement && latestMeasurement.weight || db.profile.weight) || 75;
    const ageBand = D.getAgeBand(db.profile.age);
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
              <span className="font-semibold text-white">Ventana de 7 días.</span> Cada serie efectiva suma 1.0 al músculo principal y 0.5 a cada músculo secundario único. Una serie es efectiva si RIR ≤ 3 o RPE ≥ 7. Los umbrales <span className="text-white">10–20</span> son una guía didáctica, no una ley universal.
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

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_.9fr]">
          <Card padded={false} className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#6F6F6F]">Mapa anatómico</p>
                <h2 className="mt-1 font-display text-xl font-semibold tracking-[-.035em]">Series efectivas reales</h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {[
                  { label: '< 10', className: 'bg-[#242424] border-[#4A4A4A]' },
                  { label: '10–20', className: 'bg-[#8F8F8F] border-[#CFCFCF]' },
                  { label: '> 20', className: 'bg-[#E5E5E5] border-white' }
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
            <div className="grid grid-cols-2 gap-2 p-3 sm:gap-3 sm:p-4">
              <BodyFigure view="front" volumeMap={volumeMap} selected={selectedMuscle} hovered={hoveredMuscle} onSelect={setSelectedMuscle} onHover={setHoveredMuscle} />
              <BodyFigure view="back" volumeMap={volumeMap} selected={selectedMuscle} hovered={hoveredMuscle} onSelect={setSelectedMuscle} onHover={setHoveredMuscle} />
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
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#6F6F6F]">Músculo seleccionado</p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-.04em]">{selected.label}</h2>
                <p className="mt-1 text-[10px] leading-relaxed text-[#767676]">{selected.cue}</p>
              </div>
              <div className="text-right">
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
              <p className="text-[9px] font-semibold uppercase tracking-[.15em] text-[#777]">Aportes de la semana</p>
              <div className="mt-2 space-y-1.5">
                {selectedContribution.items.slice(0, 4).map(function (item) {
                  return (
                    <div key={item.name + item.role} className="flex items-center justify-between gap-3 border-b border-line/60 pb-1.5 last:border-0">
                      <span className="truncate text-[10px] text-[#B8B8B8]">{item.name}</span>
                      <span className="shrink-0 text-[9px] tabular text-[#777]">{formatSeries(item.amount)} <span className="uppercase tracking-[.06em]">{item.role === 'principal' ? 'dir.' : 'ind.'}</span></span>
                    </div>
                  );
                })}
                {!selectedContribution.items.length && <p className="rounded-lg border border-dashed border-line p-3 text-[10px] leading-relaxed text-[#666]">Sin series efectivas para este grupo en los últimos 7 días.</p>}
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-line bg-[#0A0A0A] p-3">
              <p className="text-[9px] leading-relaxed text-[#8A8A8A]">{muscleRecommendation(selectedCount)}</p>
            </div>
            <button type="button" onClick={function () { navigate('coaches'); }} className="mt-3 inline-flex items-center gap-1.5 self-start text-[9px] font-semibold uppercase tracking-[.12em] text-white">
              Pedir priorización al especialista <Icon name="ArrowRight" size={12} />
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
                            onClick={function () { setSelectedMuscle(entry.id); }}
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
                Las series efectivas buscan medir estímulo, no solo trabajo. Un press de banca cuenta 1.0 para pecho y 0.5 para tríceps y hombro anterior. Las series con RIR 4 o más no se incluyen. El volumen no es ilimitado: si el rendimiento baja, el sueño se rompe o aparece dolor, el mapa es una señal para ajustar, no para acumular. La clasificación de fuerza usa umbrales orientativos relativos al peso corporal y factores de edad; no diagnostica salud ni rendimiento deportivo.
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
    const goal = D.GOALS.find(function (item) { return item.id === form.goal; }) || D.GOALS[2];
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

  function answerToPlainText(answer) {
    if (!answer) return '';
    const lines = [answer.title || ''];
    if (answer.type === 'structured') {
      lines.push('', 'POR QUÉ SÍ', answer.yes || '', '', 'POR QUÉ NO', answer.no || '', '', 'VEREDICTO PRÁCTICO', answer.verdict || '');
    } else if (answer.text) {
      lines.push('', answer.text);
    }
    if (answer.references && answer.references.length) {
      lines.push('', 'REFERENCIAS');
      answer.references.forEach(function (reference) {
        lines.push('- ' + reference.authors + ' (' + reference.year + '). ' + reference.title + '. ' + reference.source + '. DOI: ' + (reference.doi || 'N/D') + '. PMID: ' + (reference.pmid || 'N/D') + '.');
      });
    }
    if (answer.externalNarrative && answer.externalNarrative.text) {
      lines.push('', 'AMPLIACIÓN CON MOTOR EXTERNO', answer.externalNarrative.text);
    }
    return lines.join('\n');
  }

  function CoachingAnswerCard({ message, answer, settings, externalReady, externalLoading, onRequestExternal, onOpenSettings, onFollowUp }) {
    const [copied, setCopied] = useState(false);
    const [expandedExternal, setExpandedExternal] = useState(false);
    async function copyAnswer() {
      try {
        await copyToClipboard(answerToPlainText(answer));
        setCopied(true);
        setTimeout(function () { setCopied(false); }, 1800);
      } catch (error) {
        setCopied(false);
      }
    }
    const isStructured = answer.type === 'structured';
    const externalNarrative = answer.externalNarrative;
    return (
      <div className="min-w-0 overflow-hidden rounded-2xl border border-line bg-[#0F0F0F]">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="dim" icon={answer.source === 'external-llm' ? 'Cpu' : 'Bot'}>{answer.source === 'external-llm' ? 'Motor externo' : 'Motor local'}</Badge>
              {answer.type === 'safety' && <Badge icon="TriangleAlert">Seguridad</Badge>}
              {answer.type === 'refusal' && <Badge icon="ShieldCheck">Dominio cerrado</Badge>}
              {isStructured && <Badge tone="solid" icon="BookOpen">Evidencia</Badge>}
            </div>
            <h3 className="mt-2 font-display text-[18px] font-semibold leading-tight tracking-[-.03em] text-white">{answer.title || 'Respuesta del coach'}</h3>
            {answer.question && <p className="mt-1 line-clamp-2 text-[9px] leading-relaxed text-[#676767]">Pregunta: {answer.question}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={copyAnswer} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2 py-1.5 text-[8px] font-semibold uppercase tracking-[.08em] text-[#888] transition hover:border-white/25 hover:text-white">
              <Icon name={copied ? 'Check' : 'Copy'} size={11} /> {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
        <div className="px-4 py-4">
          {isStructured ? (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-white/10 bg-[#141414] p-3.5">
                <p className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[.14em] text-white"><span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[8px] font-bold text-black">01</span> Por qué SÍ</p>
                <p className="mt-2 text-[11px] leading-relaxed text-[#C4C4C4]">{answer.yes}</p>
              </div>
              <div className="rounded-xl border border-line bg-[#0B0B0B] p-3.5">
                <p className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[.14em] text-[#B8B8B8]"><span className="grid h-5 w-5 place-items-center rounded-full border border-line bg-[#171717] text-[8px] font-bold text-[#A3A3A3]">02</span> Por qué NO</p>
                <p className="mt-2 text-[11px] leading-relaxed text-[#A3A3A3]">{answer.no}</p>
              </div>
              <div className="rounded-xl border border-white/20 bg-white p-3.5 text-black">
                <p className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[.14em]"><span className="grid h-5 w-5 place-items-center rounded-full bg-black text-[8px] font-bold text-white">03</span> Veredicto práctico</p>
                <p className="mt-2 text-[11px] font-medium leading-relaxed text-black/75">{answer.verdict}</p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-line bg-[#0B0B0B] p-3.5">
              <p className="text-[11px] leading-relaxed text-[#C4C4C4]">{answer.text}</p>
            </div>
          )}

          <ReferenceList references={answer.references} />

          {isStructured && (
            <div className="mt-4 rounded-xl border border-dashed border-[#333] bg-[#090909] p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.1em] text-[#9A9A9A]">
                    <Icon name="Cpu" size={11} /> Ampliación opcional con motor externo
                  </p>
                  <p className="mt-1 text-[9px] leading-relaxed text-[#5F5F5F]">La respuesta anterior ya es completa y verificada. La API solo añade una segunda lectura.</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={externalLoading ? 'Loader2' : 'Sparkles'}
                  disabled={externalLoading}
                  onClick={function () {
                    if (!externalReady) {
                      onOpenSettings();
                      return;
                    }
                    onRequestExternal(message.id);
                  }}
                >
                  {externalLoading ? 'Generando…' : externalNarrative ? 'Actualizar lectura' : externalReady ? 'Ampliar' : 'Configurar API'}
                </Button>
              </div>
              {externalNarrative && (
                <div className="mt-3 border-t border-line pt-3">
                  <button type="button" onClick={function () { setExpandedExternal(!expandedExternal); }} className="flex w-full items-center justify-between gap-2 text-left">
                    <span className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.1em] text-white">
                      <Icon name="Sparkles" size={11} /> Lectura externa {externalNarrative.model ? '· ' + externalNarrative.model : ''}
                    </span>
                    <Icon name={expandedExternal ? 'ChevronUp' : 'ChevronDown'} size={13} className="text-[#777]" />
                  </button>
                  {expandedExternal && (
                    <div className="mt-2.5">
                      <MarkdownText text={externalNarrative.text} />
                      <p className="mt-2 text-[8px] leading-relaxed text-[#5F5F5F]">Texto generado por el endpoint externo. Las referencias verificadas de arriba son las que respaldan la respuesta de MyTrack; revisa siempre las fuentes originales.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {answer.followUps && answer.followUps.length > 0 && (
            <div className="mt-4">
              <p className="text-[8px] font-semibold uppercase tracking-[.14em] text-[#666]">Siguiente pregunta</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {answer.followUps.map(function (question) {
                  return (
                    <button key={question} type="button" onClick={function () { onFollowUp(question); }} className="rounded-full border border-line bg-[#111] px-2.5 py-1.5 text-left text-[9px] text-[#A3A3A3] transition hover:border-white/30 hover:text-white">
                      {question}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  function CoachContextPanel({ context, settings, onOpenSettings, externalReady }) {
    return (
      <div className="space-y-4">
        <Card>
          <SectionHeading eyebrow="Contexto del motor" title="Lo que sí lee de ti" />
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Perfil</span>
              <span className="text-right text-[10px] font-medium text-white">{context.profile.name || 'Atleta'} · {context.age} años</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Sesiones · 7d</span>
              <span className="text-[10px] font-medium tabular text-white">{context.weeklySummary.sessionCount}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Series efectivas</span>
              <span className="text-[10px] font-medium tabular text-white">{context.weeklySummary.effectiveSets}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2">
              <span className="text-[10px] text-[#777]">Proteína objetivo</span>
              <span className="text-[10px] font-medium tabular text-white">{context.nutrientTargets.protein} g</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="shrink-0 text-[10px] text-[#777]">Menos estímulo</span>
              <span className="text-right text-[10px] font-medium text-white">{context.lowMuscles.slice(0, 3).map(function (item) { return item.label; }).join(', ') || 'Cobertura completa'}</span>
            </div>
          </div>
          <p className="mt-3 text-[9px] leading-relaxed text-[#5F5F5F]">El coach local usa estos datos para aterrizar la respuesta. La app no envía nada a internet salvo que actives y uses el endpoint externo.</p>
        </Card>
        <Card>
          <SectionHeading eyebrow="Dominio estricto" title="Dónde puedo ayudarte" />
          <div className="space-y-2">
            {[
              'Hipertrofia, fuerza y programación',
              'Volumen efectivo, RIR/RPE y recuperación',
              'Nutrición deportiva y platos ecuatorianos',
              'Composición corporal y medidas',
              'Suplementos con evidencia'
            ].map(function (item) {
              return <p key={item} className="flex items-start gap-2 text-[10px] leading-relaxed text-[#A3A3A3]"><Icon name="Check" size={11} className="mt-0.5 shrink-0 text-white" />{item}</p>;
            })}
          </div>
          <Divider className="my-3" />
          <p className="text-[9px] leading-relaxed text-[#666]">Fuera de ese dominio responde con un rechazo. No diagnostica lesiones, no prescribe medicación y no recomienda sustancias prohibidas.</p>
        </Card>
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#6F6F6F]">Motor externo</p>
              <p className="mt-1 text-[12px] font-semibold text-white">{externalReady ? 'Configurado' : 'Opcional'}</p>
            </div>
            <Badge tone={externalReady ? 'solid' : 'dim'} icon={externalReady ? 'Wifi' : 'WifiOff'}>{externalReady ? 'API activa' : 'offline'}</Badge>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-[#777]">{externalReady ? 'Al pulsar “Ampliar”, la pregunta y tu contexto se envían directamente al endpoint configurado. La respuesta local siempre permanece visible.' : 'La IA local funciona sin internet. Puedes conectar un endpoint compatible con OpenAI desde Ajustes.'}</p>
          <Button size="sm" variant="secondary" icon="KeyRound" onClick={onOpenSettings} className="mt-3" full>{externalReady ? 'Revisar conexión' : 'Configurar API'}</Button>
        </Card>
        <div className="rounded-2xl border border-line bg-[#080808] p-4">
          <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#777]"><Icon name="ShieldCheck" size={11} /> Regla de citas</p>
          <p className="mt-1.5 text-[9px] leading-relaxed text-[#666]">Cada respuesta científica local incluye referencias reales con autores, año, revista, DOI y PMID. La app no fabrica citas. Si una pregunta no tiene evidencia sólida, lo dice.</p>
        </div>
      </div>
    );
  }

  function CoachChat({ db, updateDb, toast, onOpenSettings, context, externalReady }) {
    const [input, setInput] = useState('');
    const [externalLoadingId, setExternalLoadingId] = useState(null);
    const chatScrollRef = useRef(null);
    const settings = db.settings;
    const messages = db.chatHistory || [];

    useEffect(function () {
      const container = chatScrollRef.current;
      if (!container) return;
      const last = container.lastElementChild;
      if (last) {
        container.scrollTop = Math.max(0, last.offsetTop - 8);
      }
    }, [messages.length]);

    function ask(question) {
      const text = String(question || '').trim();
      if (!text) return;
      const localAnswer = AI.answerCoach(text, db);
      const userMessage = {
        id: uid('chat'),
        role: 'user',
        content: text,
        createdAt: Date.now()
      };
      const assistantMessage = {
        id: uid('chat'),
        role: 'assistant',
        answer: localAnswer,
        createdAt: Date.now()
      };
      updateDb(function (prev) {
        return Object.assign({}, prev, {
          chatHistory: (prev.chatHistory || []).concat(userMessage, assistantMessage).slice(-60)
        });
      });
      setInput('');
    }

    async function requestExternal(messageId) {
      if (!externalReady) {
        onOpenSettings();
        toast('Activa la API externa en Ajustes para usar esta ampliación.', { icon: 'KeyRound' });
        return;
      }
      const message = messages.find(function (item) { return item.id === messageId; });
      if (!message || !message.answer || message.answer.type !== 'structured') return;
      setExternalLoadingId(messageId);
      try {
        const result = await AI.askExternalCoach(message.answer.question, db, settings, messages);
        updateDb(function (prev) {
          return Object.assign({}, prev, {
            chatHistory: (prev.chatHistory || []).map(function (item) {
              if (item.id !== messageId) return item;
              return Object.assign({}, item, {
                answer: Object.assign({}, item.answer, {
                  externalNarrative: {
                    text: result.text,
                    model: result.model,
                    createdAt: Date.now()
                  }
                })
              });
            })
          });
        });
        toast('Lectura externa añadida.', { detail: 'Revisa las referencias verificadas de la respuesta local.', icon: 'Sparkles' });
      } catch (error) {
        toast('La API externa no respondió. La respuesta local sigue disponible.', { kind: 'error', detail: String(error.message || error).slice(0, 220) });
      } finally {
        setExternalLoadingId(null);
      }
    }

    function clearChat() {
      const confirmed = window.confirm('¿Borrar el historial de conversaciones de este navegador?');
      if (!confirmed) return;
      updateDb(function (prev) { return Object.assign({}, prev, { chatHistory: [] }); });
      toast('Historial del coach borrado.');
    }

    function handleKeyDown(event) {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        if (input.trim()) ask(input);
      }
    }

    return (
      <Card padded={false} className="flex min-h-[600px] flex-col overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-black"><Icon name="Bot" size={17} /></span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">IA #1 · Coach científico</p>
              <p className="mt-0.5 font-display text-[16px] font-semibold tracking-[-.02em] text-white">Gimnasio, nutrición y evidencia</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge tone="solid" icon="WifiOff">local-first</Badge>
            {messages.length > 0 && <IconButton icon="Trash2" label="Borrar historial del coach" onClick={clearChat} />}
          </div>
        </div>

        <div ref={chatScrollRef} className="relative min-h-[320px] flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-5 sm:py-5" style={{ maxHeight: 'min(64vh, 720px)' }}>
          {!messages.length && (
            <div className="flex min-h-[300px] flex-col items-center justify-center px-3 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/20 bg-[#151515] text-white"><Icon name="Sparkles" size={23} /></span>
              <h2 className="mt-4 font-display text-2xl font-semibold tracking-[-.04em]">Pregunta con intención</h2>
              <p className="mt-2 max-w-md text-[11px] leading-relaxed text-[#7E7E7E]">Cada respuesta científica incluye “Por qué SÍ”, “Por qué NO”, un veredicto aplicado a tus datos y referencias PubMed reales. Nada de láudanos sin fuente.</p>
              <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
                {AI.starters.map(function (starter) {
                  return (
                    <button key={starter.label} type="button" onClick={function () { ask(starter.question); }} className="rounded-full border border-line bg-[#111] px-3 py-2 text-[9px] font-medium text-[#B8B8B8] transition hover:border-white/30 hover:bg-[#171717] hover:text-white">
                      {starter.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-5 flex items-center gap-1.5 text-[8px] uppercase tracking-[.1em] text-[#555]"><Icon name="ShieldCheck" size={10} /> {context.weeklySummary.sessionCount} sesiones analizables · {context.lowMuscles.length} músculos con margen</p>
            </div>
          )}
          {messages.map(function (message) {
            if (message.role === 'user') {
              return (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[92%] rounded-2xl rounded-br-md bg-white px-3.5 py-2.5 text-black sm:max-w-[78%]">
                    <p className="whitespace-pre-wrap text-[11px] font-medium leading-relaxed">{message.content}</p>
                    <p className="mt-1 text-right text-[8px] uppercase tracking-[.08em] text-black/40">{formatTime(message.createdAt)}</p>
                  </div>
                </div>
              );
            }
            if (!message.answer) return null;
            return (
              <div key={message.id} className="flex items-start gap-2">
                <span className="mt-1 hidden h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-[#151515] text-[#A3A3A3] sm:grid"><Icon name="Sparkles" size={13} /></span>
                <div className="min-w-0 flex-1">
                  <CoachingAnswerCard
                    message={message}
                    answer={message.answer}
                    settings={settings}
                    externalReady={externalReady}
                    externalLoading={externalLoadingId === message.id}
                    onRequestExternal={requestExternal}
                    onOpenSettings={onOpenSettings}
                    onFollowUp={ask}
                  />
                  <p className="mt-1 pl-1 text-[8px] uppercase tracking-[.08em] text-[#4F4F4F]">{formatTime(message.createdAt)}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-line bg-[#0A0A0A] p-3 sm:p-4">
          {messages.length > 0 && (
            <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
              {AI.starters.slice(0, 4).map(function (starter) {
                return (
                  <button key={starter.label} type="button" onClick={function () { if (!input.trim()) setInput(starter.question); else ask(starter.question); }} className="shrink-0 rounded-full border border-line px-2.5 py-1.5 text-[8px] uppercase tracking-[.06em] text-[#777] transition hover:border-white/25 hover:text-white">
                    {starter.label}
                  </button>
                );
              })}
            </div>
          )}
          <form onSubmit={function (event) { event.preventDefault(); if (input.trim()) ask(input); }} className="flex items-end gap-2">
            <div className="relative min-w-0 flex-1">
              <textarea
                value={input}
                onChange={function (event) { setInput(event.target.value); }}
                onKeyDown={handleKeyDown}
                rows={1}
                maxLength={1500}
                placeholder="Pregunta sobre series, proteína, un plato ecuatoriano o tu estancamiento…"
                className="max-h-28 min-h-[44px] w-full resize-none rounded-xl border border-line bg-[#141414] px-3.5 py-3 pr-14 text-[12px] leading-relaxed text-white placeholder:text-[#5C5C5C] outline-none transition focus:border-white/45"
                aria-label="Pregunta para el coach científico"
              />
              <span className="pointer-events-none absolute bottom-2 right-2 text-[8px] tabular text-[#4F4F4F]">{input.length}/1500</span>
            </div>
            <button type="submit" disabled={!input.trim()} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-black transition hover:bg-[#E5E5E5] disabled:cursor-not-allowed disabled:opacity-35" aria-label="Enviar pregunta">
              <Icon name="Send" size={17} />
            </button>
          </form>
          <p className="mt-2 text-center text-[8px] leading-relaxed text-[#555]">Consejo educativo, no diagnóstico médico. Enter envía; Shift + Enter crea una línea.</p>
        </div>
      </Card>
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
                  <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#777]">IA #2 · Especialista en volumen</p>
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

  function CoachesPage({ db, updateDb, toast, navigate, openSettings }) {
    const [mode, setMode] = useState('coach');
    const settings = db.settings || {};
    const externalReady = Boolean(settings.apiEnabled && settings.apiKey && settings.apiEndpoint && settings.apiModel);
    const context = useMemo(function () { return AI.buildUserContext(db); }, [db]);
    const lowCount = context.lowMuscles.length;

    return (
      <div className="animate-fade-in">
        <PageHeader
          tab="coaches"
          actions={<Button size="sm" variant="secondary" icon="KeyRound" onClick={openSettings}>Ajustes IA</Button>}
        />

        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={function () { setMode('coach'); }}
            className={['group flex items-start gap-3 rounded-2xl border p-4 text-left transition focus-ring', mode === 'coach' ? 'border-white bg-white text-black' : 'border-line bg-[#0B0B0B] text-white hover:border-white/25'].join(' ')}
          >
            <span className={['grid h-10 w-10 shrink-0 place-items-center rounded-xl', mode === 'coach' ? 'bg-black text-white' : 'border border-line bg-[#151515] text-[#A3A3A3]'].join(' ')}><Icon name="Bot" size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-semibold uppercase tracking-[.14em] opacity-60">IA #1</span>
                <span className={['rounded-full border px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[.06em]', mode === 'coach' ? 'border-black/15 text-black/60' : 'border-line text-[#777]'].join(' ')}>dominio estricto</span>
              </span>
              <span className="mt-1 block font-display text-[17px] font-semibold tracking-[-.025em]">Coach científico</span>
              <span className={['mt-1 block text-[9px] leading-relaxed', mode === 'coach' ? 'text-black/60' : 'text-[#6F6F6F]'].join(' ')}>Por qué SÍ / Por qué NO / Veredicto + referencias PubMed reales.</span>
            </span>
            <Icon name={mode === 'coach' ? 'Check' : 'ArrowRight'} size={15} className={mode === 'coach' ? 'text-black' : 'text-[#555]'} />
          </button>
          <button
            type="button"
            onClick={function () { setMode('specialist'); }}
            className={['group flex items-start gap-3 rounded-2xl border p-4 text-left transition focus-ring', mode === 'specialist' ? 'border-white bg-white text-black' : 'border-line bg-[#0B0B0B] text-white hover:border-white/25'].join(' ')}
          >
            <span className={['grid h-10 w-10 shrink-0 place-items-center rounded-xl', mode === 'specialist' ? 'bg-black text-white' : 'border border-line bg-[#151515] text-[#A3A3A3]'].join(' ')}><Icon name="Brain" size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-semibold uppercase tracking-[.14em] opacity-60">IA #2</span>
                <span className={['rounded-full border px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[.06em]', mode === 'specialist' ? 'border-black/15 text-black/60' : 'border-line text-[#777]'].join(' ')}>auditor de volumen</span>
              </span>
              <span className="mt-1 block font-display text-[17px] font-semibold tracking-[-.025em]">Especialista</span>
              <span className={['mt-1 block text-[9px] leading-relaxed', mode === 'specialist' ? 'text-black/60' : 'text-[#6F6F6F]'].join(' ')}>{lowCount} músculos bajo 10 series. Prioriza, mantiene o reduce con MEV/MRV.</span>
            </span>
            <Icon name={mode === 'specialist' ? 'Check' : 'ArrowRight'} size={15} className={mode === 'specialist' ? 'text-black' : 'text-[#555]'} />
          </button>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {mode === 'coach' ? (
              <CoachChat
                db={db}
                updateDb={updateDb}
                toast={toast}
                onOpenSettings={openSettings}
                context={context}
                externalReady={externalReady}
              />
            ) : (
              <SpecialistPanel
                db={db}
                updateDb={updateDb}
                toast={toast}
                externalReady={externalReady}
                openSettings={openSettings}
              />
            )}
          </div>
          <div className="min-w-0">
            {mode === 'coach' ? (
              <CoachContextPanel context={context} settings={settings} onOpenSettings={openSettings} externalReady={externalReady} />
            ) : (
              <SpecialistSidePanel context={context} externalReady={externalReady} openSettings={openSettings} />
            )}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-[#090909] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-[#121212] text-[#A3A3A3]"><Icon name="Sparkles" size={15} /></span>
              <div>
                <p className="text-[11px] font-semibold text-white">Dos motores, una regla: no inventar.</p>
                <p className="mt-1 max-w-3xl text-[10px] leading-relaxed text-[#777]">El coach y el especialista son módulos educativos. No diagnostican lesiones ni enfermedades, no prescriben medicación y no prometen resultados. Si aparece dolor agudo, pérdida de fuerza o síntomas sistémicos, consulta a un profesional.</p>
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
  ReactDOM.createRoot(rootElement).render(<App />);
})();
