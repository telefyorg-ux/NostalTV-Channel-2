import { Router } from 'express';
import { getSupabaseAdmin, isSupabasePublicConfigured, isSupabaseServerConfigured } from '../supabaseAdmin.ts';

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'nostaltv-api' });
});

publicRouter.get('/config/status', (_req, res) => {
  res.json({
    supabaseServerConfigured: isSupabaseServerConfigured(),
    supabaseClientConfigured: isSupabasePublicConfigured(),
    capabilities: {
      hlsStreaming: true,
      retroMemorialStorage: isSupabaseServerConfigured(),
      newsApiAdaptersReady: true,
      notificationsAdaptersReady: true,
    },
  });
});

publicRouter.get('/home', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.json({
      configured: false,
      channels: [],
      news: [],
      alerts: [],
      memorialItems: [],
    });
    return;
  }

  try {
    const [channelsRes, newsRes, alertsRes, memorialRes] = await Promise.all([
      admin.from('channels').select('*').order('is_featured', { ascending: false }).order('channel_number', { ascending: true }).limit(6),
      admin.from('news_items').select('*').eq('is_published', true).order('published_at', { ascending: false }).limit(4),
      admin.from('alerts').select('*').eq('is_active', true).order('created_at', { ascending: false }).limit(5),
      admin.from('retromemorial_items').select('*').eq('status', 'approved').order('created_at', { ascending: false }).limit(4),
    ]);

    const firstError = channelsRes.error || newsRes.error || alertsRes.error || memorialRes.error;
    if (firstError) {
      res.status(500).json({ error: 'Não foi possível carregar os dados iniciais. Verifique se o schema SQL foi aplicado no Supabase.' });
      return;
    }

    res.json({
      configured: true,
      channels: channelsRes.data || [],
      news: newsRes.data || [],
      alerts: alertsRes.data || [],
      memorialItems: memorialRes.data || [],
    });
  } catch {
    res.status(500).json({ error: 'Erro ao consultar dados públicos da plataforma.' });
  }
});

publicRouter.get('/channels', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.json({ configured: false, channels: [] });
    return;
  }

  try {
    const { data, error } = await admin.from('channels').select('*').order('channel_number', { ascending: true });
    if (error) {
      res.status(500).json({ error: 'Erro ao buscar catálogo de canais.' });
      return;
    }
    res.json({ configured: true, channels: data || [] });
  } catch {
    res.status(500).json({ error: 'Erro inesperado ao listar canais.' });
  }
});

publicRouter.get('/channels/:id/schedule', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.json({ configured: false, schedules: [] });
    return;
  }

  try {
    const { data, error } = await admin
      .from('schedules')
      .select('*')
      .eq('channel_id', req.params.id)
      .order('start_time', { ascending: true });

    if (error) {
      res.status(500).json({ error: 'Erro ao carregar grade de programação.' });
      return;
    }
    res.json({ configured: true, schedules: data || [] });
  } catch {
    res.status(500).json({ error: 'Erro ao consultar programação do canal.' });
  }
});

publicRouter.get('/alerts', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.json({ configured: false, alerts: [], news: [] });
    return;
  }

  try {
    const [alertsRes, newsRes] = await Promise.all([
      admin.from('alerts').select('*').eq('is_active', true).order('created_at', { ascending: false }),
      admin.from('news_items').select('*').eq('is_published', true).order('published_at', { ascending: false }),
    ]);

    if (alertsRes.error || newsRes.error) {
      res.status(500).json({ error: 'Erro ao consultar central de alertas e notícias.' });
      return;
    }

    res.json({
      configured: true,
      alerts: alertsRes.data || [],
      news: newsRes.data || [],
    });
  } catch {
    res.status(500).json({ error: 'Falha ao carregar alertas e notícias.' });
  }
});

publicRouter.get('/retromemorial', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.json({ configured: false, items: [] });
    return;
  }

  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const queryText = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  try {
    let query = admin
      .from('retromemorial_items')
      .select('*, profiles(full_name, email)')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (category && category !== 'all') {
      query = query.eq('category', category);
    }
    if (queryText) {
      query = query.ilike('title', `%${queryText}%`);
    }

    const { data, error } = await query;
    if (error) {
      res.status(500).json({ error: 'Erro ao consultar acervo RetroMemorial.' });
      return;
    }

    res.json({ configured: true, items: data || [] });
  } catch {
    res.status(500).json({ error: 'Falha ao listar acervo RetroMemorial.' });
  }
});

publicRouter.get('/retromemorial/:id', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    res.status(503).json({ error: 'Supabase não configurado.' });
    return;
  }

  try {
    const [itemRes, contribRes] = await Promise.all([
      admin
        .from('retromemorial_items')
        .select('*, profiles(full_name, email)')
        .eq('id', req.params.id)
        .eq('status', 'approved')
        .maybeSingle(),
      admin
        .from('retromemorial_contributions')
        .select('*, profiles:contributor_id(full_name, email)')
        .eq('item_id', req.params.id)
        .eq('status', 'merged')
        .order('created_at', { ascending: false }),
    ]);

    if (itemRes.error || contribRes.error) {
      res.status(500).json({ error: 'Erro ao carregar detalhes do item preservado.' });
      return;
    }

    if (!itemRes.data) {
      res.status(404).json({ error: 'Registro histórico não encontrado ou ainda em moderação.' });
      return;
    }

    res.json({
      item: itemRes.data,
      contributions: contribRes.data || [],
    });
  } catch {
    res.status(500).json({ error: 'Falha ao carregar item do RetroMemorial.' });
  }
});
