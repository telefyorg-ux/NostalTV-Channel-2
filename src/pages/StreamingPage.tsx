import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarClock, Radio, Tv } from 'lucide-react';
import { HlsPlayer } from '../components/streaming/HlsPlayer';
import { EmptyState, ErrorBanner, LoadingState, MediaFrame } from '../components/ui/StateViews';
import { apiRequest } from '../lib/api';
import type { Channel, ChannelSchedule } from '../types/nostaltv';

export function StreamingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('canal'));
  const [schedules, setSchedules] = useState<ChannelSchedule[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  const [customStreamInput, setCustomStreamInput] = useState('');
  const [customStreamUrl, setCustomStreamUrl] = useState<string | null>(null);
  const [customStreamError, setCustomStreamError] = useState<string | null>(null);

  const loadChannels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ configured: boolean; channels: Channel[] }>('/api/channels');
      setConfigured(res.configured);
      setChannels(res.channels);
      if (res.channels.length > 0) {
        const paramId = searchParams.get('canal');
        const exists = res.channels.some((c) => c.id === paramId);
        setSelectedId(exists && paramId ? paramId : res.channels[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar catálogo de canais.');
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === selectedId) || null,
    [channels, selectedId],
  );

  useEffect(() => {
    if (!activeChannel) {
      setSchedules([]);
      return;
    }
    let mounted = true;
    setLoadingSchedule(true);
    apiRequest<{ schedules: ChannelSchedule[] }>(`/api/channels/${activeChannel.id}/schedule`)
      .then((res) => {
        if (mounted) setSchedules(res.schedules);
      })
      .catch(() => {
        if (mounted) setSchedules([]);
      })
      .finally(() => {
        if (mounted) setLoadingSchedule(false);
      });
    return () => {
      mounted = false;
    };
  }, [activeChannel]);

  const handleSelectChannel = (channel: Channel) => {
    setCustomStreamUrl(null);
    setSelectedId(channel.id);
    setSearchParams({ canal: channel.id });
  };

  const handleApplyCustomStream = (e: FormEvent) => {
    e.preventDefault();
    setCustomStreamError(null);
    const trimmed = customStreamInput.trim();
    if (!trimmed) {
      setCustomStreamUrl(null);
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setCustomStreamError('Informe uma URL HTTP ou HTTPS válida.');
        return;
      }
      setCustomStreamUrl(parsed.toString());
    } catch {
      setCustomStreamError('Formato de URL inválido.');
    }
  };

  const effectiveStreamUrl = customStreamUrl || activeChannel?.stream_url || null;
  const effectiveName = customStreamUrl
    ? 'Fluxo HLS Externo (Diagnóstico)'
    : activeChannel?.name || 'Player HLS NostalTV';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
            Streaming e Programação
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Reprodução HLS adaptativa via HLS.js com grade de horários por canal.
          </p>
        </div>
        <Link
          to="/admin"
          className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
        >
          Gerenciar canais no Admin
        </Link>
      </div>

      {/* Player + Programação lateral */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-5">
          <HlsPlayer
            streamUrl={effectiveStreamUrl}
            channelName={effectiveName}
            posterUrl={activeChannel?.poster_url}
            isLive={Boolean(activeChannel?.is_live && !customStreamUrl)}
          />

          {/* Informações do canal selecionado */}
          {activeChannel && !customStreamUrl && (
            <div className="rounded-xl border border-slate-800/90 bg-[#0D121B] p-5">
              <div className="text-xs font-mono text-slate-400">
                Canal {String(activeChannel.channel_number).padStart(2, '0')} · {activeChannel.category}
              </div>
              <h2 className="mt-1.5 font-display text-xl font-semibold text-slate-100">
                {activeChannel.name}
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {activeChannel.description || 'Sem descrição adicional cadastrada para este canal.'}
              </p>
            </div>
          )}

          {/* Ferramenta diagnóstica para URL HLS própria (sem inventar URLs) */}
          <form
            onSubmit={handleApplyCustomStream}
            className="rounded-xl border border-slate-800/80 bg-[#0C1018] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="custom-hls-url" className="text-sm font-medium text-slate-200">
                Testar URL HLS (.m3u8) própria no player
              </label>
              {customStreamUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomStreamUrl(null);
                    setCustomStreamInput('');
                  }}
                  className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  Voltar ao canal selecionado
                </button>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="custom-hls-url"
                type="url"
                value={customStreamInput}
                onChange={(e) => setCustomStreamInput(e.target.value)}
                placeholder="https://seu-servidor-hls.exemplo/stream.m3u8"
                className="flex-1 rounded-lg border border-slate-800 bg-[#080B11] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap cursor-pointer"
              >
                Carregar fluxo
              </button>
            </div>
            {customStreamError && <p className="text-xs text-red-400">{customStreamError}</p>}
          </form>
        </div>

        {/* Grade de Programação (EPG) */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-800/90 bg-[#0D121B] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 pb-4 border-b border-slate-800/80">
            <CalendarClock className="h-4 w-4 text-blue-400" aria-hidden="true" />
            Programação do Canal
          </div>

          <div className="mt-4">
            {loadingSchedule ? (
              <LoadingState rows={4} label="Carregando programação..." />
            ) : schedules.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                {activeChannel
                  ? 'Nenhum bloco de programação cadastrado para este canal.'
                  : 'Selecione um canal para visualizar sua grade horária.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {schedules.map((slot) => (
                  <div key={slot.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="text-xs font-mono text-blue-400">
                      {new Date(slot.start_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      {' – '}
                      {new Date(slot.end_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      {' · '}
                      {slot.category}
                    </div>
                    <h3 className="mt-1 text-sm font-medium text-slate-100">{slot.title}</h3>
                    {slot.description && (
                      <p className="mt-1 text-xs text-slate-400 line-clamp-2">{slot.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Catálogo completo de canais */}
      <section className="space-y-5">
        <div className="flex items-center gap-2 text-lg font-display font-semibold text-slate-100">
          <Tv className="h-5 w-5 text-blue-400" aria-hidden="true" />
          Catálogo de Canais
        </div>

        {loading && <LoadingState rows={3} />}
        {error && <ErrorBanner message={error} onRetry={loadChannels} />}

        {!loading && !error && channels.length === 0 && (
          <EmptyState
            icon="media"
            title={configured ? 'Nenhum canal cadastrado' : 'Catálogo aguardando integração Supabase'}
            description={
              configured
                ? 'Cadastre canais e suas respectivas URLs HLS no painel administrativo para disponibilizá-los aqui.'
                : 'Configure as credenciais do Supabase para armazenar e gerenciar canais reais.'
            }
          />
        )}

        {!loading && !error && channels.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {channels.map((channel) => {
              const isSelected = channel.id === activeChannel?.id && !customStreamUrl;
              return (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => handleSelectChannel(channel)}
                  className={`text-left overflow-hidden rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-blue-500 bg-[#101827]'
                      : 'border-slate-800/90 bg-[#0D121B] hover:border-slate-700'
                  }`}
                >
                  <div className="aspect-video w-full overflow-hidden bg-slate-950">
                    <MediaFrame
                      src={channel.poster_url || '/src/assets/images/nostaltv_signal_studio_1796925190152.jpg'}
                      alt={channel.name}
                      fallbackTitle={channel.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-400">
                      <span>Canal {String(channel.channel_number).padStart(2, '0')} · {channel.category}</span>
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <Radio className="h-3 w-3 text-blue-400" aria-hidden="true" />
                        {channel.stream_url ? (channel.is_live ? 'Ao vivo' : 'HLS') : 'Sem sinal'}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-slate-100 truncate">
                      {channel.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                      {channel.description || 'Canal cadastrado na grade da NostalTV.'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
