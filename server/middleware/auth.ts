import type { NextFunction, Request, Response } from 'express';
import { getSupabaseAdmin, isSupabaseServerConfigured } from '../supabaseAdmin.ts';

export type UserRole = 'user' | 'moderator' | 'admin';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

function getConfiguredAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!isSupabaseServerConfigured()) {
    res.status(503).json({
      error: 'Integração com Supabase não configurada no servidor.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token de autenticação ausente.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de autenticação inválido.' });
    return;
  }

  const adminClient = getSupabaseAdmin();
  if (!adminClient) {
    res.status(503).json({ error: 'Cliente administrativo Supabase indisponível.' });
    return;
  }

  try {
    const { data, error } = await adminClient.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Sessão expirada ou inválida.' });
      return;
    }

    const email = (data.user.email || '').toLowerCase();
    const { data: existingProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError) {
      res.status(500).json({ error: 'Erro ao verificar permissões do usuário.' });
      return;
    }

    let role: UserRole = 'user';
    let fullName = typeof data.user.user_metadata?.full_name === 'string' ? data.user.user_metadata.full_name : '';

    if (existingProfile) {
      role = (existingProfile.role as UserRole) || 'user';
      fullName = existingProfile.full_name || fullName;
    } else {
      const adminEmails = getConfiguredAdminEmails();
      const initialRole: UserRole = adminEmails.includes(email) ? 'admin' : 'user';
      const { error: insertError } = await adminClient.from('profiles').insert({
        id: data.user.id,
        email: data.user.email || '',
        full_name: fullName,
        role: initialRole,
      });
      if (!insertError) {
        role = initialRole;
      }
    }

    req.authUser = {
      id: data.user.id,
      email: data.user.email || '',
      role,
      fullName,
    };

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
