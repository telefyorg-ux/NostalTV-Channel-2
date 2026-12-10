import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, Radio } from 'lucide-react';
import { HlsPlayer } from '../components/streaming/HlsPlayer';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { apiRequest } from '../lib/api';
import type { Channel, ChannelSchedule } from '../types/nostaltv';

export function AssistirPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [channel, setChannel] = useState<Channel | null>(null);
  const [schedules, setSchedules] = useState<ChannelSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadChannel = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ channel: Channel; schedules: ChannelSchedule[] }>(`/api/channels/${id}`);
      setChannel(res.channel);
      setSchedules(res.schedules);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conteúdo não encontrado.');
      setChannel(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadChannel();
  }, [loadChannel]);

  return (
    <section className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">
      <button
        type="button"
        onClick={() => navigate('/conteudo')}
        className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Voltar ao catálogo
      </button>

      {loading ? (
        <LoadingState rows={4} />
      ) : error || !channel ? (
        <EmptyState
          icon="media"
          title="Conteúdo não encontrado"
          description={error || 'Este canal ou conteúdo não está disponível no catálogo.'}
          action={
            <Link
              to="/conteudo"
              className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white"
            >
              Explorar catálogo
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <HlsPlayer
            streamUrl={channel.stream_url}
            channelName={channel.name}
            posterUrl={channel.poster_url}
            isLive={channel.is_live}
          />

          <div className="glass-card rounded-2xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Canal {String(channel.channel_number).padStart(2, '0')}</span>
                <span aria-hidden="true">·</span>
                <span>{channel.category}</span>
              </div>
              <Link to="/programacao" className="text-xs text-emerald-400 hover:underline">
                Ver grade completa
              </Link>
            </div>
            <h1 className="font-heading text-2xl font-bold text-white">{channel.name}</h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              {channel.description || 'Transmissão integrante do catálogo NostalTV.'}
            </p>
          </div>

          <div className="glass-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100 mb-4">
              <CalendarClock className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              Programação do Canal
            </div>
            {schedules.length === 0 ? (
              <p className="text-sm text-zinc-400">Nenhum programa cadastrado para este canal no momento.</p>
            ) : (
              <div className="divide-y divide-zinc-800/80">
                {schedules.map((slot) => (
                  <div key={slot.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-zinc-100">{slot.title}</p>
                      {slot.description && <p className="text-xs text-zinc-400 mt-0.5">{slot.description}</p>}
                    </div>
                    <span className="text-xs font-mono text-emerald-400 whitespace-nowrap">
                      {new Date(slot.start_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      {' – '}
                      {new Date(slot.end_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
