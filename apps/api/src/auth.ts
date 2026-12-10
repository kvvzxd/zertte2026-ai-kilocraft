import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { config, trustedOrigins } from './config.js';
import { db } from './db/index.js';

export const auth = betterAuth({
  appName: 'SaqBol',
  baseURL: config.PUBLIC_URL,
  basePath: '/api/auth',
  secret: config.BETTER_AUTH_SECRET,
  database: db,
  trustedOrigins,

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
    // A6: e-mail verification never blocks sign-in (SMTP comes later).
    requireEmailVerification: false,
  },

  // N1/A1: Google only when configured. Scopes stay openid/email/profile.
  socialProviders: config.googleEnabled
    ? {
        google: {
          clientId: config.GOOGLE_CLIENT_ID,
          clientSecret: config.GOOGLE_CLIENT_SECRET,
          prompt: 'select_account',
        },
      }
    : {},

  user: {
    additionalFields: {
      role: { type: 'string', defaultValue: 'user', input: false },
    },
    // A9: users can delete their account; our tables cascade from `user`.
    deleteUser: { enabled: true },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 days — seniors should not be logged out often (A7)
    updateAge: 60 * 60 * 24,
  },

  // Per IP. Sized for a room on one Wi-Fi NAT signing in after the QR slide (X1), still too slow
  // for guessing passwords (min 8 characters).
  rateLimit: {
    enabled: true,
    window: 60,
    max: 200,
    customRules: {
      '/sign-in/email': { window: 60, max: 15 },
      '/sign-up/email': { window: 60, max: 15 },
    },
  },

  advanced: {
    // I5: Caddy overwrites X-Real-IP with the client IP it got from Cloudflare.
    ipAddress: { ipAddressHeaders: ['x-real-ip'] },
    useSecureCookies: config.PUBLIC_URL.startsWith('https://'),
    // A4: Lax, not Strict — Strict breaks the OAuth callback.
    defaultCookieAttributes: { sameSite: 'lax', httpOnly: true },
    cookiePrefix: 'saqbol',
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: {
            ...user,
            role: config.ADMIN_EMAILS.includes(String(user.email).toLowerCase()) ? 'admin' : 'user',
          },
        }),
        after: async (user) => {
          db.prepare('INSERT OR IGNORE INTO profile (user_id) VALUES (?)').run(user.id);
          db.prepare('INSERT OR IGNORE INTO streak (user_id) VALUES (?)').run(user.id);
        },
      },
    },
  },
});

/** Creates/updates Better Auth tables. Runs before our own migrations. */
export async function migrateAuth() {
  const { runMigrations, toBeCreated, toBeAdded } = await getMigrations(auth.options);
  if (toBeCreated.length || toBeAdded.length) {
    await runMigrations();
    console.log(
      `[auth] migrated: ${[...toBeCreated.map((t) => t.table), ...toBeAdded.map((t) => t.table)].join(', ')}`,
    );
  }
}

export type SessionUser = typeof auth.$Infer.Session.user;
