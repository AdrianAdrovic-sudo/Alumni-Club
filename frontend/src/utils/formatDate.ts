/**
 * Centralni helper za formatiranje datuma — uvijek latinica.
 * Koristi "sr-Latn-ME" locale koji garantuje latinično pismo.
 */

const LOCALE = "sr-Latn-ME";

/** "15. 03. 2024." */
export function formatDate(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return "Nije navedeno";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString(LOCALE, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** "15. 03. 2024. 14:30" */
export function formatDateTime(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return "Nije navedeno";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString(LOCALE, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "14:30" */
export function formatTime(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "15. mart 2024." — sa punim nazivom mjeseca */
export function formatDateLong(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return "Nije navedeno";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** "15. mart 2024. 14:30" — sa punim nazivom mjeseca i vremenom */
export function formatDateTimeLong(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return "Nije navedeno";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString(LOCALE, {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
