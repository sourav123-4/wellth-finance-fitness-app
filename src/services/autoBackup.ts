import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File } from 'expo-file-system';
import { getRandomBytes } from 'expo-crypto';
import { Platform } from 'react-native';
import type { HisabState } from '../types';
import { deleteSecret, getSecret, setSecret } from './secureStorage';
import { isLockedBackup, lockBackup, unlockBackup } from './backupCrypto';

/**
 * A weekly backup file in a folder the person picks once (Downloads, or a folder their Drive or
 * another cloud app syncs). Files there survive uninstalling the app, unlike the app's own storage.
 * Holds the same data as "Quick Export"; the lock PIN and API key are left out.
 */
const FOLDER_KEY = 'wellth.autoBackup.folder.v1';
const LAST_KEY = 'wellth.autoBackup.last.v1';
const PREFIX = 'wellth-backup-';
const KEEP = 5;
export const BACKUP_EVERY_MS = 7 * 24 * 60 * 60 * 1000;

const PASSWORD_KEY = 'wellth.autoBackup.password.v1';

export type BackupStatus = { folder: string | null; lastAt: number | null; locked?: boolean };

/** The records a backup holds: everything but the lock PIN and the personal API key. */
export function backupJson(state: HisabState): string {
  const { securityPin: _pin, groqKey: _key, ...exportable } = state as HisabState & { securityPin?: unknown; groqKey?: unknown };
  return JSON.stringify({ ...exportable, backupCreatedAt: new Date().toISOString() }, null, 2);
}

/** Readable name of a picked folder ("Download", "Wellth backups"). */
export function folderLabel(uri: string | null): string | null {
  if (!uri) return null;
  const tail = decodeURIComponent(uri).split(/[/:]/).filter(Boolean).pop() || 'chosen folder';
  return tail === 'primary' ? 'Phone storage' : tail;
}

export async function getBackupStatus(): Promise<BackupStatus> {
  const [folder, last] = await Promise.all([AsyncStorage.getItem(FOLDER_KEY), AsyncStorage.getItem(LAST_KEY)]).catch(() => [null, null]);
  const password = await getSecret(PASSWORD_KEY).catch(() => null);
  return { folder, lastAt: last ? Number(last) || null : null, locked: !!password };
}

/**
 * Sets (or with null, removes) the password that locks backup files from now on. Kept in the
 * phone's secure storage so the weekly backup can lock files by itself.
 */
export async function setBackupPassword(password: string | null): Promise<boolean> {
  if (!password) {
    await deleteSecret(PASSWORD_KEY);
    return true;
  }
  return setSecret(PASSWORD_KEY, password);
}

/** The file's text: locked with the backup password when one is set. */
async function fileText(state: HisabState): Promise<string> {
  const json = backupJson(state);
  const password = await getSecret(PASSWORD_KEY).catch(() => null);
  return password ? lockBackup(json, password, getRandomBytes) : json;
}

export type PickedBackup =
  | { kind: 'plain'; json: string }
  | { kind: 'locked'; open: (password: string) => Promise<string> };

/** Asks for a backup file and reads it. Null when cancelled. Throws when it is not a Wellth backup. */
export async function pickBackupFile(): Promise<PickedBackup | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', 'application/octet-stream'] });
  if (!picked || picked.canceled || !picked.result) return null;
  const text = await picked.result.text();
  const parsed = JSON.parse(text);
  if (isLockedBackup(parsed)) return { kind: 'locked', open: password => unlockBackup(parsed, password) };
  return { kind: 'plain', json: text };
}

/** What a backup holds, for the "replace everything?" question. Throws when it is not a backup. */
export function describeBackup(json: string): { entries: number; createdAt: string | null } {
  const data = JSON.parse(json);
  if (!data || typeof data !== 'object' || !Array.isArray(data.transactions)) throw new Error('Not a Wellth backup');
  return { entries: data.transactions.length, createdAt: typeof data.backupCreatedAt === 'string' ? data.backupCreatedAt : null };
}

/** Whether a backup is due: a folder is set and the last one is a week old (or there is none). */
export const isBackupDue = (status: BackupStatus, now = Date.now()) =>
  !!status.folder && (!status.lastAt || now - status.lastAt >= BACKUP_EVERY_MS);

/** Today's file name; one file a day at most (a second backup the same day replaces it). */
export const backupFileName = (date = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${PREFIX}${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}.json`;
};

async function writeTo(folderUri: string, state: HisabState): Promise<number> {
  const dir = new Directory(folderUri);
  const name = backupFileName();
  const existing = dir.list().filter((e): e is File => e instanceof File && e.name.startsWith(PREFIX));
  existing.find(f => f.name === name)?.delete();
  const file = dir.createFile(name, 'application/json');
  file.write(await fileText(state));
  // Keep the newest few; names sort by date.
  existing
    .filter(f => f.name !== name)
    .sort((a, b) => (a.name < b.name ? 1 : -1))
    .slice(KEEP - 1)
    .forEach(f => {
      try {
        f.delete();
      } catch {
        // A file the person moved or locked: leave it.
      }
    });
  const at = Date.now();
  await AsyncStorage.setItem(LAST_KEY, String(at));
  return at;
}

/** Asks for a folder, then writes the first backup there. Resolves to the new status, or null if cancelled. */
export async function chooseBackupFolder(state: HisabState): Promise<BackupStatus | null> {
  if (Platform.OS !== 'android') throw new Error('Backup folders are only on Android.');
  let dir: Directory;
  try {
    dir = await Directory.pickDirectoryAsync();
  } catch {
    return null; // cancelled
  }
  if (!dir?.uri) return null;
  await AsyncStorage.setItem(FOLDER_KEY, dir.uri);
  await writeTo(dir.uri, state);
  return getBackupStatus();
}

export async function turnOffAutoBackup() {
  await AsyncStorage.multiRemove([FOLDER_KEY, LAST_KEY]);
}

/**
 * Writes a backup when one is due (or always with `force`). Never throws: resolves to the time of
 * the new backup, null when none was due, or an Error when the folder could not be written (it
 * was deleted, or the phone no longer lets the app use it).
 */
export async function backUpToFolder(state: HisabState, force = false): Promise<number | null | Error> {
  try {
    const status = await getBackupStatus();
    if (!status.folder || (!force && !isBackupDue(status))) return null;
    return await writeTo(status.folder, state);
  } catch (err) {
    return err instanceof Error ? err : new Error(String(err));
  }
}
