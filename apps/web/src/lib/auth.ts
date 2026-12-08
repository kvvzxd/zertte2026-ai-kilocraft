import { createAuthClient } from 'better-auth/react';
import type { Dict } from '../i18n/ru';

export const authClient = createAuthClient({
  baseURL: window.location.origin,
  basePath: '/api/auth',
});

/** Better Auth error codes → the user's language. */
export function authErrorText(d: Dict, code?: string): string {
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return d.auth.errors.invalid;
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return d.auth.errors.exists;
    case 'PASSWORD_TOO_SHORT':
      return d.auth.errors.short;
    case 'INVALID_EMAIL':
      return d.auth.errors.email;
    case 'TOO_MANY_REQUESTS':
      return d.auth.errors.tooMany;
    default:
      return d.auth.errors.generic;
  }
}
