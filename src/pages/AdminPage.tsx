import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  Bell,
  Check,
  Newspaper,
  Plug,
  Radio,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import type {
  AdminStats,
  AlertItem,
  Channel,
  IntegrationProvider,
  NewsItem,
  Profile,
  RetroMemorialContribution,
  RetroMemorialItem,
  UserRole,
} from '../types/nostaltv';

type AdminSection =
  | 'overview'
  | 'users'
  | 'channels'
  | 'alerts'
  | 'news'
  | 'retromemorial'
  | 'integrations';

export function AdminPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [memorialItems, setMemorialItems] = useState<RetroMemorialItem[]>([]);
  const [memorialContribs, setMemorialContribs] = useState<RetroMemorialContribution[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationProvider[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Forms: Channel
  const [chNumber, setChNumber] = useState('');
  const [chName, setChName] = useState('');
  const [chCategory, setChCategory] = useState('Cultura');
  const [chStreamUrl, setChStreamUrl] = useState('');
  const [chDescription, setChDescription] = useState('');
  const [chIsLive, setChIsLive] = useState(false);

  // Forms: Schedule
  const [schedChannelId, setSchedChannelId] = useState('');
  const [schedTitle, setSchedTitle] = useState('');
  const [schedStart, setSchedStart] = useState('');
  const [schedEnd, setSchedEnd] = useState('');

  // Forms: Alert / Custom Message
  const [alTitle, setAlTitle] = useState('');
  const [alMessage, setAlMessage] = useState('');
  const [alSeverity, setAlSeverity] = useState<'info' | 'warning' | 'urgent'>('info');
  const [alType, setAlType] = useState<'system' | 'broadcast' | 'community' | 'custom_message'>('system');

  // Forms: News
  const [nwTitle, setNwTitle] = useState('');
  const [nwCategory, setNwCategory] = useState('Editorial');
  const [nwContent, setNwContent] = useState('');

  // Forms: Integration Provider
  const [intKey, setIntKey] = useState('');
  const [intType, setIntType] = useState<'news_api' | 'notifications_webhook' | 'push_service'>('news_api');
  const [intName, setIntName] = useState('');
  const [intEndpoint, setIntEndpoint] = useState('');
  const [intEnabled, setIntEnabled] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, usersRes, channelsRes, alertsRes, newsRes, queueRes, intRes] = await Promise.all([
        apiRequest<{ stats: AdminStats }>('/api/admin/stats', {}, true),
        apiRequest<{ users: Profile[] }>('/api/admin/users', {}, true),
        apiRequest<{ channels: Channel[] }>('/api/channels'),
        apiRequest<{ alerts: AlertItem[] }>('/api/admin/alerts', {}, true),
        apiRequest<{ news: NewsItem[] }>('/api/admin/news', {}, true),
        apiRequest<{ items: RetroMemorialItem[]; contributions: RetroMemorialContribution[] }>(
          '/api/admin/retromemorial/queue',
          {},
          true,
        ),
        apiRequest<{ integrations: IntegrationProvider[] }>('/api/admin/integrations', {}, true),
      ]);

      setStats(statsRes.stats);
      setUsers(usersRes.users);
      setChannels(channelsRes.channels);
      if (channelsRes.channels.length > 0 && !schedChannelId) {
        setSchedChannelId(channelsRes.channels[0].id);
      }
      setAlerts(alertsRes.alerts);
      setNews(newsRes.news);
      setMemorialItems(queueRes.items);
      setMemorialContribs(queueRes.contributions);
      setIntegrations(intRes.integrations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados administrativos.');
    } finally {
      setLoading(false);
    }
  }, [schedChannelId]);

  useEffect(() => {
    if (user && profile?.role === 'admin') {
      loadAllAdminData();
    }
  }, [user, profile, loadAllAdminData]);

  if (!authLoading && !user) {
    return <Navigate to="/auth" replace />;
  }

  if (!authLoading && profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-red-900/70 bg-red-950/30 text-red-400">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-slate-100">Acesso Restrito</h1>
        <p className="text-sm text-slate-400">
          Esta área é exclusiva para administradores autenticados da NostalTV.
        </p>
        <Link
          to="/"
          className="inline-block rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
        >
          Voltar ao início
        </Link>
      </div>
    );
  }

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }, true);
      setNotice('Permissão de usuário atualizada.');
      loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar permissão.');
    }
  };

  const handleCreateChannel = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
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
      setChIsLive(false);
      setNotice('Canal cadastrado com sucesso.');
      loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar canal.');
    }
  };

  const handleToggleChannelLive = async (ch: Channel) => {
    try {
      await apiRequest(
        `/api/admin/channels/${ch.id}`,
        { method: 'PATCH', body: JSON.stringify({ is_live: !ch.is_live }) },
        true,
      );
      loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar transmissão.');
    }
  };

  const handleDeleteChannel = async (id: string) => {
    try {
      await apiRequest(`/api/admin/channels/${id}`, { method: 'DELETE' }, true);
      loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover canal.');
    }
  };

  const handleCreateSchedule = async (e: FormEvent) => {
    e.preventDefault();
    try {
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
      setNotice('Bloco de programação adicionado ao canal.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar bloco de programação.');
    }
  };

  const handleCreateAlert = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(
        '/api/admin/alerts',
        {
          method: 'POST',
          body: JSON.stringify({
            title: alTitle,
            message: alMessage,
            severity: alSeverity,
            alert_type: alType,
          }),
        },
        true,
      );
      setAlTitle('');
      setAlMessage('');
      setNotice('Alerta/comunicado publicado.');
      loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao publicar alerta.');
    }
  };

  const handleDeleteAlert = async (id: string) => {
    await apiRequest(`/api/admin/alerts/${id}`, { method: 'DELETE' }, true);
    loadAllAdminData();
  };

  const handleCreateNews = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(
        '/api/admin/news',
        {
          method: 'POST',
          body: JSON.stringify({
            title: nwTitle,
            category: nwCategory,
            content: nwContent,
          }),
        },
        true,
      );
      setNwTitle('');
      setNwContent('');
      setNotice('Notícia publicada com sucesso.');
      loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao publicar notícia.');
    }
  };

  const handleDeleteNews = async (id: string) => {
    await apiRequest(`/api/admin/news/${id}`, { method: 'DELETE' }, true);
    loadAllAdminData();
  };

  const handleModerateItem = async (id: string, status: 'approved' | 'rejected') => {
    await apiRequest(
      `/api/admin/retromemorial/${id}/moderate`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      true,
    );
    setNotice(`Item do RetroMemorial marcado como ${status === 'approved' ? 'aprovado' : 'recusado'}.`);
    loadAllAdminData();
  };

  const handleModerateContribution = async (id: string, status: 'merged' | 'rejected') => {
    await apiRequest(
      `/api/admin/retromemorial/contributions/${id}/moderate`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      true,
    );
    setNotice(`Contribuição ${status === 'merged' ? 'integrada ao histórico' : 'recusada'}.`);
    loadAllAdminData();
  };

  const handleSaveIntegration = async (e: FormEvent) => {
    e.preventDefault();
    try {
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
      loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar provedor.');
    }
  };

  const menuItems: { id: AdminSection; label: string; icon: typeof BarChart3 }[] = [
    { id: 'overview', label: 'Estatísticas', icon: BarChart3 },
    { id: 'users', label: 'Usuários', icon: Users },
    { id: 'channels', label: 'Canais e HLS', icon: Radio },
    { id: 'alerts', label: 'Alertas e Mensagens', icon: Bell },
    { id: 'news', label: 'Notícias', icon: Newspaper },
    { id: 'retromemorial', label: 'Moderação Acervo', icon: Archive },
    { id: 'integrations', label: 'APIs Externas', icon: Plug },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar de administração */}
        <aside className="lg:w-64 shrink-0 space-y-2">
          <div className="pb-3 border-b border-slate-800/80 mb-3">
            <h1 className="font-display text-lg font-bold text-slate-50">Administração</h1>
            <p className="text-xs text-slate-400 mt-0.5 truncate">{profile?.email}</p>
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Área principal */}
        <div className="flex-1 min-w-0 space-y-6">
          {notice && (
            <div className="rounded-lg border border-blue-900/70 bg-blue-950/40 px-4 py-3 text-xs text-blue-200 flex items-center justify-between gap-4">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice(null)} className="text-blue-300 hover:text-white cursor-pointer">
                Fechar
              </button>
            </div>
          )}

          {error && <ErrorBanner message={error} onRetry={loadAllAdminData} />}
          {loading || authLoading ? (
            <LoadingState rows={4} />
          ) : (
            <>
              {/* 1. Estatísticas */}
              {section === 'overview' && stats && (
                <div className="space-y-6">
                  <h2 className="font-display text-2xl font-bold text-slate-100">
                    Visão Geral da Plataforma
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Usuários registrados', value: stats.totalUsers },
                      { label: 'Canais cadastrados', value: stats.totalChannels },
                      { label: 'Transmissões ao vivo', value: stats.liveChannels },
                      { label: 'Alertas ativos', value: stats.activeAlerts },
                      { label: 'Notícias publicadas', value: stats.publishedNews },
                      { label: 'Itens RetroMemorial', value: stats.approvedMemorialItems },
                      { label: 'Fila de moderação', value: stats.pendingModeration },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-xl border border-slate-800 bg-[#0D121B] p-4">
                        <p className="text-xs text-slate-400">{stat.label}</p>
                        <p className="mt-2 font-mono text-2xl font-semibold text-slate-50 tabular-nums">
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. Usuários */}
              {section === 'users' && (
                <div className="space-y-4">
                  <h2 className="font-display text-xl font-bold text-slate-100">Gerenciar Usuários</h2>
                  <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0D121B]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="px-4 py-3 font-medium">Usuário</th>
                          <th className="px-4 py-3 font-medium">E-mail</th>
                          <th className="px-4 py-3 font-medium">Permissão</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {users.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-900/40">
                            <td className="px-4 py-3 font-medium text-slate-100">{u.full_name || 'Sem nome'}</td>
                            <td className="px-4 py-3 font-mono text-slate-300">{u.email}</td>
                            <td className="px-4 py-3">
                              <select
                                value={u.role}
                                onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                                className="rounded-md border border-slate-800 bg-[#080B11] px-2.5 py-1 text-xs text-slate-200"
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
                </div>
              )}

              {/* 3. Canais, Transmissões e Programação */}
              {section === 'channels' && (
                <div className="space-y-8">
                  <form onSubmit={handleCreateChannel} className="rounded-xl border border-slate-800 bg-[#0D121B] p-5 space-y-4">
                    <h2 className="font-display text-lg font-semibold text-slate-100">Cadastrar Novo Canal</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="number"
                        required
                        min={1}
                        placeholder="Número (ex: 10)"
                        value={chNumber}
                        onChange={(e) => setChNumber(e.target.value)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Nome do canal"
                        value={chName}
                        onChange={(e) => setChName(e.target.value)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="Categoria (ex: Documentários)"
                        value={chCategory}
                        onChange={(e) => setChCategory(e.target.value)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      />
                    </div>
                    <input
                      type="url"
                      placeholder="URL HLS (.m3u8) real da transmissão (opcional)"
                      value={chStreamUrl}
                      onChange={(e) => setChStreamUrl(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                    />
                    <textarea
                      rows={2}
                      placeholder="Descrição do canal"
                      value={chDescription}
                      onChange={(e) => setChDescription(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chIsLive}
                          onChange={(e) => setChIsLive(e.target.checked)}
                          className="h-4 w-4 accent-blue-600"
                        />
                        Marcar transmissão como ao vivo
                      </label>
                      <button
                        type="submit"
                        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                      >
                        Salvar canal
                      </button>
                    </div>
                  </form>

                  {/* Grade de programação */}
                  {channels.length > 0 && (
                    <form onSubmit={handleCreateSchedule} className="rounded-xl border border-slate-800 bg-[#0D121B] p-5 space-y-4">
                      <h3 className="font-display text-base font-semibold text-slate-100">Adicionar Bloco de Programação</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <select
                          value={schedChannelId}
                          onChange={(e) => setSchedChannelId(e.target.value)}
                          className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-xs text-slate-100"
                        >
                          {channels.map((c) => (
                            <option key={c.id} value={c.id}>
                              Canal {c.channel_number} — {c.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          placeholder="Título do programa"
                          value={schedTitle}
                          onChange={(e) => setSchedTitle(e.target.value)}
                          className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-xs text-slate-100"
                        />
                        <input
                          type="datetime-local"
                          required
                          value={schedStart}
                          onChange={(e) => setSchedStart(e.target.value)}
                          className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-xs text-slate-100"
                        />
                        <input
                          type="datetime-local"
                          required
                          value={schedEnd}
                          onChange={(e) => setSchedEnd(e.target.value)}
                          className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-xs text-slate-100"
                        />
                      </div>
                      <button
                        type="submit"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
                      >
                        Adicionar à grade
                      </button>
                    </form>
                  )}

                  {/* Lista de canais */}
                  <div className="space-y-3">
                    {channels.map((ch) => (
                      <div
                        key={ch.id}
                        className="rounded-xl border border-slate-800 bg-[#0D121B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-slate-400">
                            Canal {ch.channel_number} · {ch.category} · {ch.is_live ? 'Ao vivo' : 'Inativo'}
                          </div>
                          <h3 className="font-semibold text-slate-100">{ch.name}</h3>
                          <p className="text-xs font-mono text-slate-500 truncate">
                            {ch.stream_url || 'Sem URL HLS vinculada'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleChannelLive(ch)}
                            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                          >
                            {ch.is_live ? 'Pausar transmissão' : 'Ativar ao vivo'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteChannel(ch.id)}
                            aria-label="Remover canal"
                            className="rounded-lg border border-red-900/60 p-2 text-red-400 hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Alertas e Mensagens Personalizadas */}
              {section === 'alerts' && (
                <div className="space-y-6">
                  <form onSubmit={handleCreateAlert} className="rounded-xl border border-slate-800 bg-[#0D121B] p-5 space-y-4">
                    <h2 className="font-display text-lg font-semibold text-slate-100">
                      Publicar Alerta ou Mensagem Personalizada
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Título do comunicado"
                        value={alTitle}
                        onChange={(e) => setAlTitle(e.target.value)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      />
                      <select
                        value={alSeverity}
                        onChange={(e) => setAlSeverity(e.target.value as typeof alSeverity)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      >
                        <option value="info">Informativo</option>
                        <option value="warning">Atenção</option>
                        <option value="urgent">Urgente</option>
                      </select>
                      <select
                        value={alType}
                        onChange={(e) => setAlType(e.target.value as typeof alType)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      >
                        <option value="system">Alerta de Sistema</option>
                        <option value="broadcast">Comunicado de Transmissão</option>
                        <option value="custom_message">Mensagem Personalizada</option>
                        <option value="community">Aviso Comunitário</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      required
                      placeholder="Conteúdo completo da mensagem..."
                      value={alMessage}
                      onChange={(e) => setAlMessage(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                    >
                      Publicar agora
                    </button>
                  </form>

                  <div className="space-y-3">
                    {alerts.map((al) => (
                      <div key={al.id} className="rounded-xl border border-slate-800 bg-[#0D121B] p-4 flex items-start justify-between gap-4">
                        <div>
                          <div className="text-xs font-mono text-slate-400">
                            {al.severity} · {al.alert_type}
                          </div>
                          <h3 className="font-semibold text-slate-100 mt-1">{al.title}</h3>
                          <p className="text-xs text-slate-300 mt-1">{al.message}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteAlert(al.id)}
                          aria-label="Excluir alerta"
                          className="rounded-lg border border-red-900/60 p-2 text-red-400 hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. Notícias */}
              {section === 'news' && (
                <div className="space-y-6">
                  <form onSubmit={handleCreateNews} className="rounded-xl border border-slate-800 bg-[#0D121B] p-5 space-y-4">
                    <h2 className="font-display text-lg font-semibold text-slate-100">Publicar Notícia</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Manchete"
                        value={nwTitle}
                        onChange={(e) => setNwTitle(e.target.value)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      />
                      <input
                        type="text"
                        placeholder="Editoria (ex: Cultura, Tecnologia)"
                        value={nwCategory}
                        onChange={(e) => setNwCategory(e.target.value)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      />
                    </div>
                    <textarea
                      rows={4}
                      required
                      placeholder="Texto da notícia..."
                      value={nwContent}
                      onChange={(e) => setNwContent(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                    >
                      Publicar notícia
                    </button>
                  </form>

                  <div className="space-y-3">
                    {news.map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-800 bg-[#0D121B] p-4 flex items-start justify-between gap-4">
                        <div>
                          <div className="text-xs font-mono text-slate-400">
                            {item.category} · {new Date(item.published_at).toLocaleDateString('pt-BR')}
                          </div>
                          <h3 className="font-semibold text-slate-100 mt-1">{item.title}</h3>
                          <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.summary}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteNews(item.id)}
                          aria-label="Excluir notícia"
                          className="rounded-lg border border-red-900/60 p-2 text-red-400 hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 6. Moderação RetroMemorial */}
              {section === 'retromemorial' && (
                <div className="space-y-8">
                  <div className="space-y-3">
                    <h2 className="font-display text-xl font-bold text-slate-100">
                      Itens Submetidos ao Acervo ({memorialItems.length})
                    </h2>
                    {memorialItems.map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-800 bg-[#0D121B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="text-xs font-mono text-slate-400">
                            {item.category} · Status: {item.status} · {item.profiles?.email || 'Autor'}
                          </div>
                          <h3 className="font-semibold text-slate-100 mt-1">{item.title}</h3>
                          <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleModerateItem(item.id, 'approved')}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" /> Aprovar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerateItem(item.id, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-900/70 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/40 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" /> Recusar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <h2 className="font-display text-xl font-bold text-slate-100">
                      Contribuições / Pull Requests ({memorialContribs.length})
                    </h2>
                    {memorialContribs.map((c) => (
                      <div key={c.id} className="rounded-xl border border-slate-800 bg-[#0D121B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="text-xs font-mono text-blue-400">
                            #{c.commit_hash} · {c.change_type} · {c.status}
                          </div>
                          <h3 className="font-semibold text-slate-100 mt-1">{c.summary}</h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Item: {c.retromemorial_items?.title || c.item_id}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleModerateContribution(c.id, 'merged')}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                          >
                            Mesclar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerateContribution(c.id, 'rejected')}
                            className="rounded-lg border border-red-900/70 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/40 cursor-pointer"
                          >
                            Recusar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 7. Integrações Futuras (Notícias e Notificações) */}
              {section === 'integrations' && (
                <div className="space-y-6">
                  <form onSubmit={handleSaveIntegration} className="rounded-xl border border-slate-800 bg-[#0D121B] p-5 space-y-4">
                    <h2 className="font-display text-lg font-semibold text-slate-100">
                      Provedores de Notícias e Notificações (APIs Externas)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Cadastre adaptadores para futuras integrações com APIs de notícias ou webhooks de notificação. Endpoints locais ou privados são bloqueados no servidor.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Chave única (ex: news-rss-br)"
                        value={intKey}
                        onChange={(e) => setIntKey(e.target.value)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      />
                      <select
                        value={intType}
                        onChange={(e) => setIntType(e.target.value as typeof intType)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      >
                        <option value="news_api">API de Notícias</option>
                        <option value="notifications_webhook">Webhook de Notificações</option>
                        <option value="push_service">Serviço de Push</option>
                      </select>
                      <input
                        type="text"
                        required
                        placeholder="Nome de exibição"
                        value={intName}
                        onChange={(e) => setIntName(e.target.value)}
                        className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                      />
                    </div>
                    <input
                      type="url"
                      placeholder="https://api.provedor-externo.exemplo/v1/feed"
                      value={intEndpoint}
                      onChange={(e) => setIntEndpoint(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                    />
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={intEnabled}
                          onChange={(e) => setIntEnabled(e.target.checked)}
                          className="h-4 w-4 accent-blue-600"
                        />
                        Habilitar provedor
                      </label>
                      <button
                        type="submit"
                        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                      >
                        Salvar provedor
                      </button>
                    </div>
                  </form>

                  <div className="space-y-3">
                    {integrations.map((prov) => (
                      <div key={prov.id} className="rounded-xl border border-slate-800 bg-[#0D121B] p-4 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-xs font-mono text-slate-400">
                            {prov.provider_key} · {prov.provider_type} · {prov.is_enabled ? 'Ativo' : 'Inativo'}
                          </div>
                          <h3 className="font-semibold text-slate-100 mt-1">{prov.display_name}</h3>
                          <p className="text-xs font-mono text-slate-500 mt-0.5">{prov.endpoint_url || 'Endpoint pendente'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
