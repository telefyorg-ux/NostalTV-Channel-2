import crypto from 'node:crypto';
import { Router } from 'express';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { getSupabaseAdmin } from '../supabaseAdmin.ts';
import { asNonEmptyString, asOptionalString, sanitizeSlug, validateSafeMediaOrLinkUrl } from '../validation.ts';

export const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get('/profile', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) {
    res.status(503).json({ error: 'Serviço indisponível.' });
    return;
  }

  try {
    const [profileRes, itemsRes, contribsRes] = await Promise.all([
      admin.from('profiles').select('*').eq('id', req.authUser.id).single(),
      admin.from('retromemorial_items').select('id, title, category, status, created_at').eq('author_id', req.authUser.id).order('created_at', { ascending: false }),
      admin.from('retromemorial_contributions').select('id, item_id, commit_hash, change_type, summary, status, created_at').eq('contributor_id', req.authUser.id).order('created_at', { ascending: false }),
    ]);

    if (profileRes.error) {
      res.status(500).json({ error: 'Erro ao carregar perfil.' });
      return;
    }

    res.json({
      profile: profileRes.data,
      submissions: itemsRes.data || [],
      contributions: contribsRes.data || [],
    });
  } catch {
    res.status(500).json({ error: 'Erro ao consultar dados do perfil.' });
  }
});

userRouter.patch('/profile', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) {
    res.status(503).json({ error: 'Serviço indisponível.' });
    return;
  }

  const allowedQualities = ['auto', '1080p', '720p', '480p'];
  const fullName = asOptionalString(req.body?.full_name, 120);
  const bio = asOptionalString(req.body?.bio, 600);
  const preferredQuality = allowedQualities.includes(req.body?.preferred_quality)
    ? req.body.preferred_quality
    : 'auto';
  const notificationsEnabled = typeof req.body?.notifications_enabled === 'boolean'
    ? req.body.notifications_enabled
    : true;

  try {
    const { data, error } = await admin
      .from('profiles')
      .update({
        full_name: fullName,
        bio,
        preferred_quality: preferredQuality,
        notifications_enabled: notificationsEnabled,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.authUser.id)
      .select('*')
      .single();

    if (error) {
      res.status(500).json({ error: 'Não foi possível atualizar seu perfil.' });
      return;
    }

    res.json({ profile: data });
  } catch {
    res.status(500).json({ error: 'Falha ao salvar preferências do perfil.' });
  }
});

userRouter.post('/retromemorial', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) {
    res.status(503).json({ error: 'Serviço indisponível.' });
    return;
  }

  const title = asNonEmptyString(req.body?.title, 180);
  const allowedCategories = ['musica', 'livro', 'arquivo', 'video', 'documento', 'software'];
  const category = allowedCategories.includes(req.body?.category) ? req.body.category : null;
  const description = asNonEmptyString(req.body?.description, 3000);
  const origin = asOptionalString(req.body?.origin, 160);
  const license = asOptionalString(req.body?.license, 160) || 'Domínio Público / Preservação';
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

  const uniqueSuffix = crypto.randomBytes(3).toString('hex');
  const slug = `${sanitizeSlug(title) || 'arquivo'}-${uniqueSuffix}`;
  const commitHash = crypto.randomBytes(4).toString('hex');

  try {
    const { data: item, error: itemError } = await admin
      .from('retromemorial_items')
      .insert({
        title,
        slug,
        category,
        era_year: eraYear,
        origin,
        description,
        license,
        storage_path: asOptionalString(req.body?.storage_path, 400) || null,
        file_url: urlCheck.value,
        file_size_bytes: typeof req.body?.file_size_bytes === 'number' ? req.body.file_size_bytes : null,
        mime_type: asOptionalString(req.body?.mime_type, 120) || null,
        checksum_sha256: asOptionalString(req.body?.checksum_sha256, 128) || null,
        status: 'pending',
        author_id: req.authUser.id,
      })
      .select('*')
      .single();

    if (itemError || !item) {
      res.status(500).json({ error: 'Erro ao registrar submissão no RetroMemorial.' });
      return;
    }

    await admin.from('retromemorial_contributions').insert({
      item_id: item.id,
      contributor_id: req.authUser.id,
      commit_hash: commitHash,
      change_type: 'create',
      summary: `Submissão inicial: ${title}`,
      payload: { category, era_year: eraYear, license },
      status: 'pending',
    });

    res.status(201).json({ item });
  } catch {
    res.status(500).json({ error: 'Falha ao enviar item para preservação.' });
  }
});

userRouter.post('/retromemorial/:id/contributions', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin || !req.authUser) {
    res.status(503).json({ error: 'Serviço indisponível.' });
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
    const { data: targetItem } = await admin
      .from('retromemorial_items')
      .select('id, status')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!targetItem || targetItem.status !== 'approved') {
      res.status(404).json({ error: 'Registro histórico não encontrado para contribuição.' });
      return;
    }

    const commitHash = crypto.randomBytes(4).toString('hex');
    const { data, error } = await admin
      .from('retromemorial_contributions')
      .insert({
        item_id: targetItem.id,
        contributor_id: req.authUser.id,
        commit_hash: commitHash,
        change_type: changeType,
        summary,
        payload: {
          notes,
          proposed_file_url: proposedUrl.value,
        },
        status: 'pending',
      })
      .select('*')
      .single();

    if (error) {
      res.status(500).json({ error: 'Não foi possível registrar a contribuição.' });
      return;
    }

    res.status(201).json({ contribution: data });
  } catch {
    res.status(500).json({ error: 'Erro ao enviar contribuição colaborativa.' });
  }
});
