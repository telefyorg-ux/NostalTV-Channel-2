import { Router } from 'express';
import {
  getDb,
  serializeAlert,
  serializeChannel,
  serializeContribution,
  serializeLiveStream,
  serializeNews,
  serializeRetroItem,
} from '../db.ts';

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  try {
    const db = getDb();
    db.prepare('SELECT 1').get();
    res.json({ ok: true, service: 'nostaltv-api', database: 'sqlite' });
  } catch {
    res.status(500).json({ ok: false, service: 'nostaltv-api' });
  }
});

publicRouter.get('/config/status', (_req, res) => {
  res.json({
    databaseConfigured: true,
    databaseEngine: 'sqlite',
    capabilities: {
      hlsStreaming: true,
      retroMemorialStorage: true,
      newsApiAdaptersReady: true,
      notificationsAdaptersReady: true,
    },
  });
});

publicRouter.get('/home', (_req, res) => {
  try {
    const db = getDb();
    const liveRow = db
      .prepare('SELECT * FROM live_streams WHERE active = 1 ORDER BY updated_at DESC LIMIT 1')
      .get();
    const channelRows = db
      .prepare('SELECT * FROM channels ORDER BY is_featured DESC, channel_number ASC LIMIT 8')
      .all();
    const newsRows = db
      .prepare('SELECT * FROM news_items WHERE is_published = 1 ORDER BY published_at DESC LIMIT 4')
      .all();
    const alertRows = db
      .prepare('SELECT * FROM alerts WHERE is_active = 1 ORDER BY created_at DESC LIMIT 5')
      .all();
    const memorialRows = db
      .prepare(
        `SELECT r.*, u.full_name AS author_full_name, u.login AS author_login
         FROM retromemorial_items r
         LEFT JOIN users u ON u.id = r.author_id
         WHERE r.status = 'approved' AND r.visibility = 'public'
         ORDER BY r.stars_count DESC, r.created_at DESC
         LIMIT 4`,
      )
      .all();

    res.json({
      configured: true,
      liveStream: liveRow ? serializeLiveStream(liveRow) : null,
      channels: channelRows.map(serializeChannel),
      news: newsRows.map(serializeNews),
      alerts: alertRows.map(serializeAlert),
      memorialItems: memorialRows.map(serializeRetroItem),
    });
  } catch {
    res.status(500).json({ error: 'Erro ao consultar dados públicos da plataforma.' });
  }
});

publicRouter.get('/channels', (_req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM channels ORDER BY channel_number ASC').all();
    res.json({ configured: true, channels: rows.map(serializeChannel) });
  } catch {
    res.status(500).json({ error: 'Erro ao buscar catálogo de canais.' });
  }
});

publicRouter.get('/channels/:id', (req, res) => {
  try {
    const db = getDb();
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!channel) {
      res.status(404).json({ error: 'Conteúdo não encontrado.' });
      return;
    }
    const schedules = db
      .prepare('SELECT * FROM schedules WHERE channel_id = ? ORDER BY start_time ASC')
      .all(req.params.id);
    res.json({ channel: serializeChannel(channel), schedules });
  } catch {
    res.status(500).json({ error: 'Falha ao buscar canal.' });
  }
});

publicRouter.get('/channels/:id/schedule', (req, res) => {
  try {
    const db = getDb();
    const schedules = db
      .prepare('SELECT * FROM schedules WHERE channel_id = ? ORDER BY start_time ASC')
      .all(req.params.id);
    res.json({ configured: true, schedules });
  } catch {
    res.status(500).json({ error: 'Erro ao consultar programação do canal.' });
  }
});

publicRouter.get('/epg', (_req, res) => {
  try {
    const db = getDb();
    const channels = db.prepare('SELECT * FROM channels ORDER BY channel_number ASC').all();
    const schedules = db.prepare('SELECT * FROM schedules ORDER BY start_time ASC').all();
    res.json({
      configured: true,
      channels: channels.map(serializeChannel),
      schedules,
    });
  } catch {
    res.status(500).json({ error: 'Falha ao consultar EPG.' });
  }
});

publicRouter.get('/alerts', (_req, res) => {
  try {
    const db = getDb();
    const alerts = db.prepare('SELECT * FROM alerts WHERE is_active = 1 ORDER BY created_at DESC').all();
    const news = db
      .prepare('SELECT * FROM news_items WHERE is_published = 1 ORDER BY published_at DESC')
      .all();
    res.json({
      configured: true,
      alerts: alerts.map(serializeAlert),
      news: news.map(serializeNews),
    });
  } catch {
    res.status(500).json({ error: 'Falha ao carregar alertas e notícias.' });
  }
});

publicRouter.get('/retromemorial', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const queryText = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  try {
    const db = getDb();
    const conditions: string[] = ["r.status = 'approved'", "r.visibility = 'public'"];
    const params: string[] = [];

    if (category && category !== 'all') {
      conditions.push('r.category = ?');
      params.push(category);
    }

    if (queryText) {
      const likePattern = `%${queryText}%`;
      conditions.push('(r.title LIKE ? OR r.description LIKE ? OR r.owner_login LIKE ?)');
      params.push(likePattern, likePattern, likePattern);
    }

    const sql = `
      SELECT r.*, u.full_name AS author_full_name, u.login AS author_login
      FROM retromemorial_items r
      LEFT JOIN users u ON u.id = r.author_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY r.stars_count DESC, r.created_at DESC
    `;

    const rows = db.prepare(sql).all(...params);
    const items = rows.map(serializeRetroItem);
    const counts: Record<string, number> = {};
    for (const item of items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }

    res.json({ configured: true, items, counts });
  } catch {
    res.status(500).json({ error: 'Falha ao listar acervo RetroMemorial.' });
  }
});

publicRouter.get('/retromemorial/repo/:owner/:slug', (req, res) => {
  try {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT r.*, u.full_name AS author_full_name, u.login AS author_login
         FROM retromemorial_items r
         LEFT JOIN users u ON u.id = r.author_id
         WHERE r.owner_login = ? AND r.slug = ? AND r.status = 'approved'`,
      )
      .get(req.params.owner, req.params.slug);

    if (!row) {
      res.status(404).json({ error: 'Repositório não encontrado ou ainda em análise.' });
      return;
    }

    const item = serializeRetroItem(row);
    const contribs = db
      .prepare(
        `SELECT c.*, u.full_name AS contributor_full_name, u.login AS contributor_login
         FROM retromemorial_contributions c
         LEFT JOIN users u ON u.id = c.contributor_id
         WHERE c.item_id = ? AND c.status = 'merged'
         ORDER BY c.created_at DESC`,
      )
      .all(item.id);

    res.json({ item, contributions: contribs.map(serializeContribution) });
  } catch {
    res.status(500).json({ error: 'Erro ao carregar repositório RetroMemorial.' });
  }
});

publicRouter.get('/retromemorial/user/:login', (req, res) => {
  try {
    const db = getDb();
    const userRow = db.prepare('SELECT full_name, login FROM users WHERE login = ?').get(req.params.login);
    const rows = db
      .prepare(
        `SELECT r.*, u.full_name AS author_full_name, u.login AS author_login
         FROM retromemorial_items r
         LEFT JOIN users u ON u.id = r.author_id
         WHERE r.owner_login = ? AND r.status = 'approved' AND r.visibility = 'public'
         ORDER BY r.created_at DESC`,
      )
      .all(req.params.login);

    res.json({
      login: req.params.login,
      fullName: userRow?.full_name ? String(userRow.full_name) : req.params.login,
      repos: rows.map(serializeRetroItem),
    });
  } catch {
    res.status(500).json({ error: 'Falha ao consultar contribuidor.' });
  }
});

publicRouter.get('/retromemorial/:id', (req, res) => {
  try {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT r.*, u.full_name AS author_full_name, u.login AS author_login
         FROM retromemorial_items r
         LEFT JOIN users u ON u.id = r.author_id
         WHERE r.id = ? AND r.status = 'approved'`,
      )
      .get(req.params.id);

    if (!row) {
      res.status(404).json({ error: 'Registro histórico não encontrado ou ainda em moderação.' });
      return;
    }

    const contribs = db
      .prepare(
        `SELECT c.*, u.full_name AS contributor_full_name, u.login AS contributor_login
         FROM retromemorial_contributions c
         LEFT JOIN users u ON u.id = c.contributor_id
         WHERE c.item_id = ? AND c.status = 'merged'
         ORDER BY c.created_at DESC`,
      )
      .all(req.params.id);

    res.json({
      item: serializeRetroItem(row),
      contributions: contribs.map(serializeContribution),
    });
  } catch {
    res.status(500).json({ error: 'Falha ao carregar item do RetroMemorial.' });
  }
});
