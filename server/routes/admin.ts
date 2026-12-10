import { Router } from 'express';
import { type AuthenticatedRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';
import { getSupabaseAdmin } from '../supabaseAdmin.ts';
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

adminRouter.get('/stats', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({ error: 'Supabase não configurado.' });
    return;
  }

  try {
    const [users, channels, liveChannels, alerts, news, memorialApproved, memorialPending, pendingContribs] = await Promise.all([
      admin.from('profiles').select('id', { count: 'exact', head: true }),
      admin.from('channels').select('id', { count: 'exact', head: true }),
      admin.from('channels').select('id', { count: 'exact', head: true }).eq('is_live', true),
      admin.from('alerts').select('id', { count: 'exact', head: true }).eq('is_active', true),
      admin.from('news_items').select('id', { count: 'exact', head: true }).eq('is_published', true),
      admin.from('retromemorial_items').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
      admin.from('retromemorial_items').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      admin.from('retromemorial_contributions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    ]);

    res.json({
      stats: {
        totalUsers: users.count || 0,
        totalChannels: channels.count || 0,
        liveChannels: liveChannels.count || 0,
        activeAlerts: alerts.count || 0,
        publishedNews: news.count || 0,
        approvedMemorialItems: memorialApproved.count || 0,
        pendingModeration: (memorialPending.count || 0) + (pendingContribs.count || 0),
      },
    });
  } catch {
    res.status(500).json({ error: 'Erro ao calcular estatísticas administrativas.' });
  }
});

// Users
adminRouter.get('/users', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;

  try {
    const { data, error } = await admin.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: 'Erro ao listar usuários.' });
      return;
    }
    res.json({ users: data || [] });
  } catch {
    res.status(500).json({ error: 'Falha ao consultar usuários.' });
  }
});

adminRouter.patch('/users/:id/role', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) return;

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
    const { data, error } = await admin
      .from('profiles')
      .update({ role, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      res.status(500).json({ error: 'Erro ao atualizar permissão do usuário.' });
      return;
    }
    res.json({ user: data });
  } catch {
    res.status(500).json({ error: 'Falha ao atualizar papel do usuário.' });
  }
});

// Channels & Transmissions
adminRouter.post('/channels', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) return;

  const name = asNonEmptyString(req.body?.name, 120);
  const channelNumber = Number(req.body?.channel_number);
  const category = asOptionalString(req.body?.category, 80) || 'Cultura';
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

  try {
    const { data, error } = await admin
      .from('channels')
      .insert({
        name,
        channel_number: channelNumber,
        slug: sanitizeSlug(`${channelNumber}-${name}`),
        category,
        description,
        stream_url: streamCheck.value,
        poster_url: posterCheck.value,
        is_live: Boolean(req.body?.is_live && streamCheck.value),
        is_featured: Boolean(req.body?.is_featured),
        created_by: req.authUser.id,
      })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: 'Não foi possível criar o canal. Verifique se o número já está em uso.' });
      return;
    }
    res.status(201).json({ channel: data });
  } catch {
    res.status(500).json({ error: 'Erro ao cadastrar canal.' });
  }
});

adminRouter.patch('/channels/:id', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;

  const streamCheck = validateSafeMediaOrLinkUrl(req.body?.stream_url);
  const posterCheck = validateSafeMediaOrLinkUrl(req.body?.poster_url);
  if (!streamCheck.valid || !posterCheck.valid) {
    res.status(400).json({ error: streamCheck.error || posterCheck.error });
    return;
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof req.body?.name === 'string' && req.body.name.trim()) updates.name = req.body.name.trim().slice(0, 120);
  if (typeof req.body?.channel_number === 'number') updates.channel_number = Math.floor(req.body.channel_number);
  if (typeof req.body?.category === 'string') updates.category = req.body.category.trim().slice(0, 80);
  if (typeof req.body?.description === 'string') updates.description = req.body.description.trim().slice(0, 1000);
  if ('stream_url' in (req.body || {})) updates.stream_url = streamCheck.value;
  if ('poster_url' in (req.body || {})) updates.poster_url = posterCheck.value;
  if (typeof req.body?.is_live === 'boolean') updates.is_live = req.body.is_live;
  if (typeof req.body?.is_featured === 'boolean') updates.is_featured = req.body.is_featured;

  try {
    const { data, error } = await admin.from('channels').update(updates).eq('id', req.params.id).select('*').single();
    if (error) {
      res.status(500).json({ error: 'Erro ao atualizar canal ou transmissão.' });
      return;
    }
    res.json({ channel: data });
  } catch {
    res.status(500).json({ error: 'Falha ao atualizar canal.' });
  }
});

adminRouter.delete('/channels/:id', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;

  try {
    const { error } = await admin.from('channels').delete().eq('id', req.params.id);
    if (error) {
      res.status(500).json({ error: 'Erro ao remover canal.' });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Falha ao excluir canal.' });
  }
});

// Schedules
adminRouter.post('/schedules', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;

  const channelId = asNonEmptyString(req.body?.channel_id, 64);
  const title = asNonEmptyString(req.body?.title, 180);
  const startTime = asNonEmptyString(req.body?.start_time, 64);
  const endTime = asNonEmptyString(req.body?.end_time, 64);

  if (!channelId || !title || !startTime || !endTime) {
    res.status(400).json({ error: 'Canal, título, início e término são obrigatórios.' });
    return;
  }

  try {
    const { data, error } = await admin
      .from('schedules')
      .insert({
        channel_id: channelId,
        title,
        description: asOptionalString(req.body?.description, 600),
        category: asOptionalString(req.body?.category, 60) || 'Transmissão',
        start_time: startTime,
        end_time: endTime,
      })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: 'Erro ao adicionar programa à grade.' });
      return;
    }
    res.status(201).json({ schedule: data });
  } catch {
    res.status(500).json({ error: 'Falha ao registrar programação.' });
  }
});

adminRouter.delete('/schedules/:id', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const { error } = await admin.from('schedules').delete().eq('id', req.params.id);
  if (error) {
    res.status(500).json({ error: 'Erro ao remover item da grade.' });
    return;
  }
  res.json({ ok: true });
});

// Alerts & Custom Messages
adminRouter.get('/alerts', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const { data, error } = await admin.from('alerts').select('*').order('created_at', { ascending: false });
  if (error) {
    res.status(500).json({ error: 'Erro ao listar alertas.' });
    return;
  }
  res.json({ alerts: data || [] });
});

adminRouter.post('/alerts', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) return;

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
    const { data, error } = await admin
      .from('alerts')
      .insert({
        title,
        message,
        severity,
        alert_type: alertType,
        target_scope: targetScope,
        channel_id: asOptionalString(req.body?.channel_id, 64) || null,
        is_active: req.body?.is_active !== false,
        expires_at: asOptionalString(req.body?.expires_at, 64) || null,
        created_by: req.authUser.id,
      })
      .select('*')
      .single();

    if (error) {
      res.status(500).json({ error: 'Erro ao publicar alerta ou comunicado.' });
      return;
    }
    res.status(201).json({ alert: data });
  } catch {
    res.status(500).json({ error: 'Falha ao publicar alerta.' });
  }
});

adminRouter.patch('/alerts/:id', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;

  const updates: Record<string, unknown> = {};
  if (typeof req.body?.is_active === 'boolean') updates.is_active = req.body.is_active;
  if (typeof req.body?.title === 'string' && req.body.title.trim()) updates.title = req.body.title.trim().slice(0, 180);
  if (typeof req.body?.message === 'string' && req.body.message.trim()) updates.message = req.body.message.trim().slice(0, 2000);

  const { data, error } = await admin.from('alerts').update(updates).eq('id', req.params.id).select('*').single();
  if (error) {
    res.status(500).json({ error: 'Erro ao atualizar alerta.' });
    return;
  }
  res.json({ alert: data });
});

adminRouter.delete('/alerts/:id', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const { error } = await admin.from('alerts').delete().eq('id', req.params.id);
  if (error) {
    res.status(500).json({ error: 'Erro ao remover alerta.' });
    return;
  }
  res.json({ ok: true });
});

// News
adminRouter.get('/news', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const { data, error } = await admin.from('news_items').select('*').order('published_at', { ascending: false });
  if (error) {
    res.status(500).json({ error: 'Erro ao listar notícias.' });
    return;
  }
  res.json({ news: data || [] });
});

adminRouter.post('/news', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) return;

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
    const { data, error } = await admin
      .from('news_items')
      .insert({
        title,
        summary: summary || content.slice(0, 180),
        content,
        category,
        source_provider: asOptionalString(req.body?.source_provider, 60) || 'editorial',
        external_url: extCheck.value,
        image_url: imgCheck.value,
        is_published: req.body?.is_published !== false,
        author_id: req.authUser.id,
      })
      .select('*')
      .single();

    if (error) {
      res.status(500).json({ error: 'Erro ao publicar notícia.' });
      return;
    }
    res.status(201).json({ newsItem: data });
  } catch {
    res.status(500).json({ error: 'Falha ao salvar notícia.' });
  }
});

adminRouter.delete('/news/:id', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const { error } = await admin.from('news_items').delete().eq('id', req.params.id);
  if (error) {
    res.status(500).json({ error: 'Erro ao excluir notícia.' });
    return;
  }
  res.json({ ok: true });
});

// RetroMemorial Moderation
adminRouter.get('/retromemorial/queue', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;

  try {
    const [itemsRes, contribsRes] = await Promise.all([
      admin.from('retromemorial_items').select('*, profiles(full_name, email)').order('created_at', { ascending: false }),
      admin.from('retromemorial_contributions').select('*, profiles:contributor_id(full_name, email), retromemorial_items(title)').order('created_at', { ascending: false }),
    ]);

    if (itemsRes.error || contribsRes.error) {
      res.status(500).json({ error: 'Erro ao carregar fila de moderação.' });
      return;
    }

    res.json({
      items: itemsRes.data || [],
      contributions: contribsRes.data || [],
    });
  } catch {
    res.status(500).json({ error: 'Falha ao carregar fila do RetroMemorial.' });
  }
});

adminRouter.patch('/retromemorial/:id/moderate', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;

  const status = req.body?.status === 'approved' || req.body?.status === 'rejected' ? req.body.status : null;
  if (!status) {
    res.status(400).json({ error: 'Decisão de moderação inválida.' });
    return;
  }

  try {
    const { data, error } = await admin
      .from('retromemorial_items')
      .update({
        status,
        moderation_notes: asOptionalString(req.body?.moderation_notes, 500),
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      res.status(500).json({ error: 'Erro ao moderar item.' });
      return;
    }

    // If approved, also mark initial create contribution as merged
    if (status === 'approved') {
      await admin
        .from('retromemorial_contributions')
        .update({ status: 'merged', reviewed_at: new Date().toISOString() })
        .eq('item_id', req.params.id)
        .eq('change_type', 'create')
        .eq('status', 'pending');
    }

    res.json({ item: data });
  } catch {
    res.status(500).json({ error: 'Falha ao aplicar moderação.' });
  }
});

adminRouter.patch('/retromemorial/contributions/:id/moderate', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) return;

  const status = req.body?.status === 'merged' || req.body?.status === 'rejected' ? req.body.status : null;
  if (!status) {
    res.status(400).json({ error: 'Decisão de contribuição inválida.' });
    return;
  }

  try {
    const { data, error } = await admin
      .from('retromemorial_contributions')
      .update({
        status,
        reviewed_by: req.authUser.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      res.status(500).json({ error: 'Erro ao moderar contribuição.' });
      return;
    }

    res.json({ contribution: data });
  } catch {
    res.status(500).json({ error: 'Falha ao atualizar contribuição.' });
  }
});

// Future API Integrations Registry (News APIs & Notification Webhooks)
adminRouter.get('/integrations', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const { data, error } = await admin.from('integration_providers').select('*').order('display_name', { ascending: true });
  if (error) {
    res.status(500).json({ error: 'Erro ao carregar provedores de integração.' });
    return;
  }
  res.json({ integrations: data || [] });
});

adminRouter.put('/integrations/:key', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return;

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
    const { data, error } = await admin
      .from('integration_providers')
      .upsert(
        {
          provider_key: providerKey,
          provider_type: providerType,
          display_name: displayName,
          endpoint_url: endpointCheck.value,
          is_enabled: Boolean(req.body?.is_enabled),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'provider_key' },
      )
      .select('*')
      .single();

    if (error) {
      res.status(500).json({ error: 'Erro ao salvar configuração de integração.' });
      return;
    }
    res.json({ integration: data });
  } catch {
    res.status(500).json({ error: 'Falha ao salvar provedor externo.' });
  }
});
