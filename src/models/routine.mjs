import { pillars, all } from '../config/constants.mjs';
import { today, dateObj, uid, hh, validDate, shift } from '../utils/dates.mjs';

// Version 1 persistence contract: do not change without an explicit migration.
export function fresh() {
  return {
    version: 1,
    profile: null,
    start: today(),
    tasks: [],
    done: {},
    journal: {},
    reminders: false,
    notified: {},
  };
}

export function validTask(t) {
  return (
    t &&
    typeof t.id === 'string' &&
    t.id.length < 100 &&
    typeof t.name === 'string' &&
    t.name.trim() &&
    t.name.length <= 150 &&
    typeof t.pillar === 'string' &&
    Object.hasOwn(pillars, t.pillar) &&
    typeof t.time === 'string' &&
    hh.test(t.time) &&
    Number.isInteger(t.minutes) &&
    t.minutes >= 1 &&
    t.minutes <= 720 &&
    Array.isArray(t.days) &&
    t.days.length > 0 &&
    t.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
    validDate(t.start) &&
    (!t.end || (validDate(t.end) && t.end >= t.start))
  );
}

export function validate(s) {
  if (
    !s ||
    s.version !== 1 ||
    !validDate(s.start) ||
    (s.showTaskNames !== undefined && typeof s.showTaskNames !== 'boolean') ||
    !Array.isArray(s.tasks) ||
    s.tasks.length > 2000 ||
    !s.tasks.every(validTask) ||
    new Set(s.tasks.map((t) => t.id)).size !== s.tasks.length ||
    !s.done ||
    typeof s.done !== 'object' ||
    Array.isArray(s.done) ||
    !s.journal ||
    typeof s.journal !== 'object' ||
    Array.isArray(s.journal) ||
    !Object.entries(s.done).every(
      ([k, v]) => validDate(k) && Array.isArray(v) && v.every((x) => typeof x === 'string'),
    ) ||
    !Object.entries(s.journal).every(
      ([k, v]) =>
        validDate(k) &&
        v &&
        typeof v === 'object' &&
        ['energy', 'mood', 'focus'].every(
          (x) => Number.isFinite(v[x]) && v[x] >= 0 && v[x] <= 10,
        ) &&
        Number.isFinite(v.sleep) &&
        v.sleep >= 0 &&
        v.sleep <= 24 &&
        ['text', 'next'].every((x) => typeof v[x] === 'string' && v[x].length <= 10000),
    ) ||
    !(
      s.profile === null ||
      (s.profile && typeof s.profile.name === 'string' && s.profile.name.length <= 60)
    )
  ) {
    throw Error('Arquivo incompatível ou inválido.');
  }
  return { ...s, reminders: !!s.reminders, notified: {} };
}

export function task(name, pillar, time, minutes, days = all, start = today()) {
  return {
    id: uid(),
    name,
    pillar,
    time,
    minutes,
    days: [...days],
    start,
    end: null,
    reminder: true,
  };
}

export function due(state, key) {
  const weekday = dateObj(key).getDay();
  return state.tasks
    .filter((t) => t.start <= key && (!t.end || key <= t.end) && t.days.includes(weekday))
    .sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
}

export function isDone(state, task, key) {
  return (state.done[key] || []).includes(task.id);
}

export function stat(state, key, pillar) {
  const tasks = due(state, key).filter((t) => !pillar || t.pillar === pillar);
  return { n: tasks.length, d: tasks.filter((t) => isDone(state, t, key)).length };
}

export const percentage = (stat) => (stat.n ? Math.round((100 * stat.d) / stat.n) : 0);

// Closed occurrences remain in history. Changes never duplicate a completed day.
export function isActive(task, day = today()) {
  return !task.end || task.end > day;
}

export function isOneOff(task) {
  return task.start === task.end;
}

export function oneOff(task, day = today()) {
  return { ...task, start: day, end: day, days: [dateObj(day).getDay()] };
}

export function retire(state, task, day = today()) {
  if (isOneOff(task) && task.start >= day) {
    if (!isDone(state, task, task.start)) {
      state.tasks = state.tasks.filter((t) => t.id !== task.id);
    }
    return;
  }
  if (!isActive(task, day)) return;
  if (due(state, day).some((t) => t.id === task.id) && isDone(state, task, day)) {
    task.end = day;
  } else if (task.start >= day) {
    state.tasks = state.tasks.filter((t) => t.id !== task.id);
  } else {
    task.end = shift(day, -1);
  }
}

export function replaceTask(state, previous, next, day = today()) {
  if (!previous) {
    state.tasks.push(next);
    return;
  }
  if (isOneOff(previous)) {
    if (previous.start >= day && !isDone(state, previous, previous.start)) {
      Object.assign(previous, oneOff(next, previous.start), { id: previous.id });
    }
    return;
  }
  if (!isActive(previous, day)) return;
  const completed =
    due(state, day).some((t) => t.id === previous.id) && isDone(state, previous, day);
  if (!completed && previous.start >= day) {
    Object.assign(previous, next, { id: previous.id, start: previous.start });
    return;
  }
  const end = previous.end;
  retire(state, previous, day);
  const start = completed ? shift(day, 1) : day;
  if (!end || start <= end) state.tasks.push({ ...next, start, end });
}

// Use the existing date-bounded v1 task representation, so older readers see the same dates.
export function replaceOccurrence(state, previous, next, day, current = today()) {
  if (
    day < current ||
    !due(state, day).some((t) => t.id === previous.id) ||
    isDone(state, previous, day)
  )
    return false;
  if (isOneOff(previous)) {
    Object.assign(previous, oneOff(next, day), { id: previous.id });
    return true;
  }
  const original = { ...previous, days: [...previous.days] };
  const before = original.start < day;
  const after = !original.end || original.end > day;
  if (state.tasks.length + Number(before) + Number(after) > 2000) return false;
  if (before) previous.end = shift(day, -1);
  else state.tasks = state.tasks.filter((t) => t.id !== previous.id);
  state.tasks.push(oneOff(next, day));
  if (after) {
    state.tasks.push({
      ...original,
      id: before ? uid() : original.id,
      start: shift(day, 1),
    });
  }
  return true;
}

// Once any task has been completed today, start a replacement plan tomorrow.
// This keeps completed occurrences visible and avoids counting replacement tasks twice.
export function replacePlan(state, plan, day = today()) {
  const start = due(state, day).some((t) => isDone(state, t, day)) ? shift(day, 1) : day;
  for (const task of [...state.tasks]) retire(state, task, day);
  state.tasks.push(...plan.list.map((task) => ({ ...task, start })));
  state.profile = { name: plan.name };
}

export function phase(state, day = today()) {
  let a = dateObj(state.start),
    b = dateObj(day),
    d = Math.max(
      1,
      Math.round(
        (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
          Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
          86400000,
      ) + 1,
    );
  return {
    d,
    title:
      d <= 7
        ? 'Fundação'
        : d <= 21
          ? 'Estabilização'
          : d <= 45
            ? 'Reconstrução'
            : d <= 90
              ? 'Desenvolvimento'
              : 'Continuidade',
    text:
      d <= 7
        ? 'Observar e estabelecer pequenas ações.'
        : d <= 21
          ? 'Recuperar energia e consistência.'
          : d <= 45
            ? 'Ampliar o que já funciona.'
            : 'Revisar prioridades sem aumentar a carga automaticamente.',
  };
}
