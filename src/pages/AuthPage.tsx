import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { NOSTALTV_LOGO_PATH } from '../components/layout/Navbar';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset' | 'claim-admin' | 'passcode';

export function AuthPage() {
  const {
    user,
    profile,
    needsAdminSetup,
    passcodeConfigured,
    signIn,
    signUp,
    claimAdmin,
    signInWithPasscode,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const resolveInitialMode = (): AuthMode => {
    if (location.pathname === '/register') return 'signup';
    if (location.pathname === '/forgot-password') return 'forgot';
    if (location.pathname === '/reset-password') return 'reset';
    if (location.pathname === '/admin/acesso') {
      if (needsAdminSetup) return 'claim-admin';
      if (passcodeConfigured) return 'passcode';
      return 'login';
    }
    return 'login';
  };

  const [mode, setMode] = useState<AuthMode>(resolveInitialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setMode(resolveInitialMode());
    setErrorMsg(null);
    setInfoMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, needsAdminSetup, passcodeConfigured]);

  useEffect(() => {
    if (user && profile && mode !== 'reset') {
      navigate(profile.role === 'admin' ? '/admin' : '/conta', { replace: true });
    }
  }, [user, profile, navigate, mode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
      } else if (mode === 'signup') {
        if (password.length < 6) {
          throw new Error('A senha deve ter pelo menos 6 caracteres.');
        }
        await signUp(email.trim(), password, fullName.trim());
      } else if (mode === 'claim-admin') {
        if (password.length < 8) {
          throw new Error('A senha administrativa inicial deve ter no mínimo 8 caracteres.');
        }
        await claimAdmin(email.trim(), password, fullName.trim());
      } else if (mode === 'passcode') {
        await signInWithPasscode(passcode, email.trim() || undefined);
      } else if (mode === 'forgot') {
        setInfoMsg(
          'Esta instância utiliza banco de dados local integrado sem servidor SMTP externo. Solicite a redefinição diretamente a um administrador da plataforma.',
        );
      } else if (mode === 'reset') {
        if (password.length < 6) {
          throw new Error('A nova senha deve ter pelo menos 6 caracteres.');
        }
        await apiRequest(
          '/api/auth/reset-password',
          {
            method: 'POST',
            body: JSON.stringify({
              current_password: currentPassword || undefined,
              password,
            }),
          },
          true,
        );
        setInfoMsg('Senha atualizada com sucesso! Redirecionando...');
        setTimeout(() => navigate('/conta'), 1000);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 space-y-4">
      {needsAdminSetup && mode !== 'claim-admin' && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Primeiro acesso do administrador
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            Ainda não há nenhuma conta administrativa configurada no banco de dados local. Crie o primeiro administrador para gerenciar canais, programação e alertas.
          </p>
          <button
            type="button"
            onClick={() => {
              setMode('claim-admin');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
          >
            Configurar administrador inicial
          </button>
        </div>
      )}

      <div className="glass-card rounded-2xl p-6 sm:p-8">
        <div className="text-center">
          <img
            src={NOSTALTV_LOGO_PATH}
            alt="Logo NostalTV Brasil"
            className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-white object-contain p-1 ring-1 ring-white/15 shadow-sm"
          />
          <h1 className="font-heading text-2xl font-bold tracking-tight text-white">
            {mode === 'login'
              ? 'Entrar na NostalTV'
              : mode === 'signup'
              ? 'Criar conta na NostalTV'
              : mode === 'claim-admin'
              ? 'Configurar Administrador Inicial'
              : mode === 'passcode'
              ? 'Acesso Administrativo'
              : mode === 'forgot'
              ? 'Recuperar senha'
              : 'Definir nova senha'}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            {mode === 'claim-admin'
              ? 'Este formulário exclusivo é desativado automaticamente após a criação do primeiro administrador.'
              : 'Acesse sua conta para gerenciar preferências, notificações e contribuições no RetroMemorial.'}
          </p>
        </div>

        {(mode === 'login' || mode === 'signup') && (
          <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-[#09090b] p-1">
            <Link
              to="/login"
              className={`rounded-md py-2 text-center text-xs font-semibold transition-colors ${
                mode === 'login' ? 'gradient-brand text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Entrar
            </Link>
            <Link
              to="/register"
              className={`rounded-md py-2 text-center text-xs font-semibold transition-colors ${
                mode === 'signup' ? 'gradient-brand text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Cadastrar
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {(mode === 'signup' || mode === 'claim-admin') && (
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Nome completo
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100"
                />
              </div>
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                {mode === 'passcode' ? 'E-mail administrativo (opcional)' : 'E-mail'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  required={mode !== 'passcode'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@exemplo.com"
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100"
                />
              </div>
            </div>
          )}

          {mode === 'passcode' && (
            <div>
              <label htmlFor="auth-passcode" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Código administrativo (ADMIN_PASSCODE)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="auth-passcode"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Código configurado no servidor"
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100"
                />
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label htmlFor="auth-current-password" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Senha atual
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="auth-current-password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Sua senha atual"
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100"
                />
              </div>
            </div>
          )}

          {mode !== 'forgot' && mode !== 'passcode' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-zinc-300">
                  {mode === 'reset' ? 'Nova senha' : 'Senha'}
                </label>
                {mode === 'login' && (
                  <Link to="/forgot-password" className="text-xs text-emerald-400 hover:underline">
                    Esqueceu a senha?
                  </Link>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'claim-admin' ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'claim-admin' ? 'Mínimo 8 caracteres' : 'Mínimo 6 caracteres'}
                  className="w-full rounded-lg border border-zinc-800 bg-[#09090b] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="rounded-lg border border-red-900/70 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-lg border border-emerald-900/70 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200 leading-relaxed">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg gradient-brand py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? 'Processando...'
              : mode === 'login'
              ? 'Entrar'
              : mode === 'signup'
              ? 'Criar conta'
              : mode === 'claim-admin'
              ? 'Criar conta administrativa'
              : mode === 'passcode'
              ? 'Acessar painel admin'
              : mode === 'forgot'
              ? 'Ver orientações de recuperação'
              : 'Atualizar senha'}
          </button>

          {mode === 'claim-admin' && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-center text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Voltar ao login comum
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
