// Remembers where a logged-out user was going (e.g. a push link /a/:id or an invite /join/:code).
const KEY = 'saqbol.next';

export function rememberNext(path: string) {
  try {
    if (path.startsWith('/') && !path.startsWith('//')) sessionStorage.setItem(KEY, path);
  } catch {
    /* storage may be blocked — not critical */
  }
}

export function takeNext(fallback: string): string {
  try {
    const p = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return p && p.startsWith('/') && !p.startsWith('//') ? p : fallback;
  } catch {
    return fallback;
  }
}
