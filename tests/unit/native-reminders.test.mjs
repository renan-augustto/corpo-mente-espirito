import { describe, expect, it, vi } from 'vitest';
import { fresh, task } from '../../src/models/routine.mjs';
import {
  createNativeReminderService,
  desiredNotifications,
} from '../../src/services/native-reminders.mjs';

const now = new Date(2026, 10, 30, 8);
const day = '2026-11-30';

function fixture() {
  const state = fresh();
  state.reminders = true;
  state.tasks.push(task('Private task', 'corpo', '10:00', 15, [1], day));
  return state;
}

function fakePlugin(display = 'granted') {
  let pending = [{ id: 10 }];
  return {
    checkPermissions: vi.fn(async () => ({ display })),
    requestPermissions: vi.fn(async () => ({ display })),
    getPending: vi.fn(async () => ({ notifications: [...pending] })),
    cancel: vi.fn(async ({ notifications }) => {
      pending = pending.filter((item) => !notifications.some((n) => n.id === item.id));
    }),
    schedule: vi.fn(async ({ notifications }) => {
      pending.push(...notifications);
    }),
  };
}

describe('native notification reconciliation', () => {
  it('is idempotent and uses discreet notification text', async () => {
    const state = fixture();
    const plugin = fakePlugin();
    const service = createNativeReminderService(plugin);
    await service.sync(state, now);
    await service.sync(state, now);
    expect(plugin.schedule).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(desiredNotifications(state, now))).not.toContain('Private task');
    expect(plugin.requestPermissions).not.toHaveBeenCalled();
  });

  it('cancels completed occurrences and keeps unrelated notifications', async () => {
    const state = fixture();
    const plugin = fakePlugin();
    const service = createNativeReminderService(plugin);
    await service.sync(state, now);
    const first = desiredNotifications(state, now)[0].id;
    state.done[day] = [state.tasks[0].id];
    await service.sync(state, now);
    expect(plugin.cancel).toHaveBeenCalledWith({ notifications: [{ id: first }] });
    state.reminders = false;
    await service.sync(state, now);
    expect((await plugin.getPending()).notifications).toEqual([{ id: 10 }]);
  });

  it('never schedules or prompts without permission', async () => {
    const plugin = fakePlugin('denied');
    const service = createNativeReminderService(plugin);
    await service.sync(fixture(), now);
    expect(plugin.schedule).not.toHaveBeenCalled();
    expect(plugin.requestPermissions).not.toHaveBeenCalled();
    expect(await service.requestPermission()).toBe('denied');
  });

  it('shows task names only after opt-in and updates pending content', async () => {
    const state = fixture();
    const plugin = fakePlugin();
    const service = createNativeReminderService(plugin);
    await service.sync(state, now);
    state.showTaskNames = true;
    await service.sync(state, now);
    expect(desiredNotifications(state, now)[0].body).toBe('Private task');
    state.tasks[0].name = 'Renamed';
    await service.sync(state, now);
    expect(desiredNotifications(state, now)[0].body).toBe('Renamed');
    state.showTaskNames = false;
    await service.sync(state, now);
    expect(desiredNotifications(state, now)[0].body).not.toContain('Renamed');
    expect(plugin.schedule).toHaveBeenCalledTimes(4);
  });

  it('reschedules when a task time changes', async () => {
    const state = fixture();
    const plugin = fakePlugin();
    const service = createNativeReminderService(plugin);
    await service.sync(state, now);
    state.tasks[0].time = '11:00';
    await service.sync(state, now);
    expect(plugin.cancel).toHaveBeenCalled();
    expect(plugin.schedule).toHaveBeenCalledTimes(2);
  });
});
