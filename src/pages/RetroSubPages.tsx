import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Archive, Check, Plus, Shield, Star, User, X } from 'lucide-react';
import { RetroLayout } from '../components/retromemorial/RetroLayout';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest, uploadRetroMemorialFile } from '../lib/api';
import type {
  MemorialCategory,
  RetroMemorialContribution,
  RetroMemorialItem,
  RetroMemorialReport,
} from '../types/nostaltv';

async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function RetroNewRepoPage() {
  const { user, loading: authLoading } = useAuth();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MemorialCategory>('arquivo');
  const [eraYear, setEraYear] = useState('');
  const [origin, setOrigin] = useState('');
  const [license, setLicense] = useState('Domínio Público / Preservação');
  const [description, setDescription] = useState('');
  const [readmeContent, setReadmeContent] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  if (!authLoading && !user) return <Navigate to="/login" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      let storagePath: string | null = null;
      let fileUrl: string | null = externalUrl.trim() || null;
      let fileSizeBytes: number | null = null;
      let mimeType: string | null = null;
      let checksum: string | null = null;

      if (file) {
        if (!user) throw new Error('Faça login para enviar arquivos.');
        const uploaded = await uploadRetroMemorialFile(file);
        storagePath = uploaded.storage_path;
        fileUrl = uploaded.file_url;
        fileSizeBytes = uploaded.file_size_bytes;
        mimeType = uploaded.mime_type;
        checksum = uploaded.checksum_sha256 || (await computeFileSha256(file));
      }

      await apiRequest(
        '/api/retromemorial',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            category,
            era_year: eraYear ? Number(eraYear) : null,
            origin,
            license,
            description,
            readme_content: readmeContent,
            storage_path: storagePath,
            file_url: fileUrl,
            file_size_bytes: fileSizeBytes,
            mime_type: mimeType,
            checksum_sha256: checksum,
          }),
        },
        true,
      );

      setFeedback({ type: 'ok', msg: 'Repositório criado e enviado para análise da curadoria.' });
      setTitle('');
      setDescription('');
      setReadmeContent('');
      setExternalUrl('');
      setFile(null);
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Erro ao criar repositório.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RetroLayout>
      <div className="mx-auto max-w-2xl px-3 sm:px-6 space-y-6">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-white">Criar Novo Repositório</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Submeta músicas, livros, documentos ou arquivos históricos para preservação versionada.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="retro-panel rounded-2xl p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Nome do repositório / obra *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3.5 py-2 text-sm text-zinc-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Categoria *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MemorialCategory)}
                className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-sm text-zinc-100"
              >
                <option value="musica">Músicas</option>
                <option value="livro">Livros</option>
                <option value="arquivo">Arquivos</option>
                <option value="video">Vídeos</option>
                <option value="documento">Documentos</option>
                <option value="software">Software</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Ano aproximado</label>
              <input
                type="number"
                min={1800}
                max={2100}
                value={eraYear}
                onChange={(e) => setEraYear(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-sm text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Origem</label>
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-sm text-zinc-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Descrição resumida *</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3.5 py-2 text-sm text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Documentação (README)</label>
            <textarea
              rows={4}
              value={readmeContent}
              onChange={(e) => setReadmeContent(e.target.value)}
              placeholder="Contexto histórico, especificações técnicas, créditos..."
              className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3.5 py-2 text-sm text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Licença declarada</label>
            <input
              type="text"
              value={license}
              onChange={(e) => setLicense(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3.5 py-2 text-sm text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Upload de arquivo para preservação (calcula SHA-256 automaticamente)
            </label>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-xs text-zinc-300 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-500 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-zinc-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Ou link externo autorizado</label>
            <input
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3.5 py-2 text-sm text-zinc-100"
            />
          </div>

          {feedback && (
            <p className={`text-xs ${feedback.type === 'ok' ? 'text-emerald-300' : 'text-red-300'}`}>
              {feedback.msg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
          >
            {submitting ? 'Enviando...' : 'Publicar repositório para moderação'}
          </button>
        </form>
      </div>
    </RetroLayout>
  );
}

export function RetroPanelPage() {
  const { user, loading: authLoading } = useAuth();
  const [submissions, setSubmissions] = useState<RetroMemorialItem[]>([]);
  const [contributions, setContributions] = useState<RetroMemorialContribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiRequest<{ submissions: RetroMemorialItem[]; contributions: RetroMemorialContribution[] }>('/api/profile', {}, true)
      .then((res) => {
        setSubmissions(res.submissions);
        setContributions(res.contributions);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao carregar acervos.'))
      .finally(() => setLoading(false));
  }, [user]);

  if (!authLoading && !user) return <Navigate to="/login" replace />;

  return (
    <RetroLayout>
      <div className="mx-auto max-w-5xl px-3 sm:px-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-white">Meus Acervos</h1>
            <p className="text-sm text-zinc-400 mt-1">Repositórios criados e histórico de contribuições enviadas.</p>
          </div>
          <Link
            to="/retromemorial/novo"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950"
          >
            <Plus className="h-3.5 w-3.5" /> Novo repositório
          </Link>
        </div>

        {loading || authLoading ? (
          <LoadingState rows={3} />
        ) : error ? (
          <ErrorBanner message={error} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="retro-panel rounded-2xl p-5 space-y-3">
              <h2 className="font-heading text-base font-bold text-white">Repositórios ({submissions.length})</h2>
              {submissions.length === 0 ? (
                <p className="text-xs text-zinc-400">Nenhum repositório criado ainda.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {submissions.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      {s.status === 'approved' && s.owner_login ? (
                        <Link
                          to={`/retromemorial/r/${encodeURIComponent(s.owner_login)}/${encodeURIComponent(s.slug)}`}
                          className="font-medium text-emerald-300 hover:underline truncate"
                        >
                          {s.title}
                        </Link>
                      ) : (
                        <span className="font-medium text-zinc-200 truncate">{s.title}</span>
                      )}
                      <span className="font-mono text-zinc-400 shrink-0">{s.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="retro-panel rounded-2xl p-5 space-y-3">
              <h2 className="font-heading text-base font-bold text-white">Contribuições ({contributions.length})</h2>
              {contributions.length === 0 ? (
                <p className="text-xs text-zinc-400">Nenhuma contribuição enviada.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {contributions.map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <span className="text-zinc-200 truncate">{c.summary}</span>
                      <span className="font-mono text-emerald-300 shrink-0">#{c.commit_hash}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </RetroLayout>
  );
}

export function RetroUserPage() {
  const { login } = useParams();
  const [repos, setRepos] = useState<RetroMemorialItem[]>([]);
  const [fullName, setFullName] = useState(login || '');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!login) return;
    setLoading(true);
    apiRequest<{ login: string; fullName: string; repos: RetroMemorialItem[] }>(
      `/api/retromemorial/user/${encodeURIComponent(login)}`,
    )
      .then((res) => {
        setFullName(res.fullName);
        setRepos(res.repos);
      })
      .finally(() => setLoading(false));
  }, [login]);

  return (
    <RetroLayout>
      <div className="mx-auto max-w-5xl px-3 sm:px-6 space-y-6">
        <div className="retro-panel rounded-2xl p-6 flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <User className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-bold text-white">{fullName}</h1>
            <p className="text-xs font-mono text-zinc-400">@{login}</p>
          </div>
        </div>

        {loading ? (
          <LoadingState rows={3} />
        ) : repos.length === 0 ? (
          <EmptyState
            title="Nenhum repositório público"
            description="Este contribuidor ainda não possui repositórios públicos aprovados."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {repos.map((r) => (
              <Link
                key={r.id}
                to={`/retromemorial/r/${encodeURIComponent(r.owner_login || login || 'comunidade')}/${encodeURIComponent(r.slug)}`}
                className="retro-panel rounded-xl p-5 hover:border-emerald-400/40 transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>{r.category}</span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Star className="h-3.5 w-3.5 text-yellow-400" /> {r.stars_count || 0}
                  </span>
                </div>
                <h2 className="mt-1.5 font-heading text-base font-bold text-white">{r.title}</h2>
                <p className="mt-1 text-xs text-zinc-400 line-clamp-2">{r.description}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </RetroLayout>
  );
}

export function RetroAdminPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<'repos' | 'contribs' | 'reports'>('repos');
  const [items, setItems] = useState<RetroMemorialItem[]>([]);
  const [contribs, setContribs] = useState<RetroMemorialContribution[]>([]);
  const [reports, setReports] = useState<RetroMemorialReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        items: RetroMemorialItem[];
        contributions: RetroMemorialContribution[];
        reports: RetroMemorialReport[];
      }>('/api/admin/retromemorial/queue', {}, true);
      setItems(res.items);
      setContribs(res.contributions);
      setReports(res.reports || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar fila de curadoria.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && profile?.role === 'admin') {
      loadQueue();
    }
  }, [user, profile, loadQueue]);

  if (!authLoading && !user) return <Navigate to="/login" replace />;
  if (!authLoading && profile && profile.role !== 'admin') return <Navigate to="/retromemorial" replace />;

  const moderateItem = async (id: string, status: 'approved' | 'rejected') => {
    await apiRequest(`/api/admin/retromemorial/${id}/moderate`, { method: 'PATCH', body: JSON.stringify({ status }) }, true);
    loadQueue();
  };

  const moderateContrib = async (id: string, status: 'merged' | 'rejected') => {
    await apiRequest(`/api/admin/retromemorial/contributions/${id}/moderate`, { method: 'PATCH', body: JSON.stringify({ status }) }, true);
    loadQueue();
  };

  const resolveReport = async (id: string, status: 'resolved' | 'dismissed') => {
    await apiRequest(`/api/admin/retromemorial/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }, true);
    loadQueue();
  };

  return (
    <RetroLayout>
      <div className="mx-auto max-w-6xl px-3 sm:px-6 space-y-5">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-emerald-300" aria-hidden="true" />
          <h1 className="font-heading text-xl font-extrabold text-white">Curadoria RetroMemorial</h1>
        </div>
        <p className="text-sm text-zinc-400">
          Repositórios submetidos, contribuições versionadas e denúncias da comunidade.
        </p>

        <div className="flex gap-1 border-b border-white/10">
          {(
            [
              { id: 'repos', label: `Repositórios (${items.length})` },
              { id: 'contribs', label: `Contribuições (${contribs.length})` },
              { id: 'reports', label: `Denúncias (${reports.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3 py-2 text-xs font-medium cursor-pointer ${
                tab === t.id ? 'border-emerald-400 text-white' : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading || authLoading ? (
          <LoadingState rows={3} />
        ) : error ? (
          <ErrorBanner message={error} onRetry={loadQueue} />
        ) : (
          <div className="space-y-3">
            {tab === 'repos' &&
              items.map((it) => (
                <div key={it.id} className="retro-panel rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-zinc-400">
                      {it.owner_login}/{it.slug} · {it.status}
                    </p>
                    <h2 className="font-semibold text-white mt-0.5">{it.title}</h2>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{it.description}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => moderateItem(it.id, 'approved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" /> Aprovar
                    </button>
                    <button
                      type="button"
                      onClick={() => moderateItem(it.id, 'rejected')}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-900/70 px-3 py-1.5 text-xs text-red-300 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" /> Recusar
                    </button>
                  </div>
                </div>
              ))}

            {tab === 'contribs' &&
              contribs.map((c) => (
                <div key={c.id} className="retro-panel rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-emerald-300">
                      #{c.commit_hash} · {c.change_type} · {c.status}
                    </p>
                    <h2 className="font-semibold text-white mt-0.5">{c.summary}</h2>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => moderateContrib(c.id, 'merged')}
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer"
                    >
                      Mesclar
                    </button>
                    <button
                      type="button"
                      onClick={() => moderateContrib(c.id, 'rejected')}
                      className="rounded-lg border border-red-900/70 px-3 py-1.5 text-xs text-red-300 cursor-pointer"
                    >
                      Recusar
                    </button>
                  </div>
                </div>
              ))}

            {tab === 'reports' &&
              (reports.length === 0 ? (
                <p className="text-sm text-zinc-400">Nenhuma denúncia registrada.</p>
              ) : (
                reports.map((r) => (
                  <div key={r.id} className="retro-panel rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono text-amber-300">
                        {r.reason} · Status: {r.status}
                      </p>
                      <p className="text-sm font-medium text-white mt-1">
                        Repositório: {r.retromemorial_items?.title || r.item_id}
                      </p>
                      <p className="text-xs text-zinc-400 mt-1">{r.details}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => resolveReport(r.id, 'resolved')}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer"
                      >
                        Resolver
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveReport(r.id, 'dismissed')}
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
                      >
                        Descartar
                      </button>
                    </div>
                  </div>
                ))
              ))}
          </div>
        )}
      </div>
    </RetroLayout>
  );
}
