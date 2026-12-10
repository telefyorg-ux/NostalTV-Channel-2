import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Book,
  FileCode2,
  FileText,
  Film,
  Music,
  Plus,
  Sparkles,
  Star,
} from 'lucide-react';
import { RetroLayout } from '../components/retromemorial/RetroLayout';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { apiRequest } from '../lib/api';
import type { MemorialCategory, RetroMemorialItem } from '../types/nostaltv';

const CATEGORIES: { id: 'all' | MemorialCategory; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'musica', label: 'Músicas' },
  { id: 'livro', label: 'Livros' },
  { id: 'arquivo', label: 'Arquivos' },
  { id: 'video', label: 'Vídeos' },
  { id: 'documento', label: 'Documentos' },
  { id: 'software', label: 'Software' },
];

export function RetroMemorialPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const activeCat = (searchParams.get('cat') as 'all' | MemorialCategory) || 'all';

  const [items, setItems] = useState<RetroMemorialItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRepos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (activeCat && activeCat !== 'all') params.set('category', activeCat);
      if (query) params.set('q', query);
      const res = await apiRequest<{ configured: boolean; items: RetroMemorialItem[]; counts: Record<string, number> }>(
        `/api/retromemorial?${params.toString()}`,
      );
      setConfigured(res.configured);
      setItems(res.items);
      setCounts(res.counts || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar repositórios do RetroMemorial.');
    } finally {
      setLoading(false);
    }
  }, [activeCat, query]);

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  const setCategoryFilter = (cat: 'all' | MemorialCategory) => {
    const next = new URLSearchParams(searchParams);
    if (cat === 'all') next.delete('cat');
    else next.set('cat', cat);
    setSearchParams(next);
  };

  const renderCategoryIcon = (cat: MemorialCategory) => {
    switch (cat) {
      case 'musica':
        return Music;
      case 'livro':
        return Book;
      case 'video':
        return Film;
      case 'documento':
        return FileText;
      case 'software':
        return FileCode2;
      default:
        return Archive;
    }
  };

  return (
    <RetroLayout>
      <div className="mx-auto max-w-7xl px-3 sm:px-6 space-y-8">
        {/* Hero GitHub-style do RetroMemorial */}
        <section className="retro-grid relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-8 sm:px-8 sm:py-10">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            preservação digital colaborativa
          </p>
          <h1 className="mt-3 max-w-2xl font-heading text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            Um GitHub para acervos digitais que merecem continuar existindo.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Crie repositórios com histórico de versões, registros de integridade, contribuições e discussões. Todo acervo tem licença declarada, arquivos versionados e download real.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to="/retromemorial/novo"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Criar repositório
            </Link>
            <Link
              to="/retromemorial/painel"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-100 hover:bg-white/10 transition-colors"
            >
              Meus acervos
            </Link>
          </div>
        </section>

        {/* Filtros por categoria */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  activeCat === cat.id
                    ? 'bg-emerald-500 text-zinc-950 font-semibold'
                    : 'border border-white/10 bg-white/[0.03] text-zinc-300 hover:text-white'
                }`}
              >
                {cat.label}
                {cat.id !== 'all' && counts[cat.id] ? ` (${counts[cat.id]})` : ''}
              </button>
            ))}
          </div>

          {query && (
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>Busca: “{query}”</span>
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="text-emerald-400 hover:underline cursor-pointer"
              >
                Limpar
              </button>
            </div>
          )}
        </div>

        {/* Repositórios */}
        {loading && <LoadingState rows={4} />}
        {error && <ErrorBanner message={error} onRetry={loadRepos} />}

        {!loading && !error && items.length === 0 && (
          <EmptyState
            title="Nenhum repositório público encontrado"
            description={
              configured
                ? 'Seja o primeiro a publicar um repositório histórico para preservação comunitária.'
                : 'O acervo comunitário aparecerá aqui assim que novos repositórios forem aprovados.'
            }
            action={
              <Link
                to="/retromemorial/novo"
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Criar primeiro repositório
              </Link>
            }
          />
        )}

        {!loading && !error && items.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((repo) => {
              const Icon = renderCategoryIcon(repo.category);
              const owner = repo.owner_login || repo.profiles?.login || 'comunidade';
              return (
                <article
                  key={repo.id}
                  className="retro-panel rounded-xl p-5 flex flex-col justify-between hover:border-emerald-400/40 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <Link
                        to={`/retromemorial/u/${encodeURIComponent(owner)}`}
                        className="font-mono text-emerald-300 hover:underline truncate"
                      >
                        {owner}
                      </Link>
                      <span className="inline-flex items-center gap-1 font-mono text-zinc-400">
                        <Star className="h-3.5 w-3.5 text-yellow-400" aria-hidden="true" />
                        {repo.stars_count || 0}
                      </span>
                    </div>

                    <Link
                      to={`/retromemorial/r/${encodeURIComponent(owner)}/${encodeURIComponent(repo.slug)}`}
                      className="mt-1.5 block font-heading text-base font-bold text-white hover:text-emerald-300 transition-colors truncate"
                    >
                      {repo.title}
                    </Link>

                    <p className="mt-2 text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                      {repo.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      {repo.category}
                      {repo.era_year ? ` · ${repo.era_year}` : ''}
                    </span>
                    <span className="font-mono truncate max-w-[140px]">{repo.license}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </RetroLayout>
  );
}
