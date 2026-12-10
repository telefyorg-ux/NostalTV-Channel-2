import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, BookOpen, GitBranch, Newspaper, Play, Radio } from 'lucide-react';
import { motion } from 'motion/react';
import { EmptyState, ErrorBanner, LoadingState, MediaFrame } from '../components/ui/StateViews';
import { apiRequest } from '../lib/api';
import type { AlertItem, Channel, NewsItem, RetroMemorialItem } from '../types/nostaltv';

interface HomePayload {
  configured: boolean;
  channels: Channel[];
  news: NewsItem[];
  alerts: AlertItem[];
  memorialItems: RetroMemorialItem[];
}

export function HomePage() {
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    <div className="space-y-20 pb-8">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p className="text-xs font-medium tracking-wide text-blue-400">
              Transmissão digital · Jornalismo · Preservação histórica
            </p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-50 leading-[1.1] text-balance">
              Sinal vivo para o presente, memória intacta para o futuro.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              A NostalTV reúne transmissões contínuas em HLS, central de alertas públicos, editorial de notícias e o acervo colaborativo RetroMemorial em uma arquitetura única.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/streaming"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Assistir transmissões
              </Link>
              <Link
                to="/retromemorial"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0F141E] px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-700 hover:text-white transition-colors whitespace-nowrap"
              >
                Explorar RetroMemorial
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[260px] overflow-hidden rounded-xl border border-slate-800/90 bg-[#0D121B]">
              <MediaFrame
                src="/src/assets/images/nostaltv_hero_broadcast_1796925189144.jpg"
                alt="Estúdio de controle e transmissão da NostalTV"
                fallbackTitle="Central de Transmissão NostalTV"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080B11]/85 via-[#080B11]/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-blue-300 font-medium">Infraestrutura HLS Adaptativa</p>
                  <p className="text-sm font-semibold text-slate-100 mt-0.5">
                    Reprodução contínua com controle de qualidade e grade em tempo real
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Faixa de pilares abaixo do hero */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-slate-800/80 pt-8">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Radio className="h-4 w-4 text-blue-400" aria-hidden="true" />
              Streaming HLS Nativo
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Grade de canais com seleção automática de bitrate, recuperação de falhas e programação vinculada.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Bell className="h-4 w-4 text-blue-400" aria-hidden="true" />
              Central de Alertas e Notícias
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Comunicados oficiais, avisos operacionais e notícias preparados para feeds externos e notificações.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <GitBranch className="h-4 w-4 text-blue-400" aria-hidden="true" />
              Preservação RetroMemorial
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Repositório colaborativo de músicas, livros e arquivos com histórico de commits e revisão editorial.
            </p>
          </div>
        </div>
      </section>

      {/* Alertas ativos */}
      {data && data.alerts.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="font-display text-base font-semibold text-slate-100">
                Comunicados e Alertas Recentes
              </h2>
              <Link to="/alertas" className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap">
                Ver central completa
              </Link>
            </div>
            <div className="divide-y divide-slate-800/80">
              {data.alerts.slice(0, 3).map((alert) => (
                <div key={alert.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-100">{alert.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{alert.message}</p>
                  </div>
                  <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                    {alert.severity === 'urgent' ? 'Urgente' : alert.severity === 'warning' ? 'Atenção' : 'Informativo'}
                    {' · '}
                    {new Date(alert.created_at).toLocaleDateString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Canais e Destaques */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-100">
              Canais da Rede
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Catálogo sincronizado diretamente do banco de dados da plataforma.
            </p>
          </div>
          <Link
            to="/streaming"
            className="text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
          >
            Abrir player
          </Link>
        </div>

        {loading && <LoadingState rows={3} />}
        {error && <ErrorBanner message={error} onRetry={loadHome} />}

        {!loading && !error && data && data.channels.length === 0 && (
          <EmptyState
            icon="media"
            title={data.configured ? 'Nenhum canal cadastrado até o momento' : 'Plataforma aguardando configuração do Supabase'}
            description={
              data.configured
                ? 'Os canais reais aparecerão aqui assim que forem cadastrados pela equipe administrativa.'
                : 'Configure as variáveis do Supabase no ambiente e execute o arquivo supabase/schema.sql para ativar os canais reais.'
            }
            action={
              <Link
                to="/streaming"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                Ir para Streaming
              </Link>
            }
          />
        )}

        {!loading && !error && data && data.channels.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.channels.map((channel) => (
              <Link
                key={channel.id}
                to={`/streaming?canal=${encodeURIComponent(channel.id)}`}
                className="group overflow-hidden rounded-xl border border-slate-800/90 bg-[#0D121B] hover:border-blue-500/60 transition-colors"
              >
                <div className="aspect-video w-full overflow-hidden bg-slate-950">
                  <MediaFrame
                    src={channel.poster_url || '/src/assets/images/nostaltv_signal_studio_1796925190152.jpg'}
                    alt={channel.name}
                    fallbackTitle={channel.name}
                    className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-5">
                  <div className="text-xs font-mono text-slate-400">
                    Canal {String(channel.channel_number).padStart(2, '0')} · {channel.category} ·{' '}
                    <span className={channel.is_live && channel.stream_url ? 'text-blue-400' : 'text-slate-500'}>
                      {channel.is_live && channel.stream_url ? 'Ao vivo' : channel.stream_url ? 'Disponível' : 'Sem fluxo configurado'}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-100 group-hover:text-blue-300 transition-colors">
                    {channel.name}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-400 line-clamp-2">
                    {channel.description || 'Canal integrado ao catálogo da NostalTV.'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* RetroMemorial Destaque */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch rounded-xl border border-slate-800/80 bg-[#0C1018] p-6 sm:p-8">
          <div className="lg:col-span-5">
            <div className="h-full min-h-[220px] overflow-hidden rounded-lg border border-slate-800">
              <MediaFrame
                src="/src/assets/images/nostaltv_archive_vault_1796925189170.jpg"
                alt="Arquivo histórico RetroMemorial"
                fallbackTitle="RetroMemorial"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-400">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Preservação Colaborativa
            </div>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 text-balance">
              RetroMemorial: acervo histórico versionado pela comunidade
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-300">
              Envie músicas, livros, documentos e arquivos históricos com registro de integridade SHA-256, histórico de revisões estilo Git e moderação transparente.
            </p>

            {data && data.memorialItems.length > 0 && (
              <div className="mt-5 divide-y divide-slate-800/80 border-t border-slate-800/80">
                {data.memorialItems.slice(0, 3).map((item) => (
                  <Link
                    key={item.id}
                    to={`/retromemorial?item=${encodeURIComponent(item.id)}`}
                    className="py-2.5 flex items-center justify-between gap-4 text-sm hover:text-blue-300 transition-colors"
                  >
                    <span className="font-medium text-slate-200 truncate">{item.title}</span>
                    <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                      {item.category} {item.era_year ? `· ${item.era_year}` : ''}
                    </span>
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-6">
              <Link
                to="/retromemorial"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                Acessar biblioteca RetroMemorial
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Últimas Notícias */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-100">
              Últimas Notícias
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Publicações editoriais e boletins preparados para futuras APIs de notícias.
            </p>
          </div>
          <Link
            to="/alertas"
            className="text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
          >
            Todas as notícias
          </Link>
        </div>

        {!loading && !error && data && data.news.length === 0 && (
          <EmptyState
            title="Nenhuma notícia publicada"
            description="Quando editores ou provedores externos cadastrarem notícias, elas serão exibidas aqui."
          />
        )}

        {!loading && !error && data && data.news.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {data.news.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-800/90 bg-[#0D121B] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Newspaper className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(item.published_at).toLocaleDateString('pt-BR')}</span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold text-slate-100">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400 line-clamp-3">
                    {item.summary}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-800/70 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Fonte: {item.source_provider}</span>
                  <Link to="/alertas" className="font-medium text-blue-400 hover:text-blue-300">
                    Ler na central
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
