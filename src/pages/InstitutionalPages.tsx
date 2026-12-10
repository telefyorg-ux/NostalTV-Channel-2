import { Link } from 'react-router-dom';
import { FileText, HelpCircle, LifeBuoy, ShieldCheck } from 'lucide-react';

export function AjudaPage() {
  const topics = [
    {
      title: 'Como assistir aos canais ao vivo',
      body: 'Acesse a página Conteúdo, escolha a categoria desejada ou pesquise pelo nome do canal. Ao clicar no cartão do canal, o player HLS será carregado automaticamente na página de exibição.',
    },
    {
      title: 'Qualidade do streaming e compatibilidade',
      body: 'O player utiliza HLS.js para adaptar a qualidade do vídeo à velocidade da sua conexão. Você também pode escolher manualmente uma resolução específica ou definir uma preferência na sua conta.',
    },
    {
      title: 'Como contribuir com o RetroMemorial',
      body: 'Faça login em sua conta, acesse /retromemorial e clique em “Criar repositório”. Todo arquivo enviado passa por verificação de integridade SHA-256 e análise da curadoria antes da publicação pública.',
    },
  ];

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-extrabold flex items-center gap-2 text-white">
          <HelpCircle className="w-7 h-7 text-emerald-400" aria-hidden="true" />
          Central de Ajuda
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Orientações rápidas para navegar pelo catálogo, transmissões HLS, alertas e acervo RetroMemorial.
        </p>
      </div>

      <div className="space-y-4">
        {topics.map((t) => (
          <article key={t.title} className="glass-card rounded-2xl p-6">
            <h2 className="font-heading text-lg font-bold text-zinc-100">{t.title}</h2>
            <p className="mt-2 text-sm text-zinc-300 leading-relaxed">{t.body}</p>
          </article>
        ))}
      </div>

      <div className="pt-2">
        <Link to="/suporte" className="text-sm font-medium text-emerald-400 hover:underline">
          Ainda precisa de suporte? Fale com nossa equipe →
        </Link>
      </div>
    </section>
  );
}

export function SuportePage() {
  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-extrabold flex items-center gap-2 text-white">
          <LifeBuoy className="w-7 h-7 text-emerald-400" aria-hidden="true" />
          Suporte NostalTV
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Atendimento técnico para transmissões, conta de usuário e curadoria do RetroMemorial.
        </p>
      </div>

      <div className="glass-card rounded-2xl p-6 space-y-4 text-sm text-zinc-300 leading-relaxed">
        <p>
          Caso encontre alguma transmissão indisponível, erro na grade de programação ou precise solicitar remoção/revisão de um material no RetroMemorial, utilize os recursos de denúncia diretamente na página do repositório ou entre em contato com a administração da sua instância NostalTV.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/alertas" className="rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white">
            Ver comunicados do sistema
          </Link>
          <Link to="/ajuda" className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800">
            Consultar Central de Ajuda
          </Link>
        </div>
      </div>
    </section>
  );
}

export function TermosPage() {
  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="font-heading text-3xl font-extrabold flex items-center gap-2 text-white">
        <FileText className="w-7 h-7 text-emerald-400" aria-hidden="true" />
        Termos de Uso
      </h1>
      <div className="glass-card rounded-2xl p-6 space-y-4 text-sm text-zinc-300 leading-relaxed">
        <p>
          1. A NostalTV é uma plataforma digital dedicada à organização de transmissões ao vivo, alertas públicos e preservação cultural colaborativa via RetroMemorial.
        </p>
        <p>
          2. Todo conteúdo submetido ao RetroMemorial deve informar corretamente sua licença ou condição de domínio público e preservação histórica. Materiais denunciados ou incompatíveis com as diretrizes passam por moderação administrativa.
        </p>
        <p>
          3. A grade de programação exibida na plataforma tem caráter informativo e está sujeita a alterações sem aviso prévio.
        </p>
      </div>
    </section>
  );
}

export function PrivacidadePage() {
  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="font-heading text-3xl font-extrabold flex items-center gap-2 text-white">
        <ShieldCheck className="w-7 h-7 text-emerald-400" aria-hidden="true" />
        Política de Privacidade e LGPD
      </h1>
      <div className="glass-card rounded-2xl p-6 space-y-4 text-sm text-zinc-300 leading-relaxed">
        <p>
          Coletamos apenas os dados essenciais para autenticação, preferências de reprodução e atribuição de autoria nas contribuições enviadas ao RetroMemorial, em conformidade com a Lei Geral de Proteção de Dados (LGPD).
        </p>
        <p>
          O envio de notificações push depende exclusivamente do consentimento explícito do usuário, podendo ser revogado a qualquer momento na página de Alertas ou no navegador.
        </p>
        <p>
          Credenciais e chaves de acesso privadas são processadas exclusivamente no servidor, nunca sendo expostas ao navegador.
        </p>
      </div>
    </section>
  );
}
