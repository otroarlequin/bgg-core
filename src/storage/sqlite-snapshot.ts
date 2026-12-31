import { copyFileSync, existsSync, statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

function walPath(dbPath: string): string {
  return `${dbPath}-wal`;
}

function shmPath(dbPath: string): string {
  return `${dbPath}-shm`;
}

function walHasFrames(dbPath: string): boolean {
  const wal = walPath(dbPath);
  return existsSync(wal) && statSync(wal).size > 0;
}

/** Flush WAL into the main DB file so a plain copy of `.db` is complete. */
export function checkpointSqlite(dbPath: string): void {
  if (!existsSync(dbPath)) return;
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  } finally {
    db.close();
  }
}

/**
 * Copy a SQLite database after checkpointing WAL.
 * If TRUNCATE cannot finish (another connection still holds the DB),
 * also copy `-wal`/`-shm` so the destination stays consistent.
 */
export function copySqliteDatabase(srcPath: string, destPath: string): void {
  checkpointSqlite(srcPath);
  copyFileSync(srcPath, destPath);
  if (!walHasFrames(srcPath)) return;
  copyFileSync(walPath(srcPath), walPath(destPath));
  if (existsSync(shmPath(srcPath))) {
    copyFileSync(shmPath(srcPath), shmPath(destPath));
  }
  checkpointSqlite(destPath);
}
