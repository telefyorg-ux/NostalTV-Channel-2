import crypto from 'node:crypto';
import { Router } from 'express';
import {
  getDb,
  serializeAlert,
  serializeChannel,
  serializeContribution,
  serializeIntegration,
  serializeLiveStream,
  serializeNews,
  serializeReport,
  serializeRetroItem,
  serializeUser,
} from '../db.ts';
import { type AuthenticatedRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';
import {
  asNonEmptyString,
  asOptionalString,
  sanitizeSlug,
  validateExternalIntegrationEndpoint,
  validateSafeMediaOrLinkUrl,
} from '../validation.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth);
adminRouter.use(requireAdmin);

adminRouter.get('/stats', (_req, res) => {
  try {
    const db = getDb();
    const countQuery = (sql: string) => Number(db.prepare(sql).get()?.count || 0);

    res.json({
      stats: {
        totalUsers: countQuery('SELECT COUNT(*) as count FROM users'),
        totalChannels: countQuery('SELECT COUNT(*) as count FROM channels'),
        liveChannels: countQuery('SELECT COUNT(*) as count FROM channels WHERE is_live = 1'),
        activeAlerts: countQuery('SELECT COUNT(*) as count FROM alerts WHERE is_active = 1'),
        publishedNews: countQuery('SELECT COUNT(*) as count FROM news_items WHERE is_published = 1'),
        approvedMemorialItems: countQuery("SELECT COUNT(*) as count FROM retromemorial_items WHERE status = 'approved'"),
        pendingModeration:
          countQuery("SELECT COUNT(*) as count FROM retromemorial_items WHERE status = 'pending'") +
          countQuery("SELECT COUNT(*) as count FROM retromemorial_contributions WHERE status = 'pending'"),
        openReports: countQuery("SELECT COUNT(*) as count FROM retromemorial_reports WHERE status = 'open'"),
      },
    });
  } catch {
    res.status(500).json({ error: 'Erro ao calcular estatísticas administrativas.' });
  }
});

// Transmissão Ao Vivo Principal (Home)
adminRouter.get('/live', (_req, res) => {
  try {
    const db = getDb();
    const row = db.prepare('SELECT * FROM live_streams ORDER BY updated_at DESC LIMIT 1').get();
    res.json({ liveStream: row ? serializeLiveStream(row) : null });
  } catch {
    res.status(500).json({ error: 'Erro ao carregar configuração da transmissão ao vivo.' });
  }
});

adminRouter.put('/live', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  const title = asNonEmptyString(req.body?.title, 180);
  const description = asOptionalString(req.body?.description, 1000);
  const streamCheck = validateSafeMediaOrLinkUrl(req.body?.stream_url);
  const posterCheck = validateSafeMediaOrLinkUrl(req.body?.poster_url);

  if (!title) {
    res.status(400).json({ error: 'Título da transmissão ao vivo é obrigatório.' });
    return;
  }
  if (!streamCheck.valid || !posterCheck.valid) {
    res.status(400).json({ error: streamCheck.error || posterCheck.error });
    return;
  }

  try {
    const db = getDb();
    const existing = db.prepare('SELECT id FROM live_streams LIMIT 1').get();
    const now = new Date().toISOString();
    const active = Boolean(req.body?.active && streamCheck.value) ? 1 : 0;
    const chatEnabled = Boolean(req.body?.chat_enabled) ? 1 : 0;

    let id: string;
    if (existing) {
      id = String(existing.id);
      db.prepare(
        `UPDATE live_streams
         SET title = ?, description = ?, stream_url = ?, poster_url = ?, active = ?, chat_enabled = ?, updated_by = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        title,
        description,
        streamCheck.value,
        posterCheck.value,
        active,
        chatEnabled,
        req.authUser.id,
        now,
        id,
      );
    } else {
      id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO live_streams (id, title, description, stream_url, poster_url, active, chat_enabled, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        title,
        description,
        streamCheck.value,
        posterCheck.value,
        active,
        chatEnabled,
        req.authUser.id,
        now,
        now,
      );
    }

    const updated = db.prepare('SELECT * FROM live_streams WHERE id = ?').get(id);
    res.json({ liveStream: updated ? serializeLiveStream(updated) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao salvar transmissão ao vivo.' });
  }
});

// Users
adminRouter.get('/users', (_req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
    res.json({ users: rows.map(serializeUser) });
  } catch {
    res.status(500).json({ error: 'Falha ao consultar usuários.' });
  }
});

adminRouter.patch('/users/:id/role', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  const allowedRoles = ['user', 'moderator', 'admin'];
  const role = allowedRoles.includes(req.body?.role) ? req.body.role : null;
  if (!role) {
    res.status(400).json({ error: 'Nível de permissão inválido.' });
    return;
  }

  if (req.params.id === req.authUser.id && role !== 'admin') {
    res.status(400).json({ error: 'Não é permitido remover seu próprio acesso administrativo.' });
    return;
  }

  try {
    const db = getDb();
    const now = new Date().toISOString();
    const result = db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(
      role,
      now,
      req.params.id,
    );
    if (Number(result.changes) === 0) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    res.json({ user: updated ? serializeUser(updated) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao atualizar papel do usuário.' });
  }
});

// Channels & Transmissions
adminRouter.post('/channels', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  const name = asNonEmptyString(req.body?.name, 120);
  const channelNumber = Number(req.body?.channel_number);
  const category = asOptionalString(req.body?.category, 80) || 'Canais Abertos';
  const description = asOptionalString(req.body?.description, 1000);
  const streamCheck = validateSafeMediaOrLinkUrl(req.body?.stream_url);
  const posterCheck = validateSafeMediaOrLinkUrl(req.body?.poster_url);

  if (!name || !Number.isInteger(channelNumber) || channelNumber < 1 || channelNumber > 9999) {
    res.status(400).json({ error: 'Nome e número inteiro válido (1–9999) são obrigatórios.' });
    return;
  }
  if (!streamCheck.valid || !posterCheck.valid) {
    res.status(400).json({ error: streamCheck.error || posterCheck.error });
    return;
  }

  const id = crypto.randomUUID();
  const slug = sanitizeSlug(`${channelNumber}-${name}`) || `canal-${channelNumber}`;
  const now = new Date().toISOString();
  const isLive = Boolean(req.body?.is_live && streamCheck.value) ? 1 : 0;
  const isFeatured = Boolean(req.body?.is_featured) ? 1 : 0;

  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO channels (
        id, channel_number, name, slug, category, description, stream_url, poster_url,
        is_live, is_featured, active, sort_order, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)`,
    ).run(
      id,
      channelNumber,
      name,
      slug,
      category,
      description,
      streamCheck.value,
      posterCheck.value,
      isLive,
      isFeatured,
      req.authUser.id,
      now,
      now,
    );

    const inserted = db.prepare('SELECT * FROM channels WHERE id = ?').get(id);
    res.status(201).json({ channel: inserted ? serializeChannel(inserted) : null });
  } catch {
    res.status(400).json({ error: 'Não foi possível criar o canal. Verifique se o número já está em uso.' });
  }
});

adminRouter.patch('/channels/:id', (req, res) => {
  const streamCheck = validateSafeMediaOrLinkUrl(req.body?.stream_url);
  const posterCheck = validateSafeMediaOrLinkUrl(req.body?.poster_url);
  if (!streamCheck.valid || !posterCheck.valid) {
    res.status(400).json({ error: streamCheck.error || posterCheck.error });
    return;
  }

  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Canal não encontrado.' });
      return;
    }

    const name = typeof req.body?.name === 'string' && req.body.name.trim()
      ? req.body.name.trim().slice(0, 120)
      : String(existing.name);
    const channelNumber = typeof req.body?.channel_number === 'number'
      ? Math.floor(req.body.channel_number)
      : Number(existing.channel_number);
    const category = typeof req.body?.category === 'string'
      ? req.body.category.trim().slice(0, 80)
      : String(existing.category);
    const description = typeof req.body?.description === 'string'
      ? req.body.description.trim().slice(0, 1000)
      : String(existing.description || '');
    const streamUrl = 'stream_url' in (req.body || {}) ? streamCheck.value : (existing.stream_url ? String(existing.stream_url) : null);
    const posterUrl = 'poster_url' in (req.body || {}) ? posterCheck.value : (existing.poster_url ? String(existing.poster_url) : null);
    const isLive = typeof req.body?.is_live === 'boolean' ? (req.body.is_live ? 1 : 0) : Number(existing.is_live);
    const isFeatured = typeof req.body?.is_featured === 'boolean' ? (req.body.is_featured ? 1 : 0) : Number(existing.is_featured);
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE channels
       SET name = ?, channel_number = ?, category = ?, description = ?, stream_url = ?, poster_url = ?, is_live = ?, is_featured = ?, updated_at = ?
       WHERE id = ?`,
    ).run(name, channelNumber, category, description, streamUrl, posterUrl, isLive, isFeatured, now, req.params.id);

    const updated = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    res.json({ channel: updated ? serializeChannel(updated) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao atualizar canal.' });
  }
});

adminRouter.delete('/channels/:id', (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM channels WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Falha ao excluir canal.' });
  }
});

// Schedules
adminRouter.get('/schedules', (_req, res) => {
  try {
    const db = getDb();
    const schedules = db.prepare('SELECT * FROM schedules ORDER BY start_time ASC').all();
    res.json({ schedules });
  } catch {
    res.status(500).json({ error: 'Erro ao listar grade de programação.' });
  }
});

adminRouter.post('/schedules', (req, res) => {
  const channelId = asNonEmptyString(req.body?.channel_id, 64);
  const title = asNonEmptyString(req.body?.title, 180);
  const startTime = asNonEmptyString(req.body?.start_time, 64);
  const endTime = asNonEmptyString(req.body?.end_time, 64);

  if (!channelId || !title || !startTime || !endTime) {
    res.status(400).json({ error: 'Canal, título, início e término são obrigatórios.' });
    return;
  }

  try {
    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO schedules (id, channel_id, title, description, category, start_time, end_time, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      channelId,
      title,
      asOptionalString(req.body?.description, 600),
      asOptionalString(req.body?.category, 60) || 'Transmissão',
      startTime,
      endTime,
      now,
    );

    const inserted = db.prepare('SELECT * FROM schedules WHERE id = ?').get(id);
    res.status(201).json({ schedule: inserted });
  } catch {
    res.status(400).json({ error: 'Erro ao adicionar programa à grade.' });
  }
});

adminRouter.delete('/schedules/:id', (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM schedules WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Erro ao remover item da grade.' });
  }
});

// Alerts & Custom Messages
adminRouter.get('/alerts', (_req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM alerts ORDER BY created_at DESC').all();
    res.json({ alerts: rows.map(serializeAlert) });
  } catch {
    res.status(500).json({ error: 'Erro ao listar alertas.' });
  }
});

adminRouter.post('/alerts', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  const title = asNonEmptyString(req.body?.title, 180);
  const message = asNonEmptyString(req.body?.message, 2000);
  const severities = ['info', 'warning', 'urgent'];
  const types = ['system', 'broadcast', 'community', 'custom_message'];
  const scopes = ['all', 'subscribers', 'channel'];

  const severity = severities.includes(req.body?.severity) ? req.body.severity : 'info';
  const alertType = types.includes(req.body?.alert_type) ? req.body.alert_type : 'system';
  const targetScope = scopes.includes(req.body?.target_scope) ? req.body.target_scope : 'all';

  if (!title || !message) {
    res.status(400).json({ error: 'Título e mensagem do alerta são obrigatórios.' });
    return;
  }

  try {
    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO alerts (id, title, message, severity, alert_type, target_scope, channel_id, is_active, expires_at, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      title,
      message,
      severity,
      alertType,
      targetScope,
      asOptionalString(req.body?.channel_id, 64) || null,
      req.body?.is_active !== false ? 1 : 0,
      asOptionalString(req.body?.expires_at, 64) || null,
      req.authUser.id,
      now,
    );

    const inserted = db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
    res.status(201).json({ alert: inserted ? serializeAlert(inserted) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao publicar alerta.' });
  }
});

adminRouter.delete('/alerts/:id', (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM alerts WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Erro ao remover alerta.' });
  }
});

// News
adminRouter.get('/news', (_req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM news_items ORDER BY published_at DESC').all();
    res.json({ news: rows.map(serializeNews) });
  } catch {
    res.status(500).json({ error: 'Erro ao listar notícias.' });
  }
});

adminRouter.post('/news', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  const title = asNonEmptyString(req.body?.title, 200);
  const summary = asOptionalString(req.body?.summary, 500);
  const content = asNonEmptyString(req.body?.content, 10000);
  const category = asOptionalString(req.body?.category, 80) || 'Editorial';
  const extCheck = validateSafeMediaOrLinkUrl(req.body?.external_url);
  const imgCheck = validateSafeMediaOrLinkUrl(req.body?.image_url);

  if (!title || !content) {
    res.status(400).json({ error: 'Título e conteúdo da notícia são obrigatórios.' });
    return;
  }
  if (!extCheck.valid || !imgCheck.valid) {
    res.status(400).json({ error: extCheck.error || imgCheck.error });
    return;
  }

  try {
    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO news_items (
        id, title, summary, content, category, source_provider, external_url, image_url,
        is_published, published_at, author_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      title,
      summary || content.slice(0, 180),
      content,
      category,
      asOptionalString(req.body?.source_provider, 60) || 'editorial',
      extCheck.value,
      imgCheck.value,
      req.body?.is_published !== false ? 1 : 0,
      now,
      req.authUser.id,
      now,
    );

    const inserted = db.prepare('SELECT * FROM news_items WHERE id = ?').get(id);
    res.status(201).json({ newsItem: inserted ? serializeNews(inserted) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao salvar notícia.' });
  }
});

adminRouter.delete('/news/:id', (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM news_items WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Erro ao excluir notícia.' });
  }
});

// RetroMemorial Moderation & Reports
adminRouter.get('/retromemorial/queue', (_req, res) => {
  try {
    const db = getDb();
    const itemRows = db
      .prepare(
        `SELECT r.*, u.full_name AS author_full_name, u.email AS author_email, u.login AS author_login
         FROM retromemorial_items r
         LEFT JOIN users u ON u.id = r.author_id
         ORDER BY r.created_at DESC`,
      )
      .all();

    const contribRows = db
      .prepare(
        `SELECT c.*,
                u.full_name AS contributor_full_name, u.email AS contributor_email, u.login AS contributor_login,
                i.title AS item_title, i.owner_login AS item_owner_login, i.slug AS item_slug
         FROM retromemorial_contributions c
         LEFT JOIN users u ON u.id = c.contributor_id
         LEFT JOIN retromemorial_items i ON i.id = c.item_id
         ORDER BY c.created_at DESC`,
      )
      .all();

    const reportRows = db
      .prepare(
        `SELECT rep.*,
                i.title AS item_title, i.owner_login AS item_owner_login, i.slug AS item_slug,
                u.full_name AS reporter_full_name, u.email AS reporter_email
         FROM retromemorial_reports rep
         LEFT JOIN retromemorial_items i ON i.id = rep.item_id
         LEFT JOIN users u ON u.id = rep.reporter_id
         ORDER BY rep.created_at DESC`,
      )
      .all();

    res.json({
      items: itemRows.map(serializeRetroItem),
      contributions: contribRows.map(serializeContribution),
      reports: reportRows.map(serializeReport),
    });
  } catch {
    res.status(500).json({ error: 'Falha ao carregar fila do RetroMemorial.' });
  }
});

adminRouter.patch('/retromemorial/:id/moderate', (req, res) => {
  const status = req.body?.status === 'approved' || req.body?.status === 'rejected' ? req.body.status : null;
  if (!status) {
    res.status(400).json({ error: 'Decisão de moderação inválida.' });
    return;
  }

  try {
    const db = getDb();
    const now = new Date().toISOString();
    const notes = asOptionalString(req.body?.moderation_notes, 500);

    const result = db
      .prepare('UPDATE retromemorial_items SET status = ?, moderation_notes = ?, updated_at = ? WHERE id = ?')
      .run(status, notes, now, req.params.id);

    if (Number(result.changes) === 0) {
      res.status(404).json({ error: 'Repositório não encontrado.' });
      return;
    }

    if (status === 'approved') {
      db.prepare(
        `UPDATE retromemorial_contributions
         SET status = 'merged', reviewed_at = ?
         WHERE item_id = ? AND change_type = 'create' AND status = 'pending'`,
      ).run(now, req.params.id);
    }

    const updated = db.prepare('SELECT * FROM retromemorial_items WHERE id = ?').get(req.params.id);
    res.json({ item: updated ? serializeRetroItem(updated) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao aplicar moderação.' });
  }
});

adminRouter.patch('/retromemorial/contributions/:id/moderate', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  const status = req.body?.status === 'merged' || req.body?.status === 'rejected' ? req.body.status : null;
  if (!status) {
    res.status(400).json({ error: 'Decisão de contribuição inválida.' });
    return;
  }

  try {
    const db = getDb();
    const now = new Date().toISOString();
    const result = db
      .prepare('UPDATE retromemorial_contributions SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?')
      .run(status, req.authUser.id, now, req.params.id);

    if (Number(result.changes) === 0) {
      res.status(404).json({ error: 'Contribuição não encontrada.' });
      return;
    }

    const updated = db.prepare('SELECT * FROM retromemorial_contributions WHERE id = ?').get(req.params.id);
    res.json({ contribution: updated ? serializeContribution(updated) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao atualizar contribuição.' });
  }
});

adminRouter.patch('/retromemorial/reports/:id', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) return;

  const status = req.body?.status === 'resolved' || req.body?.status === 'dismissed' ? req.body.status : null;
  if (!status) {
    res.status(400).json({ error: 'Status de denúncia inválido.' });
    return;
  }

  try {
    const db = getDb();
    const result = db
      .prepare('UPDATE retromemorial_reports SET status = ?, reviewed_by = ? WHERE id = ?')
      .run(status, req.authUser.id, req.params.id);

    if (Number(result.changes) === 0) {
      res.status(404).json({ error: 'Denúncia não encontrada.' });
      return;
    }

    const updated = db.prepare('SELECT * FROM retromemorial_reports WHERE id = ?').get(req.params.id);
    res.json({ report: updated ? serializeReport(updated) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao processar denúncia.' });
  }
});

// Future API Integrations Registry
adminRouter.get('/integrations', (_req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM integration_providers ORDER BY display_name ASC').all();
    res.json({ integrations: rows.map(serializeIntegration) });
  } catch {
    res.status(500).json({ error: 'Erro ao carregar provedores de integração.' });
  }
});

adminRouter.put('/integrations/:key', (req, res) => {
  const providerKey = sanitizeSlug(req.params.key);
  const allowedTypes = ['news_api', 'notifications_webhook', 'push_service'];
  const providerType = allowedTypes.includes(req.body?.provider_type) ? req.body.provider_type : 'news_api';
  const displayName = asNonEmptyString(req.body?.display_name, 120);
  const endpointCheck = validateExternalIntegrationEndpoint(asOptionalString(req.body?.endpoint_url, 500));

  if (!providerKey || !displayName) {
    res.status(400).json({ error: 'Identificador e nome do provedor são obrigatórios.' });
    return;
  }
  if (!endpointCheck.valid) {
    res.status(400).json({ error: endpointCheck.error });
    return;
  }

  try {
    const db = getDb();
    const now = new Date().toISOString();
    const existing = db.prepare('SELECT id FROM integration_providers WHERE provider_key = ?').get(providerKey);
    const isEnabled = Boolean(req.body?.is_enabled) ? 1 : 0;

    if (existing) {
      db.prepare(
        `UPDATE integration_providers
         SET provider_type = ?, display_name = ?, endpoint_url = ?, is_enabled = ?, updated_at = ?
         WHERE provider_key = ?`,
      ).run(providerType, displayName, endpointCheck.value, isEnabled, now, providerKey);
    } else {
      db.prepare(
        `INSERT INTO integration_providers (id, provider_key, provider_type, display_name, endpoint_url, is_enabled, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(crypto.randomUUID(), providerKey, providerType, displayName, endpointCheck.value, isEnabled, now);
    }

    const saved = db.prepare('SELECT * FROM integration_providers WHERE provider_key = ?').get(providerKey);
    res.json({ integration: saved ? serializeIntegration(saved) : null });
  } catch {
    res.status(500).json({ error: 'Falha ao salvar provedor externo.' });
  }
});
