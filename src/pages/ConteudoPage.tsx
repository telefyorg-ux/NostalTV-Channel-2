import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Film, Radio, Search, Tv } from 'lucide-react';
import { HlsPlayer } from '../components/streaming/HlsPlayer';
import { EmptyState, ErrorBanner, LoadingState, MediaFrame } from '../components/ui/StateViews';
import { apiRequest } from '../lib/api';
import type { Channel } from '../types/nostaltv';

const CATEGORIES = [
  'Todos',
  'Esportes',
  'Infantil',
  'Documentários',
  'Filmes e Séries',
  'Notícias',
  'Canais Abertos',
  'Variedades',
  'Outros',
];

export function ConteudoPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [search, setSearch] = useState('');

  // Ferramenta diagnóstica opcional de URL HLS própria
  const [showTester, setShowTester] = useState(false);
  const [testInput, setTestInput] = useState('');
  const [testUrl, setTestUrl] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const loadChannels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ configured: boolean; channels: Channel[] }>('/api/channels');
      setConfigured(res.configured);
      setChannels(res.channels);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar catálogo de conteúdo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  const filtered = useMemo(() => {
    return channels.filter((c) => {
      const matchCat = selectedCategory === 'Todos' || c.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [channels, selectedCategory, search]);

  const handleTestStream = (e: FormEvent) => {
    e.preventDefault();
    setTestError(null);
    const trimmed = testInput.trim();
    if (!trimmed) {
      setTestUrl(null);
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setTestError('Informe uma URL HTTP ou HTTPS válida.');
        return;
      }
      setTestUrl(parsed.toString());
    } catch {
      setTestError('Formato de URL inválido.');
    }
  };

  const innerContent = (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2 text-white">
              <Tv className="w-7 h-7 text-emerald-400" aria-hidden="true" />
              Catálogo de Conteúdo
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Escolha um canal de TV online ou filme do catálogo e aproveite.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowTester((v) => !v)}
            className="text-xs font-medium text-emerald-400 hover:underline self-start sm:self-auto cursor-pointer"
          >
            {showTester ? 'Ocultar teste de fluxo HLS' : 'Testar URL HLS (.m3u8) própria'}
          </button>
        </div>

        <div className="relative max-w-xl">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Procurar conteúdo..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 pl-10 pr-4 h-11 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'gradient-brand text-white'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100 border border-zinc-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {showTester && (
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <form onSubmit={handleTestStream} className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="https://seu-servidor.exemplo/transmissao.m3u8"
              className="flex-1 rounded-lg border border-zinc-800 bg-[#09090b] px-3.5 py-2 text-sm text-zinc-100"
            />
            <button
              type="submit"
              className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              Reproduzir HLS
            </button>
          </form>
          {testError && <p className="text-xs text-red-400">{testError}</p>}
          {testUrl && <HlsPlayer streamUrl={testUrl} channelName="Fluxo HLS Personalizado" isLive />}
        </div>
      )}

      {loading && <LoadingState rows={4} />}
      {error && <ErrorBanner message={error} onRetry={loadChannels} />}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          icon="media"
          title={configured ? 'Nenhum conteúdo encontrado' : 'Catálogo indisponível no momento'}
          description={
            selectedCategory !== 'Todos' || search
              ? 'Nenhum canal corresponde à sua busca ou categoria selecionada.'
              : 'Os canais cadastrados no painel administrativo aparecerão aqui.'
          }
        />
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => navigate(`/assistir/${ch.id}`)}
              className="glass-card rounded-2xl overflow-hidden text-left group hover:border-emerald-500/50 transition-colors cursor-pointer"
            >
              <div className="aspect-video bg-zinc-900 relative overflow-hidden">
                <MediaFrame
                  src={ch.poster_url || '/src/assets/images/nostaltv_signal_studio_1796925190152.jpg'}
                  alt={ch.name}
                  fallbackTitle={ch.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                {ch.is_live && ch.stream_url && (
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    <Radio className="w-3 h-3" aria-hidden="true" /> Ao vivo
                  </span>
                )}
              </div>
              <div className="p-3.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                  <span>Canal {String(ch.channel_number).padStart(2, '0')}</span>
                  <span className="truncate">{ch.category}</span>
                </div>
                <h2 className="mt-1 font-semibold text-sm text-zinc-100 truncate group-hover:text-emerald-300 transition-colors">
                  {ch.name}
                </h2>
                {ch.description && (
                  <p className="mt-1 text-xs text-zinc-400 line-clamp-1">{ch.description}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
      {innerContent}
    </section>
  );
}
