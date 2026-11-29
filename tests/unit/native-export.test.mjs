import { describe, expect, it, vi } from 'vitest';
import { createNativeExportService } from '../../src/services/native-export.mjs';

function fixture() {
  const filesystem = {
    readdir: vi.fn(async () => ({
      files: [{ name: 'tres-pilares-backup.json' }, { name: 'unrelated.txt' }],
    })),
    deleteFile: vi.fn(async () => {}),
    writeFile: vi.fn(async () => ({ uri: 'file:///cache/cme-export/tres-pilares-backup.json' })),
  };
  const share = { share: vi.fn(async () => ({})) };
  return {
    filesystem,
    share,
    service: createNativeExportService(filesystem, share, 'CACHE', 'utf8'),
  };
}

describe('native file export', () => {
  it('shares a private cache file and only cleans owned exports', async () => {
    const { filesystem, share, service } = fixture();
    await service.exportFile('tres-pilares-backup.json', '{"version":1}');
    expect(filesystem.deleteFile).toHaveBeenCalledTimes(1);
    expect(filesystem.writeFile).toHaveBeenCalledWith({
      path: 'cme-export/tres-pilares-backup.json',
      data: '{"version":1}',
      directory: 'CACHE',
      encoding: 'utf8',
      recursive: true,
    });
    expect(share.share).toHaveBeenCalledWith({
      title: 'Exportar arquivo CME',
      files: ['file:///cache/cme-export/tres-pilares-backup.json'],
    });
  });

  it('rejects unexpected paths and does not share after write failure', async () => {
    const { filesystem, share, service } = fixture();
    await expect(service.exportFile('../outside.json', '{}')).rejects.toThrow();
    filesystem.writeFile.mockRejectedValueOnce(new Error('Write failure'));
    await expect(service.exportFile('tres-pilares-backup.json', '{}')).rejects.toThrow();
    expect(share.share).not.toHaveBeenCalled();
  });
});
