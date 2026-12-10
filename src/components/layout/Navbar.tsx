import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, User, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export const NOSTALTV_LOGO_PATH = '/assets/aistudio/file_00000000ae30720ea9d295b974ba7e8e_26bbcf01.png';

const navLinks = [
  { to: '/', label: 'Início' },
  { to: '/conteudo', label: 'Conteúdo' },
  { to: '/programacao', label: 'Programação' },
  { to: '/alertas', label: 'Alertas' },
  { to: '/retromemorial', label: 'Retromemorial' },
];

export function BrandLogo({ subtitle, size = 'md' }: { subtitle?: string; size?: 'md' | 'lg' }) {
  const imgClass =
    size === 'lg'
      ? 'h-12 w-12 rounded-xl bg-white object-contain p-0.5 ring-1 ring-white/15 shrink-0'
      : 'h-10 w-10 rounded-xl bg-white object-contain p-0.5 ring-1 ring-white/15 shrink-0';

  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <img src={NOSTALTV_LOGO_PATH} alt="Logo oficial NostalTV Brasil" className={imgClass} />
      <span className="flex flex-col leading-none">
        <span className="font-heading text-lg font-extrabold tracking-tight whitespace-nowrap">
          <span className="gradient-text">Nostal</span>
          <span className="text-yellow-400">TV</span>
        </span>
        {subtitle && (
          <span className="text-[10px] uppercase tracking-[0.16em] text-zinc-400 mt-1 whitespace-nowrap">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

export function Navbar() {
  const { user, profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const goTo = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-50 glass border-b border-zinc-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <Link to="/" onClick={() => setMobileOpen(false)} className="shrink-0">
          <BrandLogo />
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Navegação principal">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-zinc-50 bg-zinc-800/80'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => goTo(profile?.role === 'admin' ? '/admin' : '/conta')}
              className="inline-flex items-center gap-1.5 rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              {profile?.role === 'admin' ? 'Painel admin' : 'Minha conta'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goTo('/login')}
              className="rounded-lg px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800/70 transition-colors whitespace-nowrap cursor-pointer"
            >
              Entrar
            </button>
          )}
        </div>

        <button
          type="button"
          className="md:hidden p-2 rounded-lg hover:bg-zinc-800 text-zinc-200 cursor-pointer"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden glass border-t border-zinc-800/80 px-4 py-4 space-y-1">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-800/60'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-3 border-t border-zinc-800/80 flex flex-col gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => goTo('/conta')}
                  className="w-full rounded-lg gradient-brand px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Minha conta
                </button>
                {profile?.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => goTo('/admin')}
                    className="w-full rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 cursor-pointer"
                  >
                    Painel admin
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => goTo('/login')}
                className="w-full rounded-lg border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-100 cursor-pointer"
              >
                Entrar
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
