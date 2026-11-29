import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { startApp } from '../src/controllers/app.mjs';
import { createNativeExportService } from '../src/services/native-export.mjs';
import { createNativeReminderService } from '../src/services/native-reminders.mjs';

const nativeExport = createNativeExportService(Filesystem, Share, Directory.Cache, Encoding.UTF8);
nativeExport.cleanup().catch(() => {});
startApp({
  native: true,
  nativeReminders: createNativeReminderService(LocalNotifications),
  nativeExport,
});
