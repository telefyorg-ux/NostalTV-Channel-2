import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Maximize2, Pause, Play, Radio, RefreshCw, Volume2, VolumeX } from 'lucide-react';

interface QualityOption {
  index: number;
  label: string;
}

interface HlsPlayerProps {
  streamUrl: string | null;
  channelName: string;
  posterUrl?: string | null;
  isLive?: boolean;
}

export function HlsPlayer({ streamUrl, channelName, posterUrl, isLive = false }: HlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qualities, setQualities] = useState<QualityOption[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number>(-1);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setErrorMsg(null);
    setQualities([]);
    setSelectedLevel(-1);
    setIsPlaying(false);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (!streamUrl) {
      video.removeAttribute('src');
      video.load();
      setLoading(false);
      return;
    }

    let parsedProtocol = '';
    try {
      parsedProtocol = new URL(streamUrl).protocol;
    } catch {
      setErrorMsg('URL de transmissão inválida.');
      return;
    }

    if (parsedProtocol !== 'http:' && parsedProtocol !== 'https:') {
      setErrorMsg('Protocolo não suportado para reprodução.');
      return;
    }

    setLoading(true);

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 60,
      });
      hlsRef.current = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        setLoading(false);
        const options: QualityOption[] = data.levels.map((lvl, idx) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `Nível ${idx + 1}`,
        }));
        setQualities(options);
        video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        setLoading(false);
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          setErrorMsg('Falha de rede ao carregar o fluxo HLS (.m3u8). Verifique se o servidor de transmissão permite CORS.');
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
          setErrorMsg('Erro de decodificação de mídia. Tentando recuperar reprodução.');
        } else {
          setErrorMsg('Não foi possível reproduzir esta transmissão HLS.');
          hls.destroy();
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl;
      const onCanPlay = () => {
        setLoading(false);
        video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      };
      const onError = () => {
        setLoading(false);
        setErrorMsg('Não foi possível carregar o fluxo HLS nativo.');
      };
      video.addEventListener('canplay', onCanPlay);
      video.addEventListener('error', onError);
      return () => {
        video.removeEventListener('canplay', onCanPlay);
        video.removeEventListener('error', onError);
      };
    }

    setLoading(false);
    setErrorMsg('Este navegador não oferece suporte a HLS.');
  }, [streamUrl, reloadNonce]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || !streamUrl) return;
    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  const handleVolumeChange = (next: number) => {
    const video = videoRef.current;
    setVolume(next);
    if (!video) return;
    video.volume = next;
    if (next === 0) {
      video.muted = true;
      setIsMuted(true);
    } else if (video.muted) {
      video.muted = false;
      setIsMuted(false);
    }
  };

  const handleQualityChange = (levelIndex: number) => {
    setSelectedLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      ref={containerRef}
      className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#05070C]"
    >
      <div className="relative aspect-video w-full bg-black">
        <video
          ref={videoRef}
          poster={posterUrl || undefined}
          playsInline
          className="h-full w-full object-contain"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />

        {/* Estado sem URL configurada */}
        {!streamUrl && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#0C1220] to-[#06090F] px-6 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/90 text-blue-400">
              <Radio className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="font-display text-lg font-semibold text-slate-100">{channelName}</h3>
            <p className="mt-2 max-w-md text-sm text-slate-400">
              Nenhuma URL HLS (.m3u8) foi vinculada a este canal no momento. Configure uma transmissão real no painel administrativo ou utilize o campo de teste abaixo.
            </p>
          </div>
        )}

        {/* Estado de carregamento */}
        {loading && streamUrl && !errorMsg && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-slate-200">
            <div className="h-8 w-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
            <span className="mt-3 text-xs font-medium text-slate-300">Conectando fluxo HLS...</span>
          </div>
        )}

        {/* Estado de erro */}
        {errorMsg && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 px-6 text-center">
            <p className="max-w-md text-sm font-medium text-red-200">{errorMsg}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Reconectar transmissão
            </button>
          </div>
        )}
      </div>

      {/* Barra de controles do player */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 bg-[#0B0F17] px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!streamUrl}
            aria-label={isPlaying ? 'Pausar transmissão' : 'Reproduzir transmissão'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            disabled={!streamUrl}
            aria-label={isMuted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            aria-label="Volume"
            className="w-20 accent-blue-500 cursor-pointer hidden sm:block"
          />

          <div className="text-xs text-slate-400 hidden sm:flex items-center gap-2 pl-2">
            <span className="font-medium text-slate-200 truncate max-w-[180px]">{channelName}</span>
            <span aria-hidden="true">·</span>
            <span>{isLive && streamUrl ? 'Transmissão ativa' : streamUrl ? 'Sob demanda' : 'Sem sinal'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {qualities.length > 0 && (
            <select
              value={selectedLevel}
              onChange={(e) => handleQualityChange(Number(e.target.value))}
              aria-label="Qualidade do vídeo"
              className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={-1}>Qualidade: Auto</option>
              {qualities.map((q) => (
                <option key={q.index} value={q.index}>
                  {q.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Tela cheia"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
