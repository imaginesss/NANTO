import React from 'react';
import { FIREBASE_UPGRADE_URL } from '../lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuota: boolean;
  isPermission: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuota: false,
      isPermission: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Ocurrió un error inesperado.';
    let parsedMessage = raw;
    try {
      const json = JSON.parse(raw) as { error?: string; operationType?: string };
      if (json && typeof json.error === 'string') {
        parsedMessage = json.error;
      }
    } catch {
      // Plain error message
    }
    const lower = parsedMessage.toLowerCase();
    return {
      hasError: true,
      message: parsedMessage,
      isQuota:
        lower.includes('quota') || lower.includes('resource-exhausted'),
      isPermission:
        lower.includes('permission') ||
        lower.includes('missing or insufficient'),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('NANTO ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-light-background dark:bg-black text-light-on-surface dark:text-dark-on-surface flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/nanto-logo.webp"
              alt="Logo de NANTO"
              className="w-8 h-8 rounded object-contain"
            />
            <h1 className="font-headline text-2xl font-medium">
              Tus manuscritos locales siguen seguros
            </h1>
          </div>

          {this.state.isQuota ? (
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Se alcanzó la cuota gratuita diaria de Firestore. Tus cambios
              siguen guardados localmente en este dispositivo. Puedes revisar el
              plan en Firebase o recargar para seguir trabajando sin conexión.
            </p>
          ) : this.state.isPermission ? (
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No se pudieron validar los permisos en la nube para esta
              operación. Verifica que tu sesión de Google esté activa e intenta
              de nuevo.
            </p>
          ) : (
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ocurrió un problema inesperado al mostrar esta vista. Recarga la
              aplicación para continuar escribiendo.
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '', isQuota: false, isPermission: false })}
              className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
            >
              Recargar
            </button>
            {this.state.isQuota && (
              <a
                href={FIREBASE_UPGRADE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium underline"
              >
                Abrir consola Firebase
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
