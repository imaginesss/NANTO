import React, { useEffect, useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent;
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) &&
      !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIOS(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'ios' | 'manual'> => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      return outcome;
    }
    if (isIOS) return 'ios';
    return 'manual';
  };

  return {
    isInstalled,
    isIOS,
    canPrompt: Boolean(deferredPrompt),
    install,
  };
}

export const PWAInstallButton: React.FC<{
  compact?: boolean;
  alwaysShow?: boolean;
}> = ({ compact = false, alwaysShow = false }) => {
  const { isInstalled, isIOS, canPrompt, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (!alwaysShow) return null;
    return (
      <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
        App instalada en este dispositivo
      </span>
    );
  }

  if (!alwaysShow && !canPrompt && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    const res = await install();
    if (res === 'ios' || res === 'manual') {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Instalar NANTO para usar sin conexión"
        className={
          compact
            ? 'w-full inline-flex items-center justify-center gap-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant py-1.5 px-2.5 text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors'
            : 'inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Instalar app</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cómo instalar NANTO"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="max-w-sm w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-xl font-medium">
                Instalar NANTO
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                En Safari, pulsa el botón{' '}
                <span className="inline-flex items-center gap-1 font-medium text-light-on-surface dark:text-dark-on-surface">
                  <Share className="w-3.5 h-3.5" /> Compartir
                </span>{' '}
                y elige <strong>«Añadir a la pantalla de inicio»</strong> para
                abrir NANTO sin conexión.
              </p>
            ) : (
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Abre el menú de tu navegador y selecciona{' '}
                <strong>«Instalar aplicación»</strong> o{' '}
                <strong>«Añadir a la pantalla de inicio»</strong>. Si estás en
                vista previa integrada, ábrela en una pestaña directa.
              </p>
            )}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ isOnline: boolean }> = ({
  isOnline,
}) => {
  if (isOnline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-light-surface-container-highest dark:bg-dark-surface-container-highest border-b border-light-outline-variant dark:border-dark-outline-variant px-4 py-2 text-xs flex items-center justify-center gap-2 text-light-on-surface dark:text-dark-on-surface"
    >
      <WifiOff className="w-3.5 h-3.5 text-accent-gold shrink-0" />
      <span>
        Modo sin conexión: sigues escribiendo normalmente y tus cambios se
        guardan en este dispositivo.
      </span>
    </div>
  );
};
