import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { AuthProvider } from './contexts/AuthContext';
import { AccountLayout, AccountProfileTab } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { AlertsPage } from './pages/AlertsPage';
import { AssistirPage } from './pages/AssistirPage';
import { AuthPage } from './pages/AuthPage';
import { ConteudoPage } from './pages/ConteudoPage';
import { HomePage } from './pages/HomePage';
import { AjudaPage, PrivacidadePage, SuportePage, TermosPage } from './pages/InstitutionalPages';
import { ProgramacaoPage } from './pages/ProgramacaoPage';
import { RetroMemorialPage } from './pages/RetroMemorialPage';
import { RetroRepoPage } from './pages/RetroRepoPage';
import {
  RetroAdminPage,
  RetroNewRepoPage,
  RetroPanelPage,
  RetroUserPage,
} from './pages/RetroSubPages';

function MainShell() {
  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
      <p className="font-mono text-xs text-emerald-400">404</p>
      <h1 className="font-heading text-3xl font-bold text-white">Página não encontrada</h1>
      <p className="text-sm text-zinc-400">
        O endereço acessado não corresponde a nenhuma seção da NostalTV.
      </p>
      <Link
        to="/"
        className="inline-block rounded-lg gradient-brand px-4 py-2 text-xs font-semibold text-white"
      >
        Ir para a página inicial
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Rotas principais com cabeçalho e rodapé da NostalTV */}
          <Route element={<MainShell />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/conteudo" element={<ConteudoPage />} />
            <Route path="/streaming" element={<Navigate to="/conteudo" replace />} />
            <Route path="/assistir/:id" element={<AssistirPage />} />
            <Route path="/programacao" element={<ProgramacaoPage />} />
            <Route path="/alertas" element={<AlertsPage />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/auth" element={<Navigate to="/login" replace />} />
            <Route path="/register" element={<AuthPage />} />
            <Route path="/forgot-password" element={<AuthPage />} />
            <Route path="/reset-password" element={<AuthPage />} />
            <Route path="/ajuda" element={<AjudaPage />} />
            <Route path="/suporte" element={<SuportePage />} />
            <Route path="/termos" element={<TermosPage />} />
            <Route path="/privacidade" element={<PrivacidadePage />} />

            <Route path="/conta" element={<AccountLayout />}>
              <Route index element={<AccountProfileTab />} />
              <Route path="conteudo" element={<ConteudoPage embedded />} />
            </Route>
            <Route path="/perfil" element={<Navigate to="/conta" replace />} />

            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/acesso" element={<AuthPage />} />
          </Route>

          {/* Rotas do RetroMemorial com shell GitHub-style dedicado */}
          <Route path="/retromemorial" element={<RetroMemorialPage />} />
          <Route path="/retromemorial/novo" element={<RetroNewRepoPage />} />
          <Route path="/retromemorial/painel" element={<RetroPanelPage />} />
          <Route path="/retromemorial/admin" element={<RetroAdminPage />} />
          <Route path="/retromemorial/u/:login" element={<RetroUserPage />} />
          <Route path="/retromemorial/r/:owner/:name" element={<RetroRepoPage />} />
          <Route path="/retromemorial/item/:id" element={<RetroRepoPage />} />

          <Route element={<MainShell />}>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
