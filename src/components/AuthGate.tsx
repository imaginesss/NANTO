import React, { useState } from 'react';
import { Moon, Sun, WifiOff } from 'lucide-react';
import { PWAInstallButton } from './PWAControls';

interface AuthGateProps {
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  isOnline: boolean;
  theme: 'dark' | 'light';
  localWorksCount: number;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onEmailSignIn: (email: string, password: string, isRegister: boolean) => void;

}

export const AuthGate: React.FC<AuthGateProps> = ({
  authReady,
  authBusy,
  authError,
  isOnline,
  theme,
  localWorksCount,
  onEmailSignIn,
  onToggleTheme,
  onSignIn,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-light-background dark:bg-black text-light-on-surface dark:text-dark-on-surface">
      {/* Cabecera minimalista */}
      <header className="h-16 px-5 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}nanto-logo.webp`}
            alt="Logo de NANTO"
            className="w-7 h-7 rounded object-contain"
          />
          <span className="font-headline text-lg font-semibold tracking-tight">
            NANTO
          </span>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'
            }
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Centro */}
      <main className="flex-1 flex items-center justify-center px-5 pb-14">
        {!authReady ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <img
              src={`${import.meta.env.BASE_URL}nanto-logo.webp`}
              alt="Logo de NANTO"
              className="w-12 h-12 rounded-lg object-contain opacity-90"
            />
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Verificando tu sesión…
            </p>
          </div>
        ) : (
          <section className="w-full max-w-sm rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-7 sm:p-8 flex flex-col items-center text-center gap-6">
            <img
              src={`${import.meta.env.BASE_URL}nanto-logo.webp`}
              alt="Logo de NANTO"
              className="w-16 h-16 rounded-xl object-contain"
            />

            <div className="flex flex-col gap-2">
              <h1 className="font-headline text-3xl sm:text-4xl font-medium tracking-tight">
                Bienvenido a NANTO
              </h1>
              <p className="text-sm leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Inicia sesión para abrir tu biblioteca, editor, personajes,
                universos y cronologías sincronizados en la nube.
              </p>
            </div>

            {!isOnline && (
              <div
                role="status"
                className="w-full rounded-lg border border-accent-gold/40 bg-accent-gold/10 px-3.5 py-2.5 text-xs flex items-center justify-center gap-2 text-light-on-surface dark:text-dark-on-surface"
              >
                <WifiOff className="w-3.5 h-3.5 text-accent-gold shrink-0" />
                <span>
                  Necesitas conexión a internet para iniciar sesión por primera
                  vez.
                </span>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="w-full rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-light-on-surface dark:text-dark-on-surface"
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              disabled={authBusy || !isOnline}
              onClick={onSignIn}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-accent-gold text-light-on-primary-container font-medium text-sm py-3 px-5 hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold disabled:opacity-50"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="w-4 h-4 shrink-0"
                fill="currentColor"
              >
                <path d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.97 2.99v2.48h3.18c1.86-1.71 2.94-4.24 2.94-7.24 0-.42-.04-.82-.12-1.21h-.12z" />
                <path d="M12.17 22c2.65 0 4.88-.88 6.5-2.38l-3.18-2.48c-.88.59-2 .94-3.32.94-2.55 0-4.72-1.72-5.49-4.04H3.39v2.56A9.82 9.82 0 0 0 12.17 22z" />
                <path d="M6.68 14.04a5.9 5.9 0 0 1 0-3.78V7.7H3.39a9.82 9.82 0 0 0 0 8.9l3.29-2.56z" />
                <path d="M12.17 6.22c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 3.28 14.82 2.3 12.17 2.3a9.82 9.82 0 0 0-8.78 5.4l3.29 2.56c.77-2.32 2.94-4.04 5.49-4.04z" />
              </svg>
              <span>
                {authBusy ? 'Conectando…' : 'Continuar con Google'}
              </span>
            </button>
<form
  onSubmit={(e) => {
    e.preventDefault();
    onEmailSignIn(email.trim(), password, isRegister);
  }}
  className="mt-4 space-y-2.5 text-left"
>
  <input
    type="email"
    required
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    placeholder="Correo electrónico"
    className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none"
  />
  <input
    type="password"
    required
    minLength={6}
    value={password}
    onChange={(e) => setPassword(e.target.value)}
    placeholder="Contraseña (mín. 6 caracteres)"
    className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none"
  />
  <button
    type="submit"
    disabled={authBusy || !isOnline}
    className="w-full rounded-lg bg-white/15 py-2 text-sm font-medium text-white disabled:opacity-50"
  >
    {isRegister ? 'Crear cuenta con correo' : 'Entrar con correo'}
  </button>
  <button
    type="button"
    onClick={() => setIsRegister((prev) => !prev)}
    className="w-full text-center text-xs text-white/70 underline"
  >
    {isRegister
      ? '¿Ya tienes cuenta? Inicia sesión'
      : '¿No tienes cuenta? Regístrate con correo'}
  </button>
</form>
<form
  onSubmit={(e) => {
    e.preventDefault();
    onEmailSignIn(email.trim(), password, isRegister);
  }}
  className="mt-4 space-y-2.5 text-left"
>
  <input
    type="email"
    required
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    placeholder="Correo electrónico"
    className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none"
  />
  <input
    type="password"
    required
    minLength={6}
    value={password}
    onChange={(e) => setPassword(e.target.value)}
    placeholder="Contraseña (mín. 6 caracteres)"
    className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none"
  />
  <button
    type="submit"
    disabled={authBusy || !isOnline}
    className="w-full rounded-lg bg-white/15 py-2 text-sm font-medium text-white disabled:opacity-50"
  >
    {isRegister ? 'Crear cuenta con correo' : 'Entrar con correo'}
  </button>
  <button
    type="button"
    onClick={() => setIsRegister((prev) => !prev)}
    className="w-full text-center text-xs text-white/70 underline"
  >
    {isRegister
      ? '¿Ya tienes cuenta? Inicia sesión'
      : '¿No tienes cuenta? Regístrate con correo'}
  </button>
</form>
<form
  onSubmit={(e) => {
    e.preventDefault();
    onEmailSignIn(email.trim(), password, isRegister);
  }}
  className="mt-4 space-y-2.5 text-left"
>
  <input
    type="email"
    required
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    placeholder="Correo electrónico"
    className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none"
  />
  <input
    type="password"
    required
    minLength={6}
    value={password}
    onChange={(e) => setPassword(e.target.value)}
    placeholder="Contraseña (mín. 6 caracteres)"
    className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white outline-none"
  />
  <button
    type="submit"
    disabled={authBusy || !isOnline}
    className="w-full rounded-lg bg-white/15 py-2 text-sm font-medium text-white disabled:opacity-50"
  >
    {isRegister ? 'Crear cuenta con correo' : 'Entrar con correo'}
  </button>
  <button
    type="button"
    onClick={() => setIsRegister((prev) => !prev)}
    className="w-full text-center text-xs text-white/70 underline"
  >
    {isRegister
      ? '¿Ya tienes cuenta? Inicia sesión'
      : '¿No tienes cuenta? Regístrate con correo'}
  </button>
</form>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              {localWorksCount > 0
                ? `Conservas ${localWorksCount} ${
                    localWorksCount === 1 ? 'obra local' : 'obras locales'
                  } en este dispositivo; podrás subirlas al entrar.`
                : 'Una vez iniciada tu sesión, podrás seguir escribiendo incluso sin conexión.'}
            </p>
          </section>
        )}
      </main>
    </div>
  );
};
