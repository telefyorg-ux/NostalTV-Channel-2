import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, ChevronDown, Clock, Globe, Layers, Radio, Sparkles, Tv } from 'lucide-react';
import { HlsPlayer } from '../components/streaming/HlsPlayer';
import { ErrorBanner, LoadingState, MediaFrame } from '../components/ui/StateViews';
import { apiRequest } from '../lib/api';
import type { AlertItem, Channel, LiveStreamConfig, NewsItem } from '../types/nostaltv';

interface HomePayload {
  configured: boolean;
  liveStream: LiveStreamConfig | null;
  channels: Channel[];
  news: NewsItem[];
  alerts: AlertItem[];
}

const whyCards = [
  {
    icon: Globe,
    title: 'Acesso aberto',
    desc: 'Assista aos canais de TV online e filmes do catálogo direto no navegador.',
  },
  {
    icon: Layers,
    title: 'Catálogo organizado',
    desc: 'Canais separados por categoria: esportes, infantil, notícias, variedades e mais.',
  },
  {
    icon: Clock,
    title: 'Grade atualizada',
    desc: 'Programação por canal e horário acompanhando transmissões em tempo real.',
  },
  {
    icon: Tv,
    title: 'Acesso simples',
    desc: 'Basta entrar no catálogo e assistir. Sem cadastro obrigatório.',
  },
];

const faqItems = [
  {
    q: 'Preciso me cadastrar para assistir?',
    a: 'Não. O catálogo e o player estão abertos para todos. Você pode assistir diretamente sem criar conta.',
  },
  {
    q: 'Como o conteúdo e a grade são gerenciados?',
    a: 'Os canais, transmissões HLS e blocos da grade de programação (EPG) são mantidos e atualizados diretamente pela equipe no painel administrativo.',
  },
  {
    q: 'Onde vejo a grade de programação?',
    a: 'Na página Programação, organizada por canal e horário. A programação está sujeita a imprevistos e alterações sem aviso prévio.',
  },
  {
    q: 'Posso assistir no celular?',
    a: 'Sim, a plataforma é responsiva e funciona em celular, tablet e desktop.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const loadHome = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<HomePayload>('/api/home');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar página inicial.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[560px] hero-glow pointer-events-none" />

      {/* Seção de Transmissão ao Vivo no topo (igual ao original tq) */}
      <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4">
        <div className="flex items-center gap-2 mb-4">
          <Radio className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <h2 className="font-heading text-base sm:text-lg font-extrabold text-zinc-100">
            Transmissão ao vivo
          </h2>
        </div>

        {data?.liveStream && data.liveStream.active && data.liveStream.stream_url ? (
          <div className="space-y-3">
            <HlsPlayer
              streamUrl={data.liveStream.stream_url}
              channelName={data.liveStream.title}
              posterUrl={data.liveStream.poster_url}
              isLive
            />
            {data.liveStream.description && (
              <p className="text-sm text-zinc-400">{data.liveStream.description}</p>
            )}
          </div>
        ) : (
          <div className="glass-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-2">
              <p className="text-xs font-mono text-emerald-400">Sinal principal</p>
              <h3 className="font-heading text-xl font-bold text-zinc-100">
                Nenhuma transmissão principal ativa no momento
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Explore os canais disponíveis no catálogo ou configure uma transmissão HLS ao vivo pelo painel administrativo.
              </p>
              <div className="pt-2">
                <Link
                  to="/conteudo"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  Ir para o catálogo de conteúdo
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-5 aspect-video rounded-xl overflow-hidden border border-zinc-800">
              <MediaFrame
                src="/src/assets/images/nostaltv_hero_broadcast_1796925189144.jpg"
                alt="Estúdio de transmissão NostalTV"
                fallbackTitle="NostalTV"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}
      </section>

      {/* Hero principal */}
      <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 lg:pt-12 lg:pb-20">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-card text-xs font-medium text-zinc-300 mb-6">
            <Sparkles className="w-3.5 h-3.5 text-yellow-400" aria-hidden="true" />
            Catálogo aberto para todos
          </div>

          <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-white text-balance">
            Canais de TV Online
            <br className="hidden sm:block" />{' '}
            <span className="gradient-text">ao vivo</span> em um só lugar.
          </h1>

          <p className="mt-6 text-lg text-zinc-400 max-w-xl leading-relaxed">
            A NostalTV reúne canais de TV online, filmes, alertas em tempo real e preservação digital em um catálogo organizado. É só entrar e assistir.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate('/conteudo')}
              className="inline-flex items-center justify-center gap-2 rounded-xl gradient-brand text-white text-base font-semibold h-12 px-7 hover:opacity-95 transition-opacity cursor-pointer"
            >
              Assistir agora
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/retromemorial')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/70 text-zinc-200 text-sm font-medium h-12 px-6 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Conhecer RetroMemorial
            </button>
          </div>
        </div>
      </section>

      {/* Alertas ativos & Canais do banco */}
      {(loading || error || (data && (data.alerts.length > 0 || data.channels.length > 0))) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 space-y-10">
          {loading && <LoadingState rows={2} />}
          {error && <ErrorBanner message={error} onRetry={loadHome} />}

          {!loading && !error && data && data.alerts.length > 0 && (
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between gap-4 mb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Bell className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  Alertas e Comunicados Recentes
                </div>
                <Link to="/alertas" className="text-xs text-emerald-400 hover:underline">
                  Ver todos
                </Link>
              </div>
              <div className="divide-y divide-zinc-800/80">
                {data.alerts.slice(0, 3).map((alert) => (
                  <div key={alert.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-zinc-200">{alert.title}</span>
                    <span className="text-xs font-mono text-zinc-400">
                      {alert.severity === 'urgent' ? 'Urgente' : alert.severity === 'warning' ? 'Atenção' : 'Informativo'}
                      {' · '}
                      {new Date(alert.created_at).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && !error && data && data.channels.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-4 mb-5">
                <h2 className="font-heading text-2xl font-bold text-white">Canais em Destaque</h2>
                <Link to="/conteudo" className="text-sm text-emerald-400 hover:underline">
                  Ver catálogo completo
                </Link>
              </div>
              <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                {data.channels.map((ch) => (
                  <Link
                    key={ch.id}
                    to={`/assistir/${ch.id}`}
                    className="glass-card rounded-2xl overflow-hidden text-left group hover:border-emerald-500/50 transition-colors"
                  >
                    <div className="aspect-video bg-zinc-900 relative overflow-hidden">
                      <MediaFrame
                        src={ch.poster_url || '/src/assets/images/nostaltv_signal_studio_1796925190152.jpg'}
                        alt={ch.name}
                        fallbackTitle={ch.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3.5">
                      <p className="text-[11px] font-mono text-zinc-400">
                        Canal {ch.channel_number} · {ch.category}
                      </p>
                      <h3 className="font-semibold text-sm text-zinc-100 mt-1 truncate">{ch.name}</h3>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Por que assistir aqui? */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-white">
            Por que assistir aqui?
          </h2>
          <p className="mt-3 text-zinc-400">Tudo organizado e sempre atualizado.</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {whyCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="glass-card rounded-2xl p-6 hover:border-emerald-500/40 transition-colors group"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                </div>
                <h3 className="font-semibold text-zinc-100 mb-1.5">{card.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Banner CTA gradiente */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-3xl gradient-brand p-10 lg:p-14 text-center">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-white mb-3">
            Pronto para assistir?
          </h2>
          <p className="text-white/85 mb-6 max-w-xl mx-auto">
            Explore o catálogo de canais de TV online e filmes. Sem cadastro, é só entrar e assistir.
          </p>
          <button
            type="button"
            onClick={() => navigate('/conteudo')}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900/90 text-white hover:bg-zinc-900 text-base font-semibold h-12 px-8 transition-colors cursor-pointer"
          >
            Ver catálogo
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="font-heading text-2xl sm:text-3xl font-bold text-center text-white mb-8">
          Dúvidas frequentes
        </h2>
        <div className="space-y-3">
          {faqItems.map((item, index) => {
            const isOpen = openFaq === index;
            return (
              <div key={item.q} className="glass-card rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-medium text-sm text-zinc-100 hover:bg-zinc-800/40 transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-zinc-400 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
