const SESSION_KEY = "little-something-visitor";
const CELEBRATED_KEY = "little-something-2027-celebrated";

let fallbackSession: string | null = null;

function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The same id on every refresh, so one browser is counted once. */
export function visitorSession(): string {
  try {
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved) return saved;
    const id = newId();
    localStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    // Storage blocked: still stable for this page.
    fallbackSession ??= newId();
    return fallbackSession;
  }
}

export function hasCelebrated(): boolean {
  try {
    return localStorage.getItem(CELEBRATED_KEY) === "yes";
  } catch {
    return false;
  }
}

export function markCelebrated() {
  try {
    localStorage.setItem(CELEBRATED_KEY, "yes");
  } catch {
    // Storage blocked: the timestamp alone still prevents a second show.
  }
}
