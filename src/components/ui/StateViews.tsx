import { useState, type ReactNode } from 'react';
import { AlertTriangle, Database, Film, RefreshCw } from 'lucide-react';

export function LoadingState({ rows = 3, label = 'Carregando dados...' }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-3" role="status" aria-label={label}>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-14 w-full rounded-lg border border-slate-800/80 bg-[#0F141E] animate-pulse"
        />
      ))}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-red-900/60 bg-red-950/30 px-5 py-4 text-sm text-red-200"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-medium text-red-100">Falha ao carregar conteúdo</p>
          <p className="text-red-300/90 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-lg border border-red-800/70 bg-red-900/40 px-4 py-2 text-xs font-medium text-red-100 hover:bg-red-900/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Tentar novamente
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon = 'database',
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: 'database' | 'media';
}) {
  const Icon = icon === 'media' ? Film : Database;
  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0D121B] px-6 py-12 text-center">
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/80 text-blue-400">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-slate-100">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">{description}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function MediaFrame({
  src,
  alt,
  fallbackTitle,
  className = '',
}: {
  src: string | null | undefined;
  alt: string;
  fallbackTitle?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#0B1120] to-[#080B11] text-slate-400 p-4 text-center ${className}`}
      >
        <Film className="h-7 w-7 text-blue-500/70 mb-2" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-300 line-clamp-1">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
