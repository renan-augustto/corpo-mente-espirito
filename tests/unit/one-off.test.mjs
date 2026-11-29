import { describe, expect, it } from 'vitest';
import {
  due,
  fresh,
  oneOff,
  replaceOccurrence,
  replaceTask,
  retire,
  task,
  validate,
} from '../../src/models/routine.mjs';
import { planNativeReminders } from '../../src/services/native-reminder-plan.mjs';

const day = '2026-11-30';
const before = '2026-11-29';
const after = '2026-12-01';
const make = (name, date = before) => task(name, 'body', '10:00', 15, undefined, date);

describe('one-day tasks and occurrence editing', () => {
  it('creates a task only on the chosen civil day and plans one alert', () => {
    const state = fresh();
    state.reminders = true;
    const t = oneOff(make('Single'), day);
    state.tasks.push(t);
    expect(due(state, before)).toEqual([]);
    expect(due(state, day)).toEqual([t]);
    expect(due(state, after)).toEqual([]);
    expect(planNativeReminders(state, new Date(2026, 10, 30, 8))).toHaveLength(1);
    expect(validate(state).tasks).toEqual(state.tasks);
    retire(state, t, day);
    expect(state.tasks).toEqual([]);
  });

  it('edits only an occurrence, preserving earlier history and later recurrence', () => {
    const state = fresh();
    const t = make('Original');
    state.tasks.push(t);
    state.done[before] = [t.id];
    expect(replaceOccurrence(state, t, make('Today'), day, day)).toBe(true);
    expect(due(state, before)[0].id).toBe(t.id);
    expect(due(state, day).map((item) => item.name)).toEqual(['Today']);
    expect(due(state, after).map((item) => item.name)).toEqual(['Original']);
    expect(validate(state).tasks).toHaveLength(3);
  });

  it('rejects changes to completed or past occurrences', () => {
    const state = fresh();
    const t = make('Original');
    state.tasks.push(t);
    state.done[day] = [t.id];
    expect(replaceOccurrence(state, t, make('Change'), day, day)).toBe(false);
    expect(replaceOccurrence(state, t, make('Change'), before, day)).toBe(false);
    expect(state.tasks).toEqual([t]);
  });

  it('edits a one-day task without introducing recurrence', () => {
    const state = fresh();
    const t = oneOff(make('Original'), day);
    state.tasks.push(t);
    replaceTask(state, t, make('New'), day);
    expect(due(state, day)[0].name).toBe('New');
    expect(due(state, after)).toEqual([]);
  });
});
