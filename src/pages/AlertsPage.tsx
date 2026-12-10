import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  BellOff,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  History,
  Megaphone,
  Newspaper,
  Search,
  Smartphone,
} from 'lucide-react';
import { ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import type { AlertItem, NewsItem } from '../types/nostaltv';

type FilterTab = 'all' | 'alerts' | 'custom_message' | 'news';

const DEVICE_GUIDES = [
  {
    id: 'android',
    title: 'Android (Chrome)',
    body: 'Abra o site no Chrome, entre na sua conta e toque em “Ativar notificações”. Aceite a permissão quando o navegador perguntar. Se a permissão já tiver sido negada, toque no cadeado ao lado do endereço, libere as notificações e recarregue a página.',
  },
  {
    id: 'iphone',
    title: 'iPhone e iPad (Safari)',
    body: 'No iPhone, as notificações web exigem o site adicionado à tela de início: toque em Compartilhar, escolha “Adicionar à Tela de Início” e abra o site por esse ícone. Depois entre na conta e toque em “Ativar notificações”, aceitando a permissão (iOS 16.4 ou superior).',
  },
  {
    id: 'desktop',
    title: 'Computador (Chrome, Edge e Firefox)',
    body: 'Clique no botão “Ativar notificações” acima e confirme no aviso do navegador. Caso tenha bloqueado antes, acesse as permissões pelo ícone de cadeado na barra de endereço.',
  },
];

export function AlertsPage() {
  const { user, profile, refreshProfile } = useAuth();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [openGuide, setOpenGuide] = useState<string | null>('android');

  // Push consent state
  const browserSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    browserSupported ? Notification.permission : 'default',
  );
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);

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

  const handleToggleConsent = async (enable: boolean) => {
    if (!user) return;
    setPushBusy(true);
    setPushMessage(null);
    try {
      if (enable && browserSupported && Notification.permission === 'default') {
        const result = await Notification.requestPermission();
        setPermission(result);
        if (result === 'denied') {
          setPushMessage('Permissão bloqueada pelo navegador. Libere nas configurações do site.');
          setPushBusy(false);
          return;
        }
      }
      await apiRequest(
        '/api/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            full_name: profile?.full_name || '',
            bio: profile?.bio || '',
            preferred_quality: profile?.preferred_quality || 'auto',
            notifications_enabled: enable,
          }),
        },
        true,
      );
      await refreshProfile();
      setPushMessage(enable ? 'Preferência de recebimento de alertas ativada.' : 'Alertas desativados na sua conta.');
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : 'Não foi possível salvar preferência.');
    } finally {
      setPushBusy(false);
    }
  };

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
        return n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q) || n.category.toLowerCase().includes(q);
      }
      return true;
    });
  }, [news, tab, query]);

  return (
    <section className="max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-5">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2 text-white">
          <Bell className="w-7 h-7 text-emerald-400" aria-hidden="true" />
          Alertas NostalTV
        </h1>
        <p className="text-zinc-400 text-sm mt-1">
          Notícias, comunicados e avisos importantes direto no seu dispositivo. Você escolhe o que quer receber e pode desativar quando quiser.
        </p>
      </div>

      {/* Card 1: Consentimento de Notificações Push */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        {!browserSupported ? (
          <p className="text-sm text-zinc-400">
            Este navegador não oferece suporte nativo à API de notificações push. Você ainda pode acompanhar todo o histórico abaixo.
          </p>
        ) : !user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-heading font-semibold text-zinc-100">Ative alertas personalizados</h2>
              <p className="text-sm text-zinc-400 mt-0.5">
                Entre em sua conta para gerenciar o consentimento de notificações e receber avisos da rede.
              </p>
            </div>
            <Link
              to="/login"
              className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white whitespace-nowrap self-start"
            >
              Entrar na conta
            </Link>
          </div>
        ) : permission === 'denied' ? (
          <div className="space-y-2">
            <h2 className="font-heading font-semibold text-amber-300 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
              Notificações bloqueadas neste navegador
            </h2>
            <p className="text-sm text-zinc-400">
              A permissão foi negada anteriormente. Abra as configurações do site no navegador (ícone de cadeado ao lado do endereço), libere as notificações e recarregue a página.
            </p>
          </div>
        ) : profile?.notifications_enabled && permission === 'granted' ? (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-heading font-semibold text-zinc-100">
                  Notificações ativadas neste dispositivo
                </h2>
                <p className="text-sm text-zinc-400">
                  Seu consentimento está registrado e preparado para o recebimento de alertas oficiais da NostalTV.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={pushBusy}
              onClick={() => handleToggleConsent(false)}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            >
              <BellOff className="w-4 h-4" aria-hidden="true" />
              Desativar notificações
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Bell className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-heading font-semibold text-zinc-100">
                  Receber notificações e comunicados
                </h2>
                <p className="text-sm text-zinc-400">
                  Com o seu consentimento, notificaremos novos comunicados, estreias na grade e avisos importantes.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={pushBusy}
              onClick={() => handleToggleConsent(true)}
              className="inline-flex items-center gap-2 rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              Ativar notificações
            </button>
          </div>
        )}
        {pushMessage && <p className="text-xs text-emerald-300">{pushMessage}</p>}
      </div>

      {/* Card 2: Histórico de Notificações, Comunicados e Notícias */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-heading font-semibold flex items-center gap-2 text-zinc-100">
              <History className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              Histórico de notificações e notícias
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Últimos alertas, mensagens personalizadas e boletins enviados pela equipe da NostalTV.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1 self-start">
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
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  tab === item.id ? 'gradient-brand text-white' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar avisos e notícias..."
            className="w-full rounded-lg border border-zinc-800 bg-[#09090b] pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
          />
        </div>

        {loading && <LoadingState rows={3} />}
        {error && <ErrorBanner message={error} onRetry={loadFeed} />}

        {!loading && !error && filteredAlerts.length === 0 && filteredNews.length === 0 && (
          <p className="text-sm text-zinc-400 py-4 text-center">
            {configured
              ? 'Nenhuma notificação ou notícia publicada até agora.'
              : 'Histórico temporariamente indisponível.'}
          </p>
        )}

        {!loading && !error && (filteredAlerts.length > 0 || filteredNews.length > 0) && (
          <ul className="space-y-3">
            {filteredAlerts.map((a) => {
              const Icon = a.alert_type === 'custom_message' ? Megaphone : a.severity === 'urgent' ? AlertCircle : Bell;
              return (
                <li key={a.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {a.severity === 'urgent' ? 'Urgente' : a.severity === 'warning' ? 'Atenção' : 'Informativo'}
                    </span>
                    <time className="font-mono">{new Date(a.created_at).toLocaleString('pt-BR')}</time>
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-100">{a.title}</h3>
                  <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">{a.message}</p>
                </li>
              );
            })}

            {filteredNews.map((n) => (
              <li key={n.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-medium text-blue-400">
                    <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
                    {n.category} · {n.source_provider}
                  </span>
                  <time className="font-mono">{new Date(n.published_at).toLocaleDateString('pt-BR')}</time>
                </div>
                <h3 className="text-sm font-semibold text-zinc-100">{n.title}</h3>
                <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">{n.content}</p>
                {n.external_url && (
                  <a
                    href={n.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline pt-1"
                  >
                    Ler na fonte original <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Card 3: Como ativar no seu dispositivo */}
      <div className="glass-card rounded-2xl p-5">
        <h2 className="font-heading font-semibold flex items-center gap-2 mb-1 text-zinc-100">
          <Smartphone className="w-5 h-5 text-emerald-400" aria-hidden="true" />
          Como ativar no seu dispositivo
        </h2>
        <p className="text-xs text-zinc-400 mb-3">
          As notificações dependem do navegador e das permissões do sistema.
        </p>

        <div className="divide-y divide-zinc-800/80">
          {DEVICE_GUIDES.map((guide) => {
            const isOpen = openGuide === guide.id;
            return (
              <div key={guide.id}>
                <button
                  type="button"
                  onClick={() => setOpenGuide(isOpen ? null : guide.id)}
                  className="w-full flex items-center justify-between py-3 text-left text-sm font-medium text-zinc-200 hover:text-white cursor-pointer"
                >
                  <span>{guide.title}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && <p className="pb-3 text-sm text-zinc-400 leading-relaxed">{guide.body}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
