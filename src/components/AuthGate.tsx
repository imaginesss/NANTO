import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { OfflineIndicator } from './PWAControls';

interface AuthGateProps {
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  isOnline: boolean;
  theme: 'dark' | 'light';
  localWorksCount: number;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onEmailSignIn: (
    email: string,
    password: string,
    isRegister: boolean
  ) => void;
  onResetPassword: (email: string) => void;
}

function getPasswordStrength(password: string): {
  level: 0 | 1 | 2 | 3;
  label: string;
} {
  if (!password) return { level: 0, label: '' };
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
  if (score <= 1) return { level: 1, label: 'Básica' };
  if (score === 2) return { level: 2, label: 'Buena' };
  return { level: 3, label: 'Fuerte' };
}

export const AuthGate: React.FC<AuthGateProps> = ({
  authReady,
  authBusy,
  authError,
  isOnline,
  theme,
  localWorksCount,
  onToggleTheme,
  onEmailSignIn,
  onResetPassword,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<
    string | null
  >(null);

  const isRegister = mode === 'register';
  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setLocalValidationError(null);
    setConfirmPassword('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalValidationError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setLocalValidationError('Escribe tu correo electrónico.');
      return;
    }
    if (!password) {
      setLocalValidationError('Escribe tu contraseña.');
      return;
    }
    if (isRegister && password.length < 6) {
      setLocalValidationError(
        'La contraseña debe tener al menos 6 caracteres.'
      );
      return;
    }
    if (isRegister && confirmPassword && password !== confirmPassword) {
      setLocalValidationError('Las contraseñas no coinciden.');
      return;
    }

    onEmailSignIn(cleanEmail, password, isRegister);
  };

  const visibleMessage = localValidationError || authError;
  const isInfoNotice =
    !localValidationError &&
    Boolean(
      authError &&
        (authError.toLowerCase().includes('enlace') ||
          authError.toLowerCase().includes('enviamos'))
    );

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface transition-colors">
      <OfflineIndicator isOnline={isOnline} />

      {/* Barra superior minimalista */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}nanto-logo.png`}
            alt="Logo de NANTO"
            className="w-auto h-9 rounded object-contain"
          />
          <div className="flex items-baseline gap-2">
            <span className="font-headline text-lg font-semibold tracking-tight">
              NANTO
            </span>
            <span className="hidden sm:inline text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
              ESTUDIO
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Cambiar tema"
          className="h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-accent-gold transition-colors"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-accent-gold" />
              <span className="hidden sm:inline">Claro</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-accent-gold" />
              <span className="hidden sm:inline">Oscuro</span>
            </>
          )}
        </button>
      </header>

      {/* Tarjeta principal centrada */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-[420px] rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-6 sm:p-8 shadow-md flex flex-col gap-6">
          {/* Cabecera */}
          <div className="flex flex-col items-center text-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-accent-gold/15 text-accent-gold border border-accent-gold/25">
              <Sparkles className="w-3 h-3" />
              {isRegister ? 'Crear espacio de escritura' : 'Acceso a tu estudio'}
            </span>

            <h1 className="font-headline text-2xl sm:text-3xl font-medium tracking-tight">
              {isRegister ? 'Crea tu cuenta' : 'Inicia sesión'}
            </h1>

            <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs leading-relaxed">
              {isRegister
                ? 'Empieza con tu correo y contraseña; tus borradores se guardan automáticamente.'
                : 'Ingresa con tu correo y contraseña para retomar tus historias.'}
            </p>
          </div>

          {/* Selector de pestañas */}
          <div
            role="tablist"
            aria-label="Modo de acceso"
            className="grid grid-cols-2 p-1 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              disabled={authBusy}
              onClick={() => switchMode('login')}
              className={`h-9 rounded-full text-xs font-semibold transition-all ${
                !isRegister
                  ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Iniciar sesión
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              disabled={authBusy}
              onClick={() => switchMode('register')}
              className={`h-9 rounded-full text-xs font-semibold transition-all ${
                isRegister
                  ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          {/* Formulario Correo + Contraseña */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface">
                Correo electrónico
              </span>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 pointer-events-none" />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  disabled={authBusy || !authReady}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (localValidationError) setLocalValidationError(null);
                  }}
                  placeholder="tucorreo@ejemplo.com"
                  className="w-full h-11 pl-10 pr-3.5 rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/80 dark:border-dark-outline-variant/80 text-sm placeholder:text-light-on-surface-variant/50 dark:placeholder:text-dark-on-surface-variant/50 focus:outline-none focus:border-accent-gold focus:ring-2 focus:ring-accent-gold/20 transition-all"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface">
                  Contraseña
                </span>
                {!isRegister && (
                  <button
                    type="button"
                    disabled={authBusy || !isOnline}
                    onClick={() => {
                      setLocalValidationError(null);
                      onResetPassword(email);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-gold hover:underline disabled:opacity-50"
                  >
                    <KeyRound className="w-3 h-3" />
                    Recuperar acceso
                  </button>
                )}
              </div>

              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                  disabled={authBusy || !authReady}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (localValidationError) setLocalValidationError(null);
                  }}
                  placeholder={
                    isRegister
                      ? 'Crea una contraseña (mín. 6 caracteres)'
                      : 'Escribe tu contraseña'
                  }
                  className="w-full h-11 pl-10 pr-11 rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/80 dark:border-dark-outline-variant/80 text-sm placeholder:text-light-on-surface-variant/50 dark:placeholder:text-dark-on-surface-variant/50 focus:outline-none focus:border-accent-gold focus:ring-2 focus:ring-accent-gold/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={
                    showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center absolute right-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Barra sutil de nivel de contraseña solo en registro */}
              {isRegister && password.length > 0 && (
                <div className="mt-1 flex flex-col gap-1">
                  <div className="grid grid-cols-3 gap-1.5 h-1.5">
                    {[1, 2, 3].map((segment) => (
                      <span
                        key={segment}
                        className={`rounded-full transition-colors ${
                          strength.level >= segment
                            ? strength.level === 1
                              ? 'bg-amber-500'
                              : strength.level === 2
                                ? 'bg-accent-gold'
                                : 'bg-emerald-500'
                            : 'bg-light-outline-variant/40 dark:bg-dark-outline-variant/40'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Seguridad: <strong className="font-medium">{strength.label}</strong>
                  </span>
                </div>
              )}
            </label>

            {isRegister && (
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface">
                  Confirmar contraseña
                </span>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    disabled={authBusy || !authReady}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (localValidationError) setLocalValidationError(null);
                    }}
                    placeholder="Repite tu contraseña"
                    className="w-full h-11 pl-10 pr-3.5 rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/80 dark:border-dark-outline-variant/80 text-sm placeholder:text-light-on-surface-variant/50 dark:placeholder:text-dark-on-surface-variant/50 focus:outline-none focus:border-accent-gold focus:ring-2 focus:ring-accent-gold/20 transition-all"
                  />
                </div>
              </label>
            )}

            {visibleMessage && (
              <div
                role="alert"
                className={`rounded-2xl px-3.5 py-2.5 text-xs flex items-start gap-2 border ${
                  isInfoNotice
                    ? 'border-accent-gold/50 bg-accent-gold/10 text-light-on-surface dark:text-dark-on-surface'
                    : 'border-red-500/40 bg-red-500/10 text-light-on-surface dark:text-dark-on-surface'
                }`}
              >
                {isInfoNotice && (
                  <CheckCircle2 className="w-4 h-4 text-accent-gold shrink-0 mt-0.5" />
                )}
                <span>{visibleMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy || !authReady || !isOnline}
              className="mt-1 h-11 w-full rounded-full bg-accent-gold text-light-on-primary-container text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.99] disabled:opacity-50 disabled:active:scale-100 transition-all shadow-xs"
            >
              <span>
                {!authReady
                  ? 'Verificando sesión…'
                  : authBusy
                    ? isRegister
                      ? 'Creando cuenta…'
                      : 'Iniciando sesión…'
                    : isRegister
                      ? 'Crear cuenta'
                      : 'Iniciar sesión'}
              </span>
              {!authBusy && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Pie */}
          <div className="pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex flex-col gap-2 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {localWorksCount > 0 && (
              <div className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-mono text-[11px] tabular-nums">
                <span>
                  {localWorksCount}{' '}
                  {localWorksCount === 1 ? 'obra local' : 'obras locales'} listas
                  para sincronizar
                </span>
              </div>
            )}

            <p>
              {isRegister ? '¿Ya tienes una cuenta?' : '¿Aún no tienes cuenta?'}{' '}
              <button
                type="button"
                disabled={authBusy}
                onClick={() => switchMode(isRegister ? 'login' : 'register')}
                className="font-semibold text-accent-gold hover:underline"
              >
                {isRegister ? 'Inicia sesión' : 'Crear una aquí'}
              </button>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
