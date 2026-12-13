import { BACKUP_EVERY_MS, backupFileName, backupJson, folderLabel, isBackupDue } from '../../services/autoBackup';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {} }));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn(), multiRemove: jest.fn() }));

describe('weekly backup file', () => {
  it('leaves the lock PIN and API key out', () => {
    const json = JSON.parse(backupJson({ transactions: [{ id: 't' }], securityPin: 'hash', groqKey: 'gsk_x', currency: '₹' } as any));
    expect(json.securityPin).toBeUndefined();
    expect(json.groqKey).toBeUndefined();
    expect(json.transactions).toEqual([{ id: 't' }]);
    expect(json.backupCreatedAt).toBeTruthy();
  });

  it('is due a week after the last one, only with a folder chosen', () => {
    const now = 1_000_000_000_000;
    expect(isBackupDue({ folder: null, lastAt: null }, now)).toBe(false);
    expect(isBackupDue({ folder: 'content://x', lastAt: null }, now)).toBe(true);
    expect(isBackupDue({ folder: 'content://x', lastAt: now - BACKUP_EVERY_MS + 1000 }, now)).toBe(false);
    expect(isBackupDue({ folder: 'content://x', lastAt: now - BACKUP_EVERY_MS }, now)).toBe(true);
  });

  it('names files by date and folders readably', () => {
    expect(backupFileName(new Date(2026, 11, 3))).toBe('wellth-backup-2026-12-03.json');
    expect(folderLabel('content://com.android.externalstorage.documents/tree/primary%3ADownload')).toBe('Download');
    expect(folderLabel('content://com.android.externalstorage.documents/tree/primary%3A')).toBe('Phone storage');
  });
});
