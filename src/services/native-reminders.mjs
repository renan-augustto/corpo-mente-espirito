import { planNativeReminders } from './native-reminder-plan.mjs';

const firstId = 1000000000;
const idSpace = 1000000000;

function notificationId(value) {
  let hash = 2166136261;
  for (const c of value) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return firstId + ((hash >>> 0) % idSpace);
}

export function desiredNotifications(state, now = new Date()) {
  const used = new Set();
  return planNativeReminders(state, now).map(({ key, at }) => {
    const [, taskId] = JSON.parse(key);
    const task = state.tasks.find((item) => item.id === taskId);
    const body =
      state.showTaskNames && task
        ? task.name
        : 'Você tem uma atividade planejada. Abra o aplicativo para conferir.';
    let id = notificationId(key + ':' + at + ':' + body);
    while (used.has(id)) id = firstId + ((id - firstId + 1) % idSpace);
    used.add(id);
    return {
      id,
      title: 'Corpo, Mente & Espírito',
      body,
      schedule: { at: new Date(at) },
    };
  });
}

// Inject the plugin to keep the web bundle independent and allow deterministic tests.
export function createNativeReminderService(plugin) {
  let queue = Promise.resolve();
  async function reconcile(desired) {
    const permission = await plugin.checkPermissions();
    const pending = (await plugin.getPending()).notifications;
    const target = permission.display === 'granted' ? desired : [];
    const wanted = new Set(target.map((item) => item.id));
    const owned = pending.filter((item) => item.id >= firstId && item.id < firstId + idSpace);
    const stale = owned.filter((item) => !wanted.has(item.id)).map(({ id }) => ({ id }));
    if (stale.length) await plugin.cancel({ notifications: stale });
    const existing = new Set(owned.map((item) => item.id));
    const missing = target.filter((item) => !existing.has(item.id));
    if (missing.length) await plugin.schedule({ notifications: missing });
    return permission.display;
  }
  return {
    requestPermission: async () => (await plugin.requestPermissions()).display,
    sync(state, now = new Date()) {
      const desired = desiredNotifications(state, now);
      const next = queue.catch(() => {}).then(() => reconcile(desired));
      queue = next;
      return next;
    },
  };
}
