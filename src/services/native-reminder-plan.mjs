import { due, isDone } from '../models/routine.mjs';
import { dateKey, dateObj, shift } from '../utils/dates.mjs';

// Pure planner: native adapters reconcile these occurrences without changing the v1 schema.
// Keep a bounded queue below common platform pending-notification limits.
export function planNativeReminders(state, now = new Date(), horizon = 30, limit = 48) {
  if (!state.reminders || horizon < 1 || limit < 1) return [];
  const result = [];
  const start = dateKey(now);
  for (let offset = 0; offset < horizon; offset++) {
    const key = shift(start, offset);
    for (const task of due(state, key)) {
      if (!task.reminder || isDone(state, task, key)) continue;
      const [hour, minute] = task.time.split(':').map(Number);
      const at = dateObj(key);
      at.setHours(hour, minute, 0, 0);
      // Do not silently move nonexistent civil times during daylight-saving transitions.
      if (dateKey(at) !== key || at.getHours() !== hour || at.getMinutes() !== minute) continue;
      if (at <= now) continue;
      result.push({ key: JSON.stringify([key, task.id]), at: at.getTime() });
    }
    if (result.length >= limit) break;
  }
  return result.slice(0, limit);
}
