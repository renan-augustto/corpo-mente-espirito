import { describe, expect, it } from 'vitest';
import { fresh, task } from '../../src/models/routine.mjs';
import { planNativeReminders } from '../../src/services/native-reminder-plan.mjs';

const day = '2026-11-30';
const now = new Date(2026, 10, 30, 8);
const everyDay = [0, 1, 2, 3, 4, 5, 6];

function fixture() {
  const state = fresh();
  state.reminders = true;
  return state;
}

function makeTask(name, time, days = everyDay) {
  return task(name, 'corpo', time, 15, days, day);
}

describe('native reminder planning', () => {
  it('does not schedule when reminders are disabled', () => {
    const state = fixture();
    state.tasks.push(makeTask('A', '09:00'));
    state.reminders = false;
    expect(planNativeReminders(state, now)).toEqual([]);
  });

  it('skips past, completed and disabled occurrences', () => {
    const state = fixture();
    const completed = makeTask('Done', '09:00');
    const disabled = { ...makeTask('Disabled', '10:00'), reminder: false };
    const future = makeTask('Future', '11:00');
    state.tasks.push(makeTask('Past', '07:00'), completed, disabled, future);
    state.done[day] = [completed.id];
    expect(planNativeReminders(state, now, 1)).toEqual([
      { key: JSON.stringify([day, future.id]), at: new Date(2026, 10, 30, 11).getTime() },
    ]);
  });

  it('respects recurrence, retirement and the queue limit without mutating state', () => {
    const state = fixture();
    const monday = makeTask('Monday', '10:00', [1]);
    const retired = { ...makeTask('Retired', '09:00'), end: day };
    state.tasks.push(monday, retired);
    const snapshot = JSON.stringify(state);
    const plans = planNativeReminders(state, now, 30, 3);
    expect(plans.map((p) => p.at)).toEqual([
      new Date(2026, 10, 30, 9).getTime(),
      new Date(2026, 10, 30, 10).getTime(),
      new Date(2026, 11, 7, 10).getTime(),
    ]);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});
