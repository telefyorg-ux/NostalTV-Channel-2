import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowLeft, Menu, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { NOSTALTV_LOGO_PATH } from '../layout/Navbar';

export function RetroLayout({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setMobileOpen(false);
    const trimmed = search.trim();
    navigate(trimmed ? `/retromemorial?q=${encodeURIComponent(trimmed)}` : '/retromemorial');
  };

  const navItems = [
    { to: '/retromemorial', label: 'Explorar', end: true },
    { to: '/retromemorial/painel', label: 'Meus acervos', end: false },
    ...(profile?.role === 'admin' ? [{ to: '/retromemorial/admin', label: 'Curadoria', end: false }] : []),
  ];

  return (
    <div className="retro-bg min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070a0f]/90 backdrop-blur">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link to="/retromemorial" className="flex items-center gap-2.5 shrink-0">
              <img
                src={NOSTALTV_LOGO_PATH}
                alt="NostalTV Brasil"
                className="h-8 w-8 rounded-lg bg-white object-contain p-0.5 ring-1 ring-white/15 shrink-0"
              />
              <span className="font-heading text-sm font-extrabold tracking-tight text-white whitespace-nowrap">
                RetroMemorial
              </span>
            </Link>

            <form onSubmit={handleSearch} className="hidden md:block relative w-64 lg:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar repositórios ou acervos..."
                className="w-full rounded-lg border border-white/10 bg-white/[0.04] pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-emerald-400"
              />
            </form>

            <nav className="hidden md:flex items-center gap-1" aria-label="Navegação RetroMemorial">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <Link
              to="/retromemorial/novo"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Criar repositório
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              NostalTV
            </Link>
            {!user && (
              <Link
                to="/login"
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/5"
              >
                Entrar
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden rounded-lg border border-white/10 p-2 text-zinc-200 cursor-pointer"
            aria-label="Menu RetroMemorial"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#070a0f] px-4 py-4 space-y-3">
            <form onSubmit={handleSearch} className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar repositórios..."
                className="w-full rounded-lg border border-white/10 bg-white/[0.04] pl-8 pr-3 py-2 text-xs text-zinc-100"
              />
            </form>
            <div className="space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 text-xs font-medium ${
                      isActive ? 'bg-white/10 text-white' : 'text-zinc-300'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/retromemorial/novo"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg bg-emerald-500 px-3 py-2 text-center text-xs font-semibold text-zinc-950"
              >
                Criar repositório
              </Link>
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg border border-white/10 px-3 py-2 text-center text-xs font-medium text-zinc-300"
              >
                Voltar à NostalTV
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 py-6">{children}</main>
    </div>
  );
}
