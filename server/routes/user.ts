import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';
import {
  UPLOAD_DIR,
  getDb,
  serializeContribution,
  serializeRetroItem,
  serializeUser,
} from '../db.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { asNonEmptyString, asOptionalString, sanitizeSlug, validateSafeMediaOrLinkUrl } from '../validation.ts';

export const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get('/profile', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }

  try {
    const db = getDb();
    const profileRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser.id);
    if (!profileRow) {
      res.status(404).json({ error: 'Perfil não encontrado.' });
      return;
    }

    const submissions = db
      .prepare(
        `SELECT id, owner_login, slug, title, category, status, stars_count, created_at
         FROM retromemorial_items
         WHERE author_id = ?
         ORDER BY created_at DESC`,
      )
      .all(req.authUser.id);

    const contributions = db
      .prepare(
        `SELECT id, item_id, commit_hash, change_type, summary, status, created_at
         FROM retromemorial_contributions
         WHERE contributor_id = ?
         ORDER BY created_at DESC`,
      )
      .all(req.authUser.id);

    res.json({
      profile: serializeUser(profileRow),
      submissions,
      contributions,
    });
  } catch {
    res.status(500).json({ error: 'Erro ao consultar dados do perfil.' });
  }
});

userRouter.patch('/profile', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }

  const allowedQualities = ['auto', '1080p', '720p', '480p'];
  const fullName = asOptionalString(req.body?.full_name, 120);
  const bio = asOptionalString(req.body?.bio, 600);
  const preferredQuality = allowedQualities.includes(req.body?.preferred_quality)
    ? req.body.preferred_quality
    : 'auto';
  const notificationsEnabled = typeof req.body?.notifications_enabled === 'boolean'
    ? (req.body.notifications_enabled ? 1 : 0)
    : 1;
  const now = new Date().toISOString();

  try {
    const db = getDb();
    db.prepare(
      `UPDATE users
       SET full_name = ?, bio = ?, preferred_quality = ?, notifications_enabled = ?, updated_at = ?
       WHERE id = ?`,
    ).run(fullName, bio, preferredQuality, notificationsEnabled, now, req.authUser.id);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser.id);
    res.json({ profile: updated ? serializeUser(updated) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao salvar preferências do perfil.' });
  }
});

userRouter.post(
  '/retromemorial/upload',
  express.raw({ type: '*/*', limit: '25mb' }),
  (req: AuthenticatedRequest, res) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Autenticação necessária.' });
      return;
    }

    const body = req.body;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      res.status(400).json({ error: 'Nenhum arquivo enviado.' });
      return;
    }

    const rawHeaderName = req.headers['x-file-name'];
    const decodedName = typeof rawHeaderName === 'string'
      ? decodeURIComponent(rawHeaderName)
      : 'arquivo.bin';
    const ext = path.extname(decodedName).toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 12);
    const base = sanitizeSlug(path.basename(decodedName, path.extname(decodedName))).slice(0, 40) || 'arquivo';
    const storedName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${base}${ext}`;

    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const resolvedTarget = path.resolve(UPLOAD_DIR, storedName);
    if (!resolvedTarget.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Caminho de arquivo inválido.' });
      return;
    }

    try {
      fs.writeFileSync(resolvedTarget, body);
      const checksumSha256 = crypto.createHash('sha256').update(body).digest('hex');
      const mimeType = typeof req.headers['content-type'] === 'string'
        ? req.headers['content-type'].slice(0, 120)
        : 'application/octet-stream';

      res.status(201).json({
        storage_path: storedName,
        file_url: `/uploads/retromemorial/${storedName}`,
        file_size_bytes: body.length,
        mime_type: mimeType,
        checksum_sha256: checksumSha256,
      });
    } catch {
      res.status(500).json({ error: 'Erro ao salvar arquivo no armazenamento da NostalTV.' });
    }
  },
);

userRouter.post('/retromemorial', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }

  const title = asNonEmptyString(req.body?.title, 180);
  const allowedCategories = ['musica', 'livro', 'arquivo', 'video', 'documento', 'software'];
  const category = allowedCategories.includes(req.body?.category) ? req.body.category : null;
  const description = asNonEmptyString(req.body?.description, 3000);
  const readmeContent = asOptionalString(req.body?.readme_content, 10000);
  const origin = asOptionalString(req.body?.origin, 160);
  const license = asOptionalString(req.body?.license, 160) || 'Domínio Público / Preservação';
  const visibility = req.body?.visibility === 'private' ? 'private' : 'public';
  const eraYearRaw = req.body?.era_year;
  const eraYear = typeof eraYearRaw === 'number' && eraYearRaw >= 1800 && eraYearRaw <= 2100 ? Math.floor(eraYearRaw) : null;
  const urlCheck = validateSafeMediaOrLinkUrl(req.body?.file_url);

  if (!title || !category || !description) {
    res.status(400).json({ error: 'Título, categoria e descrição são obrigatórios.' });
    return;
  }
  if (!urlCheck.valid) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }

  const itemId = crypto.randomUUID();
  const contribId = crypto.randomUUID();
  const uniqueSuffix = crypto.randomBytes(2).toString('hex');
  const slug = `${sanitizeSlug(title) || 'repositorio'}-${uniqueSuffix}`;
  const commitHash = crypto.randomBytes(4).toString('hex');
  const now = new Date().toISOString();

  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO retromemorial_items (
        id, owner_login, title, slug, category, era_year, origin, description,
        readme_content, license, visibility, storage_path, file_url, file_size_bytes,
        mime_type, checksum_sha256, stars_count, status, moderation_notes, author_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending', '', ?, ?, ?)`,
    ).run(
      itemId,
      req.authUser.login,
      title,
      slug,
      category,
      eraYear,
      origin,
      description,
      readmeContent || description,
      license,
      visibility,
      asOptionalString(req.body?.storage_path, 400) || null,
      urlCheck.value,
      typeof req.body?.file_size_bytes === 'number' ? req.body.file_size_bytes : null,
      asOptionalString(req.body?.mime_type, 120) || null,
      asOptionalString(req.body?.checksum_sha256, 128) || null,
      req.authUser.id,
      now,
      now,
    );

    db.prepare(
      `INSERT INTO retromemorial_contributions (
        id, item_id, contributor_id, commit_hash, change_type, summary, payload_json, status, created_at
      ) VALUES (?, ?, ?, ?, 'create', ?, ?, 'pending', ?)`,
    ).run(
      contribId,
      itemId,
      req.authUser.id,
      commitHash,
      `Criação inicial do repositório: ${title}`,
      JSON.stringify({ category, era_year: eraYear, license }),
      now,
    );

    const inserted = db.prepare('SELECT * FROM retromemorial_items WHERE id = ?').get(itemId);
    res.status(201).json({ item: inserted ? serializeRetroItem(inserted) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao enviar repositório para preservação.' });
  }
});

userRouter.post('/retromemorial/:id/contributions', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }

  const allowedTypes = ['metadata_edit', 'restoration', 'transcription'];
  const changeType = allowedTypes.includes(req.body?.change_type) ? req.body.change_type : 'metadata_edit';
  const summary = asNonEmptyString(req.body?.summary, 280);
  const notes = asOptionalString(req.body?.notes, 2000);
  const proposedUrl = validateSafeMediaOrLinkUrl(req.body?.proposed_file_url);

  if (!summary) {
    res.status(400).json({ error: 'Resumo da contribuição é obrigatório.' });
    return;
  }
  if (!proposedUrl.valid) {
    res.status(400).json({ error: proposedUrl.error });
    return;
  }

  try {
    const db = getDb();
    const targetItem = db
      .prepare('SELECT id, status FROM retromemorial_items WHERE id = ?')
      .get(req.params.id);

    if (!targetItem || targetItem.status !== 'approved') {
      res.status(404).json({ error: 'Repositório não encontrado para contribuição.' });
      return;
    }

    const contribId = crypto.randomUUID();
    const commitHash = crypto.randomBytes(4).toString('hex');
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO retromemorial_contributions (
        id, item_id, contributor_id, commit_hash, change_type, summary, payload_json, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    ).run(
      contribId,
      String(targetItem.id),
      req.authUser.id,
      commitHash,
      changeType,
      summary,
      JSON.stringify({ notes, proposed_file_url: proposedUrl.value }),
      now,
    );

    const inserted = db.prepare('SELECT * FROM retromemorial_contributions WHERE id = ?').get(contribId);
    res.status(201).json({ contribution: inserted ? serializeContribution(inserted) : null });
  } catch {
    res.status(500).json({ error: 'Erro ao enviar contribuição colaborativa.' });
  }
});

userRouter.post('/retromemorial/:id/star', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  try {
    const db = getDb();
    const existing = db
      .prepare('SELECT item_id FROM retromemorial_stars WHERE item_id = ? AND user_id = ?')
      .get(req.params.id, req.authUser.id);

    if (existing) {
      db.prepare('DELETE FROM retromemorial_stars WHERE item_id = ? AND user_id = ?').run(
        req.params.id,
        req.authUser.id,
      );
    } else {
      db.prepare('INSERT INTO retromemorial_stars (item_id, user_id, created_at) VALUES (?, ?, ?)').run(
        req.params.id,
        req.authUser.id,
        new Date().toISOString(),
      );
    }

    const countRow = db
      .prepare('SELECT COUNT(*) as count FROM retromemorial_stars WHERE item_id = ?')
      .get(req.params.id);
    const count = Number(countRow?.count || 0);

    db.prepare('UPDATE retromemorial_items SET stars_count = ? WHERE id = ?').run(count, req.params.id);

    res.json({ starred: !existing, stars_count: count });
  } catch {
    res.status(500).json({ error: 'Não foi possível atualizar estrela.' });
  }
});

userRouter.post('/retromemorial/:id/report', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  const reason = asNonEmptyString(req.body?.reason, 180);
  const details = asOptionalString(req.body?.details, 1500);
  if (!reason) {
    res.status(400).json({ error: 'Informe o motivo da denúncia.' });
    return;
  }

  try {
    const db = getDb();
    const reportId = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO retromemorial_reports (id, item_id, reporter_id, reason, details, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`,
    ).run(reportId, req.params.id, req.authUser.id, reason, details, now);

    const inserted = db.prepare('SELECT * FROM retromemorial_reports WHERE id = ?').get(reportId);
    res.status(201).json({ report: inserted });
  } catch {
    res.status(500).json({ error: 'Falha ao enviar denúncia.' });
  }
});
