import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const navLinks = [
  { to: '/', label: 'Início' },
  { to: '/streaming', label: 'Streaming' },
  { to: '/alertas', label: 'Alertas' },
  { to: '/retromemorial', label: 'RetroMemorial' },
];

export function Navbar() {
  const { user, profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryActionTo = user
    ? profile?.role === 'admin'
      ? '/admin'
      : '/perfil'
    : '/auth';

  const primaryActionLabel = user
    ? profile?.role === 'admin'
      ? 'Painel Admin'
      : 'Meu Perfil'
    : 'Entrar';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#080B11]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
        {/* Zona 1: Wordmark em linha única */}
        <Link
          to="/"
          className="font-display text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 hover:text-blue-400 transition-colors"
        >
          NostalTV
        </Link>

        {/* Zona 2: Links de navegação concisos em linha única */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Navegação principal">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? 'text-blue-400 border-blue-500'
                    : 'text-slate-300 border-transparent hover:text-slate-50 hover:border-slate-700'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          {user && profile?.role === 'admin' && (
            <NavLink
              to="/perfil"
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? 'text-blue-400 border-blue-500'
                    : 'text-slate-300 border-transparent hover:text-slate-50 hover:border-slate-700'
                }`
              }
            >
              Perfil
            </NavLink>
          )}
        </nav>

        {/* Zona 3: Ação primária única + menu mobile */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to={primaryActionTo}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
          >
            {primaryActionLabel}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileOpen}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Gaveta mobile */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800/80 bg-[#0A0E17] px-4 py-4 space-y-2">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-300'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          {user && (
            <NavLink
              to="/perfil"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-300'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-50'
                }`
              }
            >
              Meu Perfil
            </NavLink>
          )}
          <Link
            to={primaryActionTo}
            onClick={() => setMobileOpen(false)}
            className="mt-2 block w-full rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            {primaryActionLabel}
          </Link>
        </div>
      )}
    </header>
  );
}
