import type { FastifyReply, FastifyRequest } from 'fastify';
import { fromNodeHeaders } from 'better-auth/node';
import { auth, type SessionUser } from './auth.js';
import { db } from './db/index.js';

/**
 * X1: rate-limit key for signed-in routes. At a venue the whole room shares one public IP (Wi-Fi NAT),
 * so a per-IP limit on the LLM routes would be shared by the jury and the demo phone. Signed-in users
 * get their own bucket; without a session the IP is the key (the route answers 401 anyway).
 */
export async function userOrIpKey(req: FastifyRequest): Promise<string> {
  const user = await getUser(req).catch(() => null);
  return user ? `u:${user.id}` : `ip:${clientIp(req)}`;
}

/**
 * X1: who goes ahead of the LLM queue: admins and the demo account. The demo account is whoever the
 * admin has attacked from the demo console (origin 'demo'), so there is nothing extra to configure.
 */
export function isPriorityUser(user: SessionUser): boolean {
  if ((user as { role?: string }).role === 'admin') return true;
  return Boolean(db.prepare("SELECT 1 FROM attack_event WHERE user_id=? AND origin='demo' LIMIT 1").get(user.id));
}

/** I5: Caddy sets X-Real-IP from CF-Connecting-IP; only Caddy can reach the API. */
export function clientIp(req: FastifyRequest): string {
  const h = req.headers['x-real-ip'];
  return (Array.isArray(h) ? h[0] : h) || req.ip;
}

export async function getUser(req: FastifyRequest): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  return session?.user ?? null;
}

export async function requireUser(req: FastifyRequest, reply: FastifyReply): Promise<SessionUser | null> {
  const user = await getUser(req);
  if (!user) {
    reply.code(401).send({ error: 'unauthorized' });
    return null;
  }
  return user;
}

export async function requireAdmin(req: FastifyRequest, reply: FastifyReply): Promise<SessionUser | null> {
  const user = await requireUser(req, reply);
  if (!user) return null;
  if ((user as { role?: string }).role !== 'admin') {
    reply.code(403).send({ error: 'forbidden' });
    return null;
  }
  return user;
}
