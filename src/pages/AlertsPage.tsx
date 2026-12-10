import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Bell, ExternalLink, Megaphone, Newspaper, Search } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { apiRequest } from '../lib/api';
import type { AlertItem, NewsItem } from '../types/nostaltv';

type FilterTab = 'all' | 'alerts' | 'news' | 'custom_message';

export function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ configured: boolean; alerts: AlertItem[]; news: NewsItem[] }>('/api/alerts');
      setConfigured(res.configured);
      setAlerts(res.alerts);
      setNews(res.news);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar central de alertas e notícias.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const filteredAlerts = useMemo(() => {
    if (tab === 'news') return [];
    return alerts.filter((a) => {
      if (tab === 'custom_message' && a.alert_type !== 'custom_message') return false;
      if (tab === 'alerts' && a.alert_type === 'custom_message') return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return a.title.toLowerCase().includes(q) || a.message.toLowerCase().includes(q);
      }
      return true;
    });
  }, [alerts, tab, query]);

  const filteredNews = useMemo(() => {
    if (tab === 'alerts' || tab === 'custom_message') return [];
    return news.filter((n) => {
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [news, tab, query]);

  const renderSeverityLabel = (severity: AlertItem['severity']) => {
    if (severity === 'urgent') return { text: 'Urgente', cls: 'text-red-400' };
    if (severity === 'warning') return { text: 'Atenção', cls: 'text-amber-400' };
    return { text: 'Informativo', cls: 'text-blue-400' };
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-800/80 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
            Central de Alertas, Comunicados e Notícias
          </h1>
          <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
            Avisos operacionais, mensagens personalizadas da equipe e boletins jornalísticos integrados ao painel administrativo e preparados para APIs externas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0D121B] p-1">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'alerts', label: 'Alertas' },
                { id: 'custom_message', label: 'Comunicados' },
                { id: 'news', label: 'Notícias' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  tab === item.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Busca */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtrar alertas, comunicados ou notícias..."
          className="w-full rounded-lg border border-slate-800 bg-[#0D121B] pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {loading && <LoadingState rows={4} />}
      {error && <ErrorBanner message={error} onRetry={loadFeed} />}

      {!loading && !error && filteredAlerts.length === 0 && filteredNews.length === 0 && (
        <EmptyState
          title={configured ? 'Nenhum registro encontrado' : 'Aguardando conexão com Supabase'}
          description={
            configured
              ? 'Não há alertas, comunicados ou notícias correspondentes ao filtro atual.'
              : 'Configure o Supabase para publicar comunicados, alertas e notícias em tempo real.'
          }
        />
      )}

      {/* Seção de Alertas e Comunicados */}
      {!loading && !error && filteredAlerts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-slate-100">
            Alertas e Comunicados Ativos
          </h2>
          <div className="space-y-3">
            {filteredAlerts.map((alert) => {
              const sev = renderSeverityLabel(alert.severity);
              const Icon = alert.alert_type === 'custom_message' ? Megaphone : alert.severity === 'urgent' ? AlertCircle : Bell;
              return (
                <article
                  key={alert.id}
                  className="rounded-xl border border-slate-800/90 bg-[#0D121B] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 ${sev.cls}`} aria-hidden="true" />
                      <span className={`font-semibold ${sev.cls}`}>{sev.text}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-400">
                        {alert.alert_type === 'custom_message'
                          ? 'Mensagem Personalizada'
                          : alert.alert_type === 'broadcast'
                          ? 'Transmissão'
                          : 'Sistema'}
                      </span>
                    </div>
                    <time className="font-mono text-slate-500">
                      {new Date(alert.created_at).toLocaleString('pt-BR')}
                    </time>
                  </div>
                  <h3 className="mt-2.5 font-display text-lg font-semibold text-slate-100">
                    {alert.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-300 whitespace-pre-line">
                    {alert.message}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Seção de Notícias */}
      {!loading && !error && filteredNews.length > 0 && (
        <section className="space-y-4 pt-2">
          <h2 className="font-display text-xl font-semibold text-slate-100">
            Boletins e Notícias
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredNews.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-800/90 bg-[#0D121B] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Newspaper className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.source_provider}</span>
                    <span aria-hidden="true">·</span>
                    <time className="font-mono">{new Date(item.published_at).toLocaleDateString('pt-BR')}</time>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold text-slate-100">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300 whitespace-pre-line">
                    {item.content}
                  </p>
                </div>
                {item.external_url && (
                  <div className="mt-5 pt-4 border-t border-slate-800/70">
                    <a
                      href={item.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300"
                    >
                      Acessar fonte externa
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
