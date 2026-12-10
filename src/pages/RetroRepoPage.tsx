import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Flag,
  GitCommitHorizontal,
  GitPullRequest,
  ShieldAlert,
  Star,
} from 'lucide-react';
import { RetroLayout } from '../components/retromemorial/RetroLayout';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import type { RetroMemorialContribution, RetroMemorialItem } from '../types/nostaltv';

export function RetroRepoPage() {
  const { owner, name, id } = useParams();
  const { user } = useAuth();

  const [item, setItem] = useState<RetroMemorialItem | null>(null);
  const [contributions, setContributions] = useState<RetroMemorialContribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'readme' | 'commits' | 'contribute' | 'report'>('readme');

  // Star state
  const [starsCount, setStarsCount] = useState(0);
  const [starring, setStarring] = useState(false);

  // Pull request contribution form
  const [prType, setPrType] = useState<'metadata_edit' | 'restoration' | 'transcription'>('restoration');
  const [prSummary, setPrSummary] = useState('');
  const [prNotes, setPrNotes] = useState('');
  const [prSending, setPrSending] = useState(false);
  const [prMessage, setPrMessage] = useState<string | null>(null);

  // Report form
  const [repReason, setRepReason] = useState('Direitos autorais / Licença');
  const [repDetails, setRepDetails] = useState('');
  const [repSending, setRepSending] = useState(false);
  const [repMessage, setRepMessage] = useState<string | null>(null);

  const loadRepo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const endpoint =
        owner && name
          ? `/api/retromemorial/repo/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`
          : `/api/retromemorial/${encodeURIComponent(id || '')}`;
      const res = await apiRequest<{ item: RetroMemorialItem; contributions: RetroMemorialContribution[] }>(endpoint);
      setItem(res.item);
      setStarsCount(res.item.stars_count || 0);
      setContributions(res.contributions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Repositório não encontrado.');
      setItem(null);
    } finally {
      setLoading(false);
    }
  }, [owner, name, id]);

  useEffect(() => {
    loadRepo();
  }, [loadRepo]);

  const handleToggleStar = async () => {
    if (!item || !user || starring) return;
    setStarring(true);
    try {
      const res = await apiRequest<{ starred: boolean; stars_count: number }>(
        `/api/retromemorial/${item.id}/star`,
        { method: 'POST' },
        true,
      );
      setStarsCount(res.stars_count);
    } catch {
      // Ignore transient error
    } finally {
      setStarring(false);
    }
  };

  const handleContribute = async (e: FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setPrSending(true);
    setPrMessage(null);
    try {
      await apiRequest(
        `/api/retromemorial/${item.id}/contributions`,
        {
          method: 'POST',
          body: JSON.stringify({ change_type: prType, summary: prSummary, notes: prNotes }),
        },
        true,
      );
      setPrSummary('');
      setPrNotes('');
      setPrMessage('Contribuição enviada para revisão da curadoria.');
    } catch (err) {
      setPrMessage(err instanceof Error ? err.message : 'Erro ao enviar contribuição.');
    } finally {
      setPrSending(false);
    }
  };

  const handleReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setRepSending(true);
    setRepMessage(null);
    try {
      await apiRequest(
        `/api/retromemorial/${item.id}/report`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: repReason, details: repDetails }),
        },
        true,
      );
      setRepDetails('');
      setRepMessage('Denúncia registrada para análise da moderação.');
    } catch (err) {
      setRepMessage(err instanceof Error ? err.message : 'Erro ao registrar denúncia.');
    } finally {
      setRepSending(false);
    }
  };

  const repoOwner = item?.owner_login || item?.profiles?.login || owner || 'comunidade';

  return (
    <RetroLayout>
      <div className="mx-auto max-w-5xl px-3 sm:px-6 space-y-6">
        <Link
          to="/retromemorial"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Explorar repositórios
        </Link>

        {loading && <LoadingState rows={4} />}
        {error && !loading && <ErrorBanner message={error} onRetry={loadRepo} />}

        {!loading && !error && !item && (
          <EmptyState
            title="Repositório não encontrado"
            description="Este acervo pode não existir ou ainda estar aguardando aprovação da curadoria."
          />
        )}

        {!loading && item && (
          <div className="space-y-6">
            {/* Cabeçalho estilo GitHub */}
            <div className="retro-panel rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-mono">
                    <Link
                      to={`/retromemorial/u/${encodeURIComponent(repoOwner)}`}
                      className="text-emerald-300 hover:underline"
                    >
                      {repoOwner}
                    </Link>
                    <span className="text-zinc-500">/</span>
                    <span className="font-semibold text-white">{item.slug}</span>
                  </div>
                  <h1 className="mt-1.5 font-heading text-2xl font-extrabold text-white">
                    {item.title}
                  </h1>
                  <p className="mt-1 text-xs font-mono text-zinc-400">
                    {item.category}
                    {item.era_year ? ` · ${item.era_year}` : ''}
                    {item.origin ? ` · ${item.origin}` : ''}
                    {` · ${item.license}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleStar}
                    disabled={!user || starring}
                    title={user ? 'Dar estrela ao repositório' : 'Entre para favoritar'}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-100 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
                  >
                    <Star className="h-3.5 w-3.5 text-yellow-400" aria-hidden="true" />
                    <span>Estrelas</span>
                    <span className="font-mono text-emerald-300">{starsCount}</span>
                  </button>

                  {item.file_url && (
                    <a
                      href={item.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </a>
                  )}
                </div>
              </div>

              {item.checksum_sha256 && (
                <div className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-[11px] font-mono text-zinc-400 break-all">
                  SHA-256: {item.checksum_sha256}
                </div>
              )}

              {/* Abas */}
              <div className="flex flex-wrap gap-1 border-t border-white/10 pt-4">
                {(
                  [
                    { id: 'readme', label: 'Acervo e README' },
                    { id: 'commits', label: `Histórico (${contributions.length})` },
                    { id: 'contribute', label: 'Propor contribuição' },
                    { id: 'report', label: 'Denunciar' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      activeTab === t.id
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Conteúdo da aba selecionada */}
            {activeTab === 'readme' && (
              <div className="retro-panel rounded-2xl p-6 space-y-4">
                <h2 className="font-heading text-base font-bold text-white">Documentação do Acervo</h2>
                <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
                  {item.readme_content || item.description}
                </p>
              </div>
            )}

            {activeTab === 'commits' && (
              <div className="retro-panel rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <GitCommitHorizontal className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  Histórico de Atualizações
                </div>
                {contributions.length === 0 ? (
                  <p className="text-sm text-zinc-400">Nenhuma atualização mesclada ainda.</p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {contributions.map((c) => (
                      <div key={c.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                        <div>
                          <p className="font-semibold text-zinc-100">{c.summary}</p>
                          <p className="text-zinc-400 mt-0.5">
                            {c.profiles?.full_name || c.profiles?.login || 'Colaborador'} · {c.change_type} ·{' '}
                            {new Date(c.created_at).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                        <span className="font-mono text-emerald-300 shrink-0">#{c.commit_hash}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'contribute' && (
              <div className="retro-panel rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <GitPullRequest className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  Propor Melhoria ou Restauração
                </div>
                {!user ? (
                  <p className="text-sm text-zinc-400">
                    <Link to="/login" className="text-emerald-300 hover:underline">
                      Entre em sua conta
                    </Link>{' '}
                    para enviar contribuições a este repositório.
                  </p>
                ) : (
                  <form onSubmit={handleContribute} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={prType}
                        onChange={(e) => setPrType(e.target.value as typeof prType)}
                        className="rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-xs text-zinc-100"
                      >
                        <option value="restoration">Restauração / Limpeza</option>
                        <option value="transcription">Transcrição / Legenda</option>
                        <option value="metadata_edit">Correção de Metadados</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={prSummary}
                        onChange={(e) => setPrSummary(e.target.value)}
                        placeholder="Resumo da contribuição"
                        className="rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-xs text-zinc-100"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={prNotes}
                      onChange={(e) => setPrNotes(e.target.value)}
                      placeholder="Descreva a fonte, método técnico ou alterações sugeridas..."
                      className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-xs text-zinc-100"
                    />
                    <button
                      type="submit"
                      disabled={prSending}
                      className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                    >
                      {prSending ? 'Enviando...' : 'Enviar contribuição'}
                    </button>
                    {prMessage && <p className="text-xs text-emerald-300">{prMessage}</p>}
                  </form>
                )}
              </div>
            )}

            {activeTab === 'report' && (
              <div className="retro-panel rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  Denunciar Material à Curadoria
                </div>
                {!user ? (
                  <p className="text-sm text-zinc-400">
                    <Link to="/login" className="text-emerald-300 hover:underline">
                      Entre em sua conta
                    </Link>{' '}
                    para registrar uma denúncia formal.
                  </p>
                ) : (
                  <form onSubmit={handleReport} className="space-y-3">
                    <select
                      value={repReason}
                      onChange={(e) => setRepReason(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-xs text-zinc-100"
                    >
                      <option value="Direitos autorais / Licença">Direitos autorais / Licença incorreta</option>
                      <option value="Arquivo corrompido ou inseguro">Arquivo corrompido ou inseguro</option>
                      <option value="Metadados falsos ou spam">Metadados falsos ou spam</option>
                    </select>
                    <textarea
                      rows={3}
                      required
                      value={repDetails}
                      onChange={(e) => setRepDetails(e.target.value)}
                      placeholder="Explique o motivo da denúncia para análise da moderação..."
                      className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-3 py-2 text-xs text-zinc-100"
                    />
                    <button
                      type="submit"
                      disabled={repSending}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      {repSending ? 'Enviando...' : 'Enviar denúncia'}
                    </button>
                    {repMessage && <p className="text-xs text-emerald-300">{repMessage}</p>}
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </RetroLayout>
  );
}
