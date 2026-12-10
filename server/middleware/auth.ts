import type { NextFunction, Request, Response } from 'express';
import { extractSessionToken, hashToken } from '../auth.ts';
import { getDb } from '../db.ts';

export type UserRole = 'user' | 'moderator' | 'admin';

export interface AuthenticatedUser {
  id: string;
  email: string;
  login: string;
  role: UserRole;
  fullName: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
  authToken?: string;
}

function isSameOriginMutationAllowed(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin) {
    return req.headers['x-requested-with'] === 'NostalTV';
  }
  try {
    const parsedOrigin = new URL(origin);
    if (host && parsedOrigin.host === host) {
      return true;
    }
    const appUrl = (process.env.APP_URL || '').trim();
    if (appUrl && !appUrl.includes('MY_APP_URL')) {
      const parsedApp = new URL(appUrl);
      if (parsedOrigin.host === parsedApp.host) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export function resolveAuthenticatedUser(req: Request): { user: AuthenticatedUser; token: string } | null {
  const { token, source } = extractSessionToken(req);
  if (!token) return null;

  if (source === 'cookie' && !isSameOriginMutationAllowed(req)) {
    return null;
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.login, u.role, u.full_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), nowIso);

  if (!row) return null;

  return {
    token,
    user: {
      id: String(row.id),
      email: String(row.email),
      login: String(row.login),
      role: (String(row.role) as UserRole) || 'user',
      fullName: String(row.full_name || ''),
    },
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const resolved = resolveAuthenticatedUser(req);
    if (!resolved) {
      res.status(401).json({ error: 'Sessão expirada ou não autenticada. Faça login para continuar.' });
      return;
    }
    req.authUser = resolved.user;
    req.authToken = resolved.token;
    next();
  } catch {
    res.status(500).json({ error: 'Falha interna ao validar autenticação.' });
  }
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Acesso restrito a administradores da NostalTV.' });
    return;
  }
  next();
}
