import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  Bell,
  Calendar,
  Check,
  LogOut,
  Newspaper,
  Plug,
  Radio,
  ShieldAlert,
  Trash2,
  Tv,
  User,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/layout/Navbar';
import { ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import type {
  AdminStats,
  AlertItem,
  Channel,
  ChannelSchedule,
  IntegrationProvider,
  LiveStreamConfig,
  NewsItem,
  Profile,
  RetroMemorialContribution,
  RetroMemorialItem,
  RetroMemorialReport,
  UserRole,
} from '../types/nostaltv';

type AdminSection =
  | 'dashboard'
  | 'transmissoes'
  | 'conteudo'
  | 'programacao'
  | 'comunicacao'
  | 'users'
  | 'retromemorial'
  | 'integrations';

export function AdminPage() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const [section, setSection] = useState<AdminSection>('dashboard');

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [schedules, setSchedules] = useState<ChannelSchedule[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [memorialItems, setMemorialItems] = useState<RetroMemorialItem[]>([]);
  const [memorialContribs, setMemorialContribs] = useState<RetroMemorialContribution[]>([]);
  const [memorialReports, setMemorialReports] = useState<RetroMemorialReport[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationProvider[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Live Stream Form (Home)
  const [liveTitle, setLiveTitle] = useState('');
  const [liveDesc, setLiveDesc] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [liveActive, setLiveActive] = useState(false);

  // Channel Form
  const [chNumber, setChNumber] = useState('');
  const [chName, setChName] = useState('');
  const [chCategory, setChCategory] = useState('Canais Abertos');
  const [chStreamUrl, setChStreamUrl] = useState('');
  const [chDescription, setChDescription] = useState('');
  const [chIsLive, setChIsLive] = useState(false);

  // Schedule Form
  const [schedChannelId, setSchedChannelId] = useState('');
  const [schedTitle, setSchedTitle] = useState('');
  const [schedStart, setSchedStart] = useState('');
  const [schedEnd, setSchedEnd] = useState('');

  // Alert Form
  const [alTitle, setAlTitle] = useState('');
  const [alMessage, setAlMessage] = useState('');
  const [alSeverity, setAlSeverity] = useState<'info' | 'warning' | 'urgent'>('info');
  const [alType, setAlType] = useState<'system' | 'broadcast' | 'community' | 'custom_message'>('system');

  // News Form
  const [nwTitle, setNwTitle] = useState('');
  const [nwCategory, setNwCategory] = useState('Editorial');
  const [nwContent, setNwContent] = useState('');

  // Integration Provider Form
  const [intKey, setIntKey] = useState('');
  const [intType, setIntType] = useState<'news_api' | 'notifications_webhook' | 'push_service'>('news_api');
  const [intName, setIntName] = useState('');
  const [intEndpoint, setIntEndpoint] = useState('');
  const [intEnabled, setIntEnabled] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, liveRes, usersRes, channelsRes, schedRes, alertsRes, newsRes, queueRes, intRes] = await Promise.all([
        apiRequest<{ stats: AdminStats }>('/api/admin/stats', {}, true),
        apiRequest<{ liveStream: LiveStreamConfig | null }>('/api/admin/live', {}, true).catch(() => ({ liveStream: null })),
        apiRequest<{ users: Profile[] }>('/api/admin/users', {}, true),
        apiRequest<{ channels: Channel[] }>('/api/channels'),
        apiRequest<{ schedules: ChannelSchedule[] }>('/api/admin/schedules', {}, true).catch(() => ({ schedules: [] })),
        apiRequest<{ alerts: AlertItem[] }>('/api/admin/alerts', {}, true),
        apiRequest<{ news: NewsItem[] }>('/api/admin/news', {}, true),
        apiRequest<{
          items: RetroMemorialItem[];
          contributions: RetroMemorialContribution[];
          reports: RetroMemorialReport[];
        }>('/api/admin/retromemorial/queue', {}, true),
        apiRequest<{ integrations: IntegrationProvider[] }>('/api/admin/integrations', {}, true),
      ]);

      setStats(statsRes.stats);
      if (liveRes.liveStream) {
        setLiveTitle(liveRes.liveStream.title);
        setLiveDesc(liveRes.liveStream.description);
        setLiveUrl(liveRes.liveStream.stream_url || '');
        setLiveActive(liveRes.liveStream.active);
      }
      setUsers(usersRes.users);
      setChannels(channelsRes.channels);
      if (channelsRes.channels.length > 0 && !schedChannelId) {
        setSchedChannelId(channelsRes.channels[0].id);
      }
      setSchedules(schedRes.schedules || []);
      setAlerts(alertsRes.alerts);
      setNews(newsRes.news);
      setMemorialItems(queueRes.items);
      setMemorialContribs(queueRes.contributions);
      setMemorialReports(queueRes.reports || []);
      setIntegrations(intRes.integrations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar painel administrativo.');
    } finally {
      setLoading(false);
    }
  }, [schedChannelId]);

  useEffect(() => {
    if (user && profile?.role === 'admin') {
      loadAll();
    }
  }, [user, profile, loadAll]);

  if (!authLoading && !user) return <Navigate to="/admin/acesso" replace />;

  if (!authLoading && profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-red-900/70 bg-red-950/30 text-red-400">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-white">Acesso Restrito</h1>
        <p className="text-sm text-zinc-400">
          Esta área é protegida e exclusiva para administradores da NostalTV.
        </p>
        <Link to="/conta" className="inline-block rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white">
          Ir para Minha Conta
        </Link>
      </div>
    );
  }

  const handleSaveLive = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest(
        '/api/admin/live',
        {
          method: 'PUT',
          body: JSON.stringify({
            title: liveTitle,
            description: liveDesc,
            stream_url: liveUrl.trim() || null,
            active: liveActive,
          }),
        },
        true,
      );
      setNotice('Transmissão principal atualizada.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar transmissão ao vivo.');
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    await apiRequest(`/api/admin/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }, true);
    setNotice('Permissão atualizada.');
    loadAll();
  };

  const handleCreateChannel = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest(
      '/api/admin/channels',
      {
        method: 'POST',
        body: JSON.stringify({
          channel_number: Number(chNumber),
          name: chName,
          category: chCategory,
          stream_url: chStreamUrl.trim() || null,
          description: chDescription,
          is_live: chIsLive,
        }),
      },
      true,
    );
    setChNumber('');
    setChName('');
    setChStreamUrl('');
    setChDescription('');
    setNotice('Canal adicionado ao catálogo.');
    loadAll();
  };

  const handleDeleteChannel = async (id: string) => {
    await apiRequest(`/api/admin/channels/${id}`, { method: 'DELETE' }, true);
    loadAll();
  };

  const handleCreateSchedule = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest(
      '/api/admin/schedules',
      {
        method: 'POST',
        body: JSON.stringify({
          channel_id: schedChannelId,
          title: schedTitle,
          start_time: new Date(schedStart).toISOString(),
          end_time: new Date(schedEnd).toISOString(),
        }),
      },
      true,
    );
    setSchedTitle('');
    setSchedStart('');
    setSchedEnd('');
    setNotice('Programa adicionado à grade.');
    loadAll();
  };

  const handleDeleteSchedule = async (id: string) => {
    await apiRequest(`/api/admin/schedules/${id}`, { method: 'DELETE' }, true);
    loadAll();
  };

  const handleCreateAlert = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest(
      '/api/admin/alerts',
      {
        method: 'POST',
        body: JSON.stringify({ title: alTitle, message: alMessage, severity: alSeverity, alert_type: alType }),
      },
      true,
    );
    setAlTitle('');
    setAlMessage('');
    setNotice('Alerta/comunicado publicado.');
    loadAll();
  };

  const handleDeleteAlert = async (id: string) => {
    await apiRequest(`/api/admin/alerts/${id}`, { method: 'DELETE' }, true);
    loadAll();
  };

  const handleCreateNews = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest(
      '/api/admin/news',
      { method: 'POST', body: JSON.stringify({ title: nwTitle, category: nwCategory, content: nwContent }) },
      true,
    );
    setNwTitle('');
    setNwContent('');
    setNotice('Notícia publicada.');
    loadAll();
  };

  const handleDeleteNews = async (id: string) => {
    await apiRequest(`/api/admin/news/${id}`, { method: 'DELETE' }, true);
    loadAll();
  };

  const handleModerateItem = async (id: string, status: 'approved' | 'rejected') => {
    await apiRequest(`/api/admin/retromemorial/${id}/moderate`, { method: 'PATCH', body: JSON.stringify({ status }) }, true);
    loadAll();
  };

  const handleModerateContrib = async (id: string, status: 'merged' | 'rejected') => {
    await apiRequest(`/api/admin/retromemorial/contributions/${id}/moderate`, { method: 'PATCH', body: JSON.stringify({ status }) }, true);
    loadAll();
  };

  const handleResolveReport = async (id: string, status: 'resolved' | 'dismissed') => {
    await apiRequest(`/api/admin/retromemorial/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }, true);
    loadAll();
  };

  const handleSaveIntegration = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest(
      `/api/admin/integrations/${encodeURIComponent(intKey)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          provider_type: intType,
          display_name: intName,
          endpoint_url: intEndpoint,
          is_enabled: intEnabled,
        }),
      },
      true,
    );
    setIntKey('');
    setIntName('');
    setIntEndpoint('');
    setNotice('Provedor de integração salvo.');
    loadAll();
  };

  const menu = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'transmissoes', label: 'Transmissões', icon: Radio },
    { id: 'conteudo', label: 'Conteúdo e Canais', icon: Tv },
    { id: 'programacao', label: 'Programação', icon: Calendar },
    { id: 'comunicacao', label: 'Alertas e Notícias', icon: Bell },
    { id: 'retromemorial', label: 'RetroMemorial', icon: Archive },
    { id: 'users', label: 'Usuários', icon: Users },
    { id: 'integrations', label: 'APIs Externas', icon: Plug },
  ] as const;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 flex flex-col lg:flex-row gap-6">
      <aside className="lg:w-64 shrink-0">
        <div className="glass-card rounded-2xl p-5 lg:sticky lg:top-20">
          <div className="mb-1">
            <BrandLogo subtitle="Painel admin" />
          </div>
          <div className="mb-4 pb-4 pt-3 border-b border-zinc-800/80">
            <p className="text-xs text-zinc-400 truncate">{profile?.full_name || profile?.email}</p>
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {menu.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'gradient-brand text-white'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>
          <div className="hidden lg:block mt-4 pt-4 border-t border-zinc-800/80 space-y-1">
            <Link
              to="/conta"
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-zinc-800/60"
            >
              <User className="w-4 h-4" /> Minha conta
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-zinc-800/60 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sair
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 space-y-6">
        {notice && (
          <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200 flex items-center justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="underline cursor-pointer">
              Fechar
            </button>
          </div>
        )}
        {error && <ErrorBanner message={error} onRetry={loadAll} />}
        {loading || authLoading ? (
          <LoadingState rows={4} />
        ) : (
          <>
            {section === 'dashboard' && stats && (
              <div className="space-y-6">
                <h1 className="font-heading text-2xl font-bold text-white">Dashboard</h1>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: 'Usuários', value: stats.totalUsers },
                    { label: 'Canais', value: stats.totalChannels },
                    { label: 'Ao vivo', value: stats.liveChannels },
                    { label: 'Alertas ativos', value: stats.activeAlerts },
                    { label: 'Notícias', value: stats.publishedNews },
                    { label: 'Acervos RetroMemorial', value: stats.approvedMemorialItems },
                    { label: 'Fila de moderação', value: stats.pendingModeration },
                    { label: 'Denúncias abertas', value: stats.openReports || 0 },
                  ].map((s) => (
                    <div key={s.label} className="glass-card rounded-2xl p-4">
                      <p className="text-xs text-zinc-400">{s.label}</p>
                      <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">{s.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'transmissoes' && (
              <form onSubmit={handleSaveLive} className="glass-card rounded-2xl p-6 space-y-4">
                <h2 className="font-heading text-lg font-bold text-white">Transmissão Principal (Home)</h2>
                <input
                  type="text"
                  required
                  placeholder="Título da transmissão ao vivo"
                  value={liveTitle}
                  onChange={(e) => setLiveTitle(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3.5 py-2 text-sm text-zinc-100"
                />
                <input
                  type="url"
                  placeholder="URL HLS (.m3u8) real"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3.5 py-2 text-sm text-zinc-100"
                />
                <textarea
                  rows={2}
                  placeholder="Descrição exibida abaixo do player"
                  value={liveDesc}
                  onChange={(e) => setLiveDesc(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3.5 py-2 text-sm text-zinc-100"
                />
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={liveActive}
                      onChange={(e) => setLiveActive(e.target.checked)}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    Exibir transmissão ativa na Home
                  </label>
                  <button type="submit" className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                    Salvar transmissão
                  </button>
                </div>
              </form>
            )}

            {section === 'conteudo' && (
              <div className="space-y-6">
                <form onSubmit={handleCreateChannel} className="glass-card rounded-2xl p-6 space-y-4">
                  <h2 className="font-heading text-lg font-bold text-white">Cadastrar Canal / Conteúdo</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="number"
                      required
                      min={1}
                      placeholder="Nº do canal"
                      value={chNumber}
                      onChange={(e) => setChNumber(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Nome do canal"
                      value={chName}
                      onChange={(e) => setChName(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                    />
                    <select
                      value={chCategory}
                      onChange={(e) => setChCategory(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                    >
                      {['Esportes', 'Infantil', 'Documentários', 'Filmes e Séries', 'Notícias', 'Canais Abertos', 'Variedades', 'Outros'].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="url"
                    placeholder="URL HLS (.m3u8) real (opcional)"
                    value={chStreamUrl}
                    onChange={(e) => setChStreamUrl(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                  />
                  <textarea
                    rows={2}
                    placeholder="Descrição"
                    value={chDescription}
                    onChange={(e) => setChDescription(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                  />
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                      <input type="checkbox" checked={chIsLive} onChange={(e) => setChIsLive(e.target.checked)} className="h-4 w-4 accent-emerald-500" />
                      Ao vivo
                    </label>
                    <button type="submit" className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                      Adicionar canal
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {channels.map((ch) => (
                    <div key={ch.id} className="glass-card rounded-xl p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-zinc-400">Canal {ch.channel_number} · {ch.category}</p>
                        <h3 className="font-semibold text-white truncate">{ch.name}</h3>
                        <p className="text-xs font-mono text-zinc-500 truncate">{ch.stream_url || 'Sem URL HLS'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteChannel(ch.id)}
                        className="rounded-lg border border-red-900/60 p-2 text-red-400 hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'programacao' && (
              <div className="space-y-6">
                <form onSubmit={handleCreateSchedule} className="glass-card rounded-2xl p-6 space-y-4">
                  <h2 className="font-heading text-lg font-bold text-white">Grade de Programação (EPG)</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <select
                      value={schedChannelId}
                      onChange={(e) => setSchedChannelId(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-xs text-zinc-100"
                    >
                      {channels.map((c) => (
                        <option key={c.id} value={c.id}>Canal {c.channel_number} — {c.name}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Programa"
                      value={schedTitle}
                      onChange={(e) => setSchedTitle(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-xs text-zinc-100"
                    />
                    <input
                      type="datetime-local"
                      required
                      value={schedStart}
                      onChange={(e) => setSchedStart(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-xs text-zinc-100"
                    />
                    <input
                      type="datetime-local"
                      required
                      value={schedEnd}
                      onChange={(e) => setSchedEnd(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-xs text-zinc-100"
                    />
                  </div>
                  <button type="submit" className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                    Adicionar bloco à grade
                  </button>
                </form>

                <div className="space-y-2">
                  {schedules.map((s) => (
                    <div key={s.id} className="glass-card rounded-xl p-4 flex items-center justify-between gap-4 text-xs">
                      <div>
                        <p className="font-semibold text-white">{s.title}</p>
                        <p className="font-mono text-zinc-400 mt-0.5">
                          {new Date(s.start_time).toLocaleString('pt-BR')} – {new Date(s.end_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(s.id)}
                        className="rounded-lg border border-red-900/60 p-2 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'comunicacao' && (
              <div className="space-y-8">
                <form onSubmit={handleCreateAlert} className="glass-card rounded-2xl p-6 space-y-4">
                  <h2 className="font-heading text-lg font-bold text-white">Publicar Alerta / Mensagem Personalizada</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Título"
                      value={alTitle}
                      onChange={(e) => setAlTitle(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                    />
                    <select
                      value={alSeverity}
                      onChange={(e) => setAlSeverity(e.target.value as typeof alSeverity)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                    >
                      <option value="info">Informativo</option>
                      <option value="warning">Atenção</option>
                      <option value="urgent">Urgente</option>
                    </select>
                    <select
                      value={alType}
                      onChange={(e) => setAlType(e.target.value as typeof alType)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                    >
                      <option value="system">Sistema</option>
                      <option value="broadcast">Transmissão</option>
                      <option value="custom_message">Mensagem Personalizada</option>
                      <option value="community">Comunidade</option>
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    required
                    placeholder="Conteúdo do comunicado..."
                    value={alMessage}
                    onChange={(e) => setAlMessage(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                  />
                  <button type="submit" className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                    Publicar alerta
                  </button>
                </form>

                <form onSubmit={handleCreateNews} className="glass-card rounded-2xl p-6 space-y-4">
                  <h2 className="font-heading text-lg font-bold text-white flex items-center gap-2">
                    <Newspaper className="w-5 h-5 text-emerald-400" /> Publicar Notícia
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Manchete"
                      value={nwTitle}
                      onChange={(e) => setNwTitle(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                    />
                    <input
                      type="text"
                      placeholder="Categoria"
                      value={nwCategory}
                      onChange={(e) => setNwCategory(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                    />
                  </div>
                  <textarea
                    rows={3}
                    required
                    placeholder="Corpo da notícia..."
                    value={nwContent}
                    onChange={(e) => setNwContent(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
                  />
                  <button type="submit" className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                    Publicar notícia
                  </button>
                </form>

                <div className="space-y-2">
                  {alerts.map((a) => (
                    <div key={a.id} className="glass-card rounded-xl p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-zinc-400">{a.severity} · {a.alert_type}</p>
                        <p className="font-semibold text-white text-sm">{a.title}</p>
                      </div>
                      <button type="button" onClick={() => handleDeleteAlert(a.id)} className="text-red-400 p-2 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {news.map((n) => (
                    <div key={n.id} className="glass-card rounded-xl p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-zinc-400">Notícia · {n.category}</p>
                        <p className="font-semibold text-white text-sm">{n.title}</p>
                      </div>
                      <button type="button" onClick={() => handleDeleteNews(n.id)} className="text-red-400 p-2 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'retromemorial' && (
              <div className="space-y-6">
                <h2 className="font-heading text-xl font-bold text-white">Curadoria RetroMemorial</h2>
                <div className="space-y-2">
                  {memorialItems.map((it) => (
                    <div key={it.id} className="glass-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono text-zinc-400">{it.owner_login}/{it.slug} · {it.status}</p>
                        <p className="font-semibold text-white text-sm">{it.title}</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleModerateItem(it.id, 'approved')} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer">
                          <Check className="w-3.5 h-3.5 inline mr-1" />Aprovar
                        </button>
                        <button type="button" onClick={() => handleModerateItem(it.id, 'rejected')} className="rounded-lg border border-red-900/70 px-3 py-1.5 text-xs text-red-300 cursor-pointer">
                          <X className="w-3.5 h-3.5 inline mr-1" />Recusar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {memorialContribs.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-heading text-base font-bold text-white">Contribuições Pendentes</h3>
                    {memorialContribs.map((c) => (
                      <div key={c.id} className="glass-card rounded-xl p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-mono text-emerald-400">#{c.commit_hash} · {c.status}</p>
                          <p className="text-sm text-white">{c.summary}</p>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => handleModerateContrib(c.id, 'merged')} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer">
                            Mesclar
                          </button>
                          <button type="button" onClick={() => handleModerateContrib(c.id, 'rejected')} className="rounded-lg border border-red-900/70 px-3 py-1.5 text-xs text-red-300 cursor-pointer">
                            Recusar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {memorialReports.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-heading text-base font-bold text-amber-300">Denúncias</h3>
                    {memorialReports.map((r) => (
                      <div key={r.id} className="glass-card rounded-xl p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-mono text-amber-300">{r.reason} · {r.status}</p>
                          <p className="text-sm text-white">{r.retromemorial_items?.title || r.item_id}</p>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => handleResolveReport(r.id, 'resolved')} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer">
                            Resolver
                          </button>
                          <button type="button" onClick={() => handleResolveReport(r.id, 'dismissed')} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer">
                            Descartar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {section === 'users' && (
              <div className="glass-card rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Usuário</th>
                      <th className="px-4 py-3">E-mail</th>
                      <th className="px-4 py-3">Permissão</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-medium text-zinc-100">{u.full_name || `@${u.login}`}</td>
                        <td className="px-4 py-3 font-mono text-zinc-400">{u.email}</td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                            className="rounded-md border border-zinc-800 bg-[#09090b] px-2 py-1 text-xs text-zinc-100"
                          >
                            <option value="user">user</option>
                            <option value="moderator">moderator</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {section === 'integrations' && (
              <div className="space-y-6">
                <form onSubmit={handleSaveIntegration} className="glass-card rounded-2xl p-6 space-y-4">
                  <h2 className="font-heading text-lg font-bold text-white">APIs de Notícias e Notificações</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input type="text" required placeholder="Chave (ex: news-api)" value={intKey} onChange={(e) => setIntKey(e.target.value)} className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100" />
                    <select value={intType} onChange={(e) => setIntType(e.target.value as typeof intType)} className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100">
                      <option value="news_api">API de Notícias</option>
                      <option value="notifications_webhook">Webhook de Notificações</option>
                      <option value="push_service">Serviço Push</option>
                    </select>
                    <input type="text" required placeholder="Nome" value={intName} onChange={(e) => setIntName(e.target.value)} className="rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100" />
                  </div>
                  <input type="url" placeholder="https://..." value={intEndpoint} onChange={(e) => setIntEndpoint(e.target.value)} className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100" />
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                      <input type="checkbox" checked={intEnabled} onChange={(e) => setIntEnabled(e.target.checked)} className="h-4 w-4 accent-emerald-500" />
                      Ativo
                    </label>
                    <button type="submit" className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                      Salvar provedor
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {integrations.map((prov) => (
                    <div key={prov.id} className="glass-card rounded-xl p-4">
                      <p className="text-xs font-mono text-zinc-400">{prov.provider_key} · {prov.provider_type}</p>
                      <p className="font-semibold text-white text-sm">{prov.display_name}</p>
                      <p className="text-xs font-mono text-zinc-500">{prov.endpoint_url || 'Endpoint não definido'}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
