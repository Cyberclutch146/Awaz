// What the phone remembers. One small database in the app's own private folder; nothing here is ever sent.
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

const open = (): SQLiteDatabase | null => {
  try {
    const db = openDatabaseSync('awaz.db');
    db.execSync(`
      PRAGMA journal_mode = WAL;
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS phrase (id TEXT PRIMARY KEY, spread REAL NOT NULL, weak INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS take (n INTEGER PRIMARY KEY, phrase TEXT NOT NULL, sound BLOB NOT NULL, noise BLOB NOT NULL);
    `);
    return db;
  } catch {
    // A full or broken disk must not keep anyone from the SOS button: the app then works, and forgets.
    return null;
  }
};
export const db = open();

const quietly = <T>(work: (d: SQLiteDatabase) => T): T | null => {
  if (!db) return null;
  try {
    return work(db);
  } catch {
    return null;
  }
};

export const load = <T>(key: string): T | null =>
  quietly((d) => {
    const [row] = d.getAllSync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
    return row ? (JSON.parse(row.value) as T) : null;
  });
export const save = (key: string, value: unknown) =>
  quietly((d) => d.runSync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, JSON.stringify(value)));
export const forget = (key: string) => quietly((d) => d.runSync('DELETE FROM kv WHERE key = ?', key));

type TakeRow = { phrase: string; sound: Uint8Array; noise: Uint8Array };
export const takeRows = () => quietly((d) => d.getAllSync<TakeRow>('SELECT phrase, sound, noise FROM take ORDER BY n')) ?? [];
export const phraseRows = () =>
  quietly((d) => d.getAllSync<{ id: string; spread: number; weak: number }>('SELECT id, spread, weak FROM phrase')) ?? [];

/** Writes one phrase as it now is. */
export const savePhrase = (id: string, spread: number, weak: boolean, takes: { sound: Uint8Array; noise: Uint8Array }[]) =>
  quietly((d) =>
    d.withTransactionSync(() => {
      d.runSync('DELETE FROM take WHERE phrase = ?', id);
      for (const t of takes) d.runSync('INSERT INTO take (phrase, sound, noise) VALUES (?, ?, ?)', id, t.sound, t.noise);
      if (takes.length) d.runSync('INSERT OR REPLACE INTO phrase (id, spread, weak) VALUES (?, ?, ?)', id, spread, weak ? 1 : 0);
      else d.runSync('DELETE FROM phrase WHERE id = ?', id);
    }),
  );

/** The last step empties the log beside the database, which would otherwise still hold what was deleted. */
export const eraseAll = () => quietly((d) => d.execSync('DELETE FROM kv; DELETE FROM take; DELETE FROM phrase; VACUUM; PRAGMA wal_checkpoint(TRUNCATE);'));
