import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { AuthProvider } from './contexts/AuthContext';
import { AdminPage } from './pages/AdminPage';
import { AlertsPage } from './pages/AlertsPage';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { ProfilePage } from './pages/ProfilePage';
import { RetroMemorialPage } from './pages/RetroMemorialPage';
import { StreamingPage } from './pages/StreamingPage';

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
      <p className="font-mono text-xs text-blue-400">404</p>
      <h1 className="font-display text-3xl font-bold text-slate-50">Página não encontrada</h1>
      <p className="text-sm text-slate-400">
        O endereço acessado não corresponde a nenhuma seção da NostalTV.
      </p>
      <Link
        to="/"
        className="inline-block rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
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
        <div className="min-h-screen flex flex-col bg-[#080B11] text-slate-100">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/streaming" element={<StreamingPage />} />
              <Route path="/alertas" element={<AlertsPage />} />
              <Route path="/retromemorial" element={<RetroMemorialPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/perfil" element={<ProfilePage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
