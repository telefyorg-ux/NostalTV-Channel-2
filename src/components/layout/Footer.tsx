import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-[#070A0F] mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div>
            <Link to="/" className="font-display text-lg font-bold tracking-tight text-slate-100">
              NostalTV
            </Link>
            <p className="mt-2 max-w-md text-sm text-slate-400">
              Transmissão digital em HLS, central pública de alertas e preservação colaborativa de acervos culturais.
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-6 text-sm text-slate-400" aria-label="Links do rodapé">
            <Link to="/streaming" className="hover:text-slate-100 transition-colors whitespace-nowrap">
              Streaming
            </Link>
            <Link to="/alertas" className="hover:text-slate-100 transition-colors whitespace-nowrap">
              Alertas e Notícias
            </Link>
            <Link to="/retromemorial" className="hover:text-slate-100 transition-colors whitespace-nowrap">
              RetroMemorial
            </Link>
            <Link to="/auth" className="hover:text-slate-100 transition-colors whitespace-nowrap">
              Conta
            </Link>
          </nav>
        </div>

        <div className="mt-8 border-t border-slate-800/60 pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <span>NostalTV · Plataforma de Mídia e Memória Digital</span>
          <span>Arquitetura aberta para preservação cultural</span>
        </div>
      </div>
    </footer>
  );
}
