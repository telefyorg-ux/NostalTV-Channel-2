import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Calendar, Play } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { apiRequest } from '../lib/api';
import type { Channel, ChannelSchedule } from '../types/nostaltv';

const NOTICE_TEXT = 'A programação está sujeita a imprevistos e alterações sem aviso prévio.';

export function ProgramacaoPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [schedules, setSchedules] = useState<ChannelSchedule[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEpg = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ configured: boolean; channels: Channel[]; schedules: ChannelSchedule[] }>('/api/epg');
      setConfigured(res.configured);
      setChannels(res.channels);
      setSchedules(res.schedules);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar grade de programação.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEpg();
  }, [loadEpg]);

  return (
    <section className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2 text-white">
          <Calendar className="w-7 h-7 text-emerald-400" aria-hidden="true" />
          Grade de programação
        </h1>
        <p className="text-zinc-400 text-sm mt-1">Programas organizados por canal e horário.</p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
        <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm font-medium text-amber-100">{NOTICE_TEXT}</p>
      </div>

      {loading && <LoadingState rows={4} />}
      {error && <ErrorBanner message={error} onRetry={loadEpg} />}

      {!loading && !error && channels.length === 0 && (
        <EmptyState
          title={configured ? 'Nenhum canal cadastrado na programação ainda.' : 'Grade temporariamente indisponível.'}
          description="Os canais e horários cadastrados no painel administrativo aparecerão organizados aqui."
        />
      )}

      {!loading && !error && channels.length > 0 && (
        <div className="space-y-5">
          {channels.map((ch) => {
            const channelPrograms = schedules.filter((s) => s.channel_id === ch.id);
            return (
              <div key={ch.id} className="glass-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-3">
                  <div>
                    <p className="text-xs font-mono text-emerald-400">
                      Canal {String(ch.channel_number).padStart(2, '0')} · {ch.category}
                    </p>
                    <h2 className="font-heading text-lg font-bold text-white mt-0.5">{ch.name}</h2>
                  </div>
                  <Link
                    to={`/assistir/${ch.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg gradient-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Assistir
                  </Link>
                </div>

                {channelPrograms.length === 0 ? (
                  <p className="text-sm text-zinc-400">Sem blocos horários cadastrados para este canal.</p>
                ) : (
                  <div className="divide-y divide-zinc-800/70">
                    {channelPrograms.map((prog) => (
                      <div key={prog.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-zinc-100">{prog.title}</h3>
                          {prog.description && (
                            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{prog.description}</p>
                          )}
                        </div>
                        <span className="text-xs font-mono text-emerald-400 shrink-0">
                          {new Date(prog.start_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          {' – '}
                          {new Date(prog.end_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
