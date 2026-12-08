import type { FastifyReply, FastifyRequest } from 'fastify';
import { fromNodeHeaders } from 'better-auth/node';
import { auth, type SessionUser } from './auth.js';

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
