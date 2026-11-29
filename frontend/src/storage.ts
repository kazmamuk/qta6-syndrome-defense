// Browser storage that may be unavailable (private mode, blocked site data): every access goes through here and never throws.
export function safeStorage(): Storage | null {
  try {
    const s = window.localStorage;
    s.getItem("qta6.probe"); // may throw SecurityError
    return s;
  } catch {
    return null;
  }
}
