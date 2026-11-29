// Keep exports in a private, dedicated cache directory until the next app opening/export.
// The recipient chosen by the user may retain its own copy.
const folder = 'cme-export';
const allowed = new Set([
  'tres-pilares-backup.json',
  'tres-pilares-backup-recuperacao.json',
  'rotina-30-dias.ics',
]);

export function createNativeExportService(filesystem, share, directory, encoding) {
  let queue = Promise.resolve();
  function enqueue(operation) {
    const next = queue.catch(() => {}).then(operation);
    queue = next;
    return next;
  }
  async function cleanup() {
    let entries;
    try {
      entries = (await filesystem.readdir({ path: folder, directory })).files;
    } catch {
      // The directory does not exist on first use. Write errors remain visible.
      return;
    }
    for (const entry of entries) {
      if (allowed.has(entry.name)) {
        await filesystem.deleteFile({ path: folder + '/' + entry.name, directory });
      }
    }
  }
  return {
    cleanup: () => enqueue(cleanup),
    exportFile(name, data) {
      if (!allowed.has(name) || typeof data !== 'string') {
        return Promise.reject(new Error('Arquivo de exportação inválido.'));
      }
      return enqueue(async () => {
        await cleanup();
        const { uri } = await filesystem.writeFile({
          path: folder + '/' + name,
          data,
          directory,
          encoding,
          recursive: true,
        });
        await share.share({ title: 'Exportar arquivo CME', files: [uri] });
      });
    },
  };
}
