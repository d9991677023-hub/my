export const LAST_BACKUP_AT_STORAGE_KEY = 'pocket-scanner:last-backup-at';
export const BACKUP_REMINDER_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export function loadLastBackupAt(): number | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(LAST_BACKUP_AT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLastBackupAt(timestamp: number = Date.now()): number {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        LAST_BACKUP_AT_STORAGE_KEY,
        String(timestamp),
      );
    } catch {
      // Ignore storage restrictions
    }
  }
  return timestamp;
}

export function isBackupOverdue(
  lastBackupAt: number | null,
  now: number = Date.now(),
): boolean {
  if (lastBackupAt === null) {
    return true;
  }
  return now - lastBackupAt >= BACKUP_REMINDER_INTERVAL_MS;
}
