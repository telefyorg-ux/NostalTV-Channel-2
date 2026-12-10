import { Link } from 'react-router-dom';
import { BrandLogo } from './Navbar';

const platformLinks = [
  { label: 'Conteúdo', to: '/conteudo' },
  { label: 'Programação', to: '/programacao' },
  { label: 'Alertas', to: '/alertas' },
  { label: 'Retromemorial', to: '/retromemorial' },
  { label: 'Entrar', to: '/login' },
  { label: 'Criar conta', to: '/register' },
];

const supportLinks = [
  { label: 'Minha conta', to: '/conta' },
  { label: 'Central de ajuda', to: '/ajuda' },
  { label: 'Termos de uso', to: '/termos' },
  { label: 'Privacidade', to: '/privacidade' },
];

export function Footer() {
  return (
    <footer className="border-t border-zinc-800/70 bg-[#09090b]/70 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid gap-8 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="mb-3">
            <BrandLogo subtitle="Brasil · Channel Site" size="lg" />
          </div>
          <p className="text-sm text-zinc-400 max-w-sm leading-relaxed">
            Canais de TV online e filmes em um só lugar. Todo o catálogo aberto para você assistir quando quiser.
          </p>
          <p className="text-sm text-zinc-400 max-w-sm mt-3">
            Precisa de ajuda? Consulte a{' '}
            <Link to="/ajuda" className="text-emerald-400 hover:underline">
              Central de ajuda
            </Link>{' '}
            ou fale com o{' '}
            <Link to="/suporte" className="text-emerald-400 hover:underline">
              Suporte
            </Link>
            .
          </p>
        </div>

        <div>
          <h4 className="font-semibold text-sm text-zinc-100 mb-3">
            <Link to="/" className="hover:text-emerald-400 transition-colors">
              Plataforma
            </Link>
          </h4>
          <ul className="space-y-2 text-sm text-zinc-400">
            {platformLinks.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="hover:text-zinc-100 transition-colors">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-sm text-zinc-100 mb-3">
            <Link to="/suporte" className="hover:text-emerald-400 transition-colors">
              Suporte
            </Link>
          </h4>
          <ul className="space-y-2 text-sm text-zinc-400">
            {supportLinks.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="hover:text-zinc-100 transition-colors">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-zinc-800/70 py-6 px-4 text-center text-xs text-zinc-500">
        © {new Date().getFullYear()} NostalTV. Todos os direitos reservados.
      </div>
    </footer>
  );
}
