import { LocalNotifications } from '@capacitor/local-notifications';
import { startApp } from '../src/controllers/app.mjs';
import { createNativeReminderService } from '../src/services/native-reminders.mjs';

startApp({ native: true, nativeReminders: createNativeReminderService(LocalNotifications) });
