import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { LogOut, Shield, UserCheck } from 'lucide-react';
import { ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import type { Profile, RetroMemorialContribution, RetroMemorialItem } from '../types/nostaltv';

interface ProfileResponse {
  profile: Profile;
  submissions: Pick<RetroMemorialItem, 'id' | 'owner_login' | 'slug' | 'title' | 'category' | 'status' | 'created_at'>[];
  contributions: Pick<RetroMemorialContribution, 'id' | 'item_id' | 'commit_hash' | 'change_type' | 'summary' | 'status' | 'created_at'>[];
}

export function AccountLayout() {
  const { user, profile, loading, signOut } = useAuth();

  if (!loading && !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">Minha Conta</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Preferências da plataforma, notificações e seus acervos no RetroMemorial.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {profile?.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg gradient-brand px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              Painel Admin
            </Link>
          )}
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sair
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-zinc-800/70 pb-3">
        <NavLink
          to="/conta"
          end
          className={({ isActive }) =>
            `px-3.5 py-1.5 rounded-lg text-xs font-medium ${
              isActive ? 'gradient-brand text-white' : 'text-zinc-400 hover:text-zinc-100'
            }`
          }
        >
          Perfil e Preferências
        </NavLink>
        <NavLink
          to="/conta/conteudo"
          className={({ isActive }) =>
            `px-3.5 py-1.5 rounded-lg text-xs font-medium ${
              isActive ? 'gradient-brand text-white' : 'text-zinc-400 hover:text-zinc-100'
            }`
          }
        >
          Catálogo de Streaming
        </NavLink>
        <Link
          to="/retromemorial/painel"
          className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100"
        >
          Meus Acervos RetroMemorial
        </Link>
      </div>

      <Outlet />
    </section>
  );
}

export function AccountProfileTab() {
  const { user, loading: authLoading, refreshProfile } = useAuth();
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [preferredQuality, setPreferredQuality] = useState<'auto' | '1080p' | '720p' | '480p'>('auto');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ProfileResponse>('/api/profile', {}, true);
      setData(res);
      setFullName(res.profile.full_name || '');
      setBio(res.profile.bio || '');
      setPreferredQuality(res.profile.preferred_quality || 'auto');
      setNotificationsEnabled(res.profile.notifications_enabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados do perfil.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadProfileData();
    }
  }, [user, loadProfileData]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      await apiRequest(
        '/api/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            full_name: fullName,
            bio,
            preferred_quality: preferredQuality,
            notifications_enabled: notificationsEnabled,
          }),
        },
        true,
      );
      await refreshProfile();
      await loadProfileData();
      setSaveMessage('Preferências salvas com sucesso.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Erro ao salvar preferências.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || authLoading) return <LoadingState rows={4} />;
  if (error) return <ErrorBanner message={error} onRetry={loadProfileData} />;
  if (!data) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form onSubmit={handleSave} className="lg:col-span-7 glass-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <UserCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Dados da Conta
          </div>
          <span className="text-xs font-mono text-zinc-400">
            @{data.profile.login || 'usuario'} · {data.profile.role}
          </span>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">E-mail</label>
          <input
            type="email"
            disabled
            value={data.profile.email}
            className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3.5 py-2 text-sm text-zinc-400"
          />
        </div>

        <div>
          <label htmlFor="profile-name" className="block text-xs font-medium text-zinc-300 mb-1">
            Nome completo
          </label>
          <input
            id="profile-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3.5 py-2 text-sm text-zinc-100"
          />
        </div>

        <div>
          <label htmlFor="profile-bio" className="block text-xs font-medium text-zinc-300 mb-1">
            Biografia
          </label>
          <textarea
            id="profile-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3.5 py-2 text-sm text-zinc-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-quality" className="block text-xs font-medium text-zinc-300 mb-1">
              Qualidade preferida HLS
            </label>
            <select
              id="profile-quality"
              value={preferredQuality}
              onChange={(e) => setPreferredQuality(e.target.value as typeof preferredQuality)}
              className="w-full rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-100"
            >
              <option value="auto">Automática</option>
              <option value="1080p">1080p</option>
              <option value="720p">720p</option>
              <option value="480p">480p</option>
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              Receber alertas da plataforma
            </label>
          </div>
        </div>

        {saveMessage && <p className="text-xs text-emerald-300">{saveMessage}</p>}

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg gradient-brand px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Salvando...' : 'Salvar preferências'}
        </button>
      </form>

      <div className="lg:col-span-5 space-y-5">
        <div className="glass-card rounded-2xl p-6">
          <h2 className="font-heading text-base font-semibold text-zinc-100">
            Submissões no RetroMemorial ({data.submissions.length})
          </h2>
          {data.submissions.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-400">Nenhum repositório enviado ainda.</p>
          ) : (
            <div className="mt-4 divide-y divide-zinc-800/70">
              {data.submissions.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-zinc-200 truncate">{item.title}</span>
                  <span className="font-mono text-zinc-400 shrink-0">
                    {item.status === 'approved' ? 'Aprovado' : item.status === 'rejected' ? 'Recusado' : 'Em análise'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-6">
          <h2 className="font-heading text-base font-semibold text-zinc-100">
            Commits e Contribuições ({data.contributions.length})
          </h2>
          {data.contributions.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-400">Nenhuma contribuição registrada.</p>
          ) : (
            <div className="mt-4 divide-y divide-zinc-800/70">
              {data.contributions.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <span className="text-zinc-200 truncate">{c.summary}</span>
                  <span className="font-mono text-emerald-400 shrink-0">#{c.commit_hash}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
