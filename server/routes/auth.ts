import crypto from 'node:crypto';
import { Router } from 'express';
import {
  clearSessionCookie,
  createSessionForUser,
  deriveUniqueLogin,
  extractSessionToken,
  hashPassword,
  isPasscodeConfigured,
  needsFirstRunAdminSetup,
  revokeSessionToken,
  setSessionCookie,
  verifyAdminPasscode,
  verifyPassword,
} from '../auth.ts';
import { getDb, serializeUser } from '../db.ts';
import { type AuthenticatedRequest, requireAuth, resolveAuthenticatedUser } from '../middleware/auth.ts';
import { asNonEmptyString, asOptionalString } from '../validation.ts';

export const authRouter = Router();

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180) {
    return null;
  }
  return email;
}

authRouter.get('/session', (req, res) => {
  const db = getDb();
  const resolved = resolveAuthenticatedUser(req);
  const setupNeeded = needsFirstRunAdminSetup();
  const passcodeEnabled = isPasscodeConfigured();

  if (!resolved) {
    res.json({
      authenticated: false,
      user: null,
      needsAdminSetup: setupNeeded,
      passcodeConfigured: passcodeEnabled,
    });
    return;
  }

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(resolved.user.id);
  if (!row) {
    res.json({
      authenticated: false,
      user: null,
      needsAdminSetup: setupNeeded,
      passcodeConfigured: passcodeEnabled,
    });
    return;
  }

  res.json({
    authenticated: true,
    user: serializeUser(row),
    needsAdminSetup: setupNeeded,
    passcodeConfigured: passcodeEnabled,
  });
});

authRouter.post('/register', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const fullName = asOptionalString(req.body?.full_name, 120);

  if (!email) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'A senha deve ter entre 6 e 128 caracteres.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'Este e-mail já está cadastrado.' });
    return;
  }

  const id = crypto.randomUUID();
  const login = deriveUniqueLogin(email, id);
  const now = new Date().toISOString();
  const passwordHash = hashPassword(password);

  db.prepare(
    `INSERT INTO users (id, email, login, password_hash, full_name, role, preferred_quality, notifications_enabled, bio, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'user', 'auto', 1, '', ?, ?)`,
  ).run(id, email, login, passwordHash, fullName || email.split('@')[0], now, now);

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const { token } = createSessionForUser(id);
  setSessionCookie(req, res, token);

  res.status(201).json({
    token,
    user: row ? serializeUser(row) : null,
  });
});

authRouter.post('/login', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Informe e-mail e senha.' });
    return;
  }

  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!row || !verifyPassword(password, String(row.password_hash || ''))) {
    res.status(401).json({ error: 'E-mail ou senha inválidos.' });
    return;
  }

  const user = serializeUser(row);
  const { token } = createSessionForUser(user.id);
  setSessionCookie(req, res, token);

  res.json({ token, user });
});

authRouter.post('/claim-admin', (req, res) => {
  if (isPasscodeConfigured()) {
    res.status(403).json({ error: 'Configuração inicial desabilitada quando ADMIN_PASSCODE está definido.' });
    return;
  }

  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const fullName = asNonEmptyString(req.body?.full_name, 120) || 'Administrador NostalTV';

  if (!email) {
    res.status(400).json({ error: 'Informe um e-mail válido para a conta administrativa.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'A senha administrativa deve ter no mínimo 8 caracteres.' });
    return;
  }

  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const adminCheck = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get();
    if (Number(adminCheck?.count || 0) > 0) {
      db.exec('ROLLBACK');
      res.status(403).json({ error: 'A conta administrativa inicial já foi configurada.' });
      return;
    }

    const now = new Date().toISOString();
    const existingUser = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

    let userId: string;
    if (existingUser) {
      if (!verifyPassword(password, String(existingUser.password_hash || ''))) {
        db.exec('ROLLBACK');
        res.status(401).json({ error: 'Esta conta já existe. Informe a senha correta da conta para promovê-la.' });
        return;
      }
      userId = String(existingUser.id);
      db.prepare("UPDATE users SET role = 'admin', full_name = ?, updated_at = ? WHERE id = ?").run(
        fullName,
        now,
        userId,
      );
    } else {
      userId = crypto.randomUUID();
      const login = deriveUniqueLogin(email, userId);
      const passwordHash = hashPassword(password);
      db.prepare(
        `INSERT INTO users (id, email, login, password_hash, full_name, role, preferred_quality, notifications_enabled, bio, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'admin', 'auto', 1, '', ?, ?)`,
      ).run(userId, email, login, passwordHash, fullName, now, now);
    }

    db.exec('COMMIT');

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const { token } = createSessionForUser(userId);
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      user: updated ? serializeUser(updated) : null,
      needsAdminSetup: false,
    });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    res.status(500).json({ error: 'Falha ao configurar conta administrativa inicial.' });
  }
});

authRouter.post('/admin-passcode', (req, res) => {
  if (!isPasscodeConfigured()) {
    res.status(404).json({ error: 'Autenticação por código administrativo não está ativa neste servidor.' });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const email = normalizeEmail(req.body?.email) || 'admin@nostaltv.local';

  if (!passcode || !verifyAdminPasscode(passcode)) {
    res.status(401).json({ error: 'Código de acesso administrativo inválido.' });
    return;
  }

  const db = getDb();
  const now = new Date().toISOString();
  let row = db.prepare("SELECT * FROM users WHERE email = ? OR role = 'admin' ORDER BY created_at ASC LIMIT 1").get(email);

  if (!row) {
    const id = crypto.randomUUID();
    const login = deriveUniqueLogin(email, id);
    const randomHash = hashPassword(crypto.randomBytes(24).toString('hex'));
    db.prepare(
      `INSERT INTO users (id, email, login, password_hash, full_name, role, preferred_quality, notifications_enabled, bio, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'Administrador NostalTV', 'admin', 'auto', 1, '', ?, ?)`,
    ).run(id, email, login, randomHash, now, now);
    row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  }

  if (!row) {
    res.status(500).json({ error: 'Erro ao iniciar sessão administrativa.' });
    return;
  }

  const user = serializeUser(row);
  const { token } = createSessionForUser(user.id);
  setSessionCookie(req, res, token);

  res.json({ token, user });
});

authRouter.post('/logout', (req, res) => {
  const { token } = extractSessionToken(req);
  if (token) {
    revokeSessionToken(token);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.post('/reset-password', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.authUser) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }

  const currentPassword = typeof req.body?.current_password === 'string' ? req.body.current_password : '';
  const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  if (newPassword.length < 6 || newPassword.length > 128) {
    res.status(400).json({ error: 'A nova senha deve ter entre 6 e 128 caracteres.' });
    return;
  }

  const db = getDb();
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.authUser.id);
  if (!row) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  if (currentPassword && !verifyPassword(currentPassword, String(row.password_hash || ''))) {
    res.status(401).json({ error: 'Senha atual incorreta.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(newPassword),
    new Date().toISOString(),
    req.authUser.id,
  );

  res.json({ ok: true });
});
