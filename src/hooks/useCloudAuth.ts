import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  User,
} from 'firebase/auth';
import { NantoData } from '../types/nanto';
import {
  auth,
  googleProvider,
  isQuotaExceededError,
} from '../lib/firebase';
import {
  AccountArchiveStatus,
  CloudDocInventory,
  CloudProfileMeta,
  createEmptyInventory,
  loadCloudData,
  setAccountArchiveStatus,
  syncDataToCloud,
} from '../lib/cloudSync';

export type SyncState =
  | 'local'
  | 'loading'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error'
  | 'quota';

function hasMeaningfulContent(data: NantoData): boolean {
  return (
    data.p.length > 0 ||
    data.x.personajes.length > 0 ||
    data.x.universos.length > 0 ||
    data.x.planificacion.length > 0
  );
}
function formatFirebaseError(err: unknown, fallback: string): string {
  console.error('[NANTO Cloud Error]', err);
  if (typeof err === 'object' && err !== null) {
    const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
    const message =
      'message' in err ? String((err as { message?: unknown }).message ?? '') : '';
    if (code || message) {
      return `${fallback} [${code || 'error'}: ${message}]`;
    }
  }
  return fallback;
}
export interface PendingMigration {
  localWorks: number;
  cloudWorks: number;
  cloudData: NantoData;
}

export function useCloudAuth(params: {
  data: NantoData;
  isOnline: boolean;
  onReplaceLocalData: (next: NantoData) => void;
}) {
  const { data, isOnline, onReplaceLocalData } = params;

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [profileMeta, setProfileMeta] = useState<CloudProfileMeta>({
    accountStatus: 'active',
    lastActiveAt: null,
    daysInactive: 0,
    autoArchivedNow: false,
  });
  const [pendingMigration, setPendingMigration] =
    useState<PendingMigration | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(false);

  const inventoryRef = useRef<CloudDocInventory>(createEmptyInventory());
  const dataRef = useRef<NantoData>(data);
  const replaceRef = useRef(onReplaceLocalData);
  const syncingRef = useRef(false);
  const skipNextAutoSyncRef = useRef(false);

  dataRef.current = data;
  replaceRef.current = onReplaceLocalData;

  const formatSyncLabel = (localFallback: string): string => {
    if (!user) return isOnline ? localFallback : 'Sin conexión (local)';
    if (!isOnline) return 'Sin conexión (caché local)';
    switch (syncState) {
      case 'loading':
        return 'Cargando nube…';
      case 'syncing':
        return 'Sincronizando…';
      case 'synced':
        return 'Sincronizado en la nube';
      case 'quota':
        return 'Cuota nube alcanzada (local)';
      case 'error':
        return 'Error nube (guardado local)';
      default:
        return localFallback;
    }
  };

  const runSyncNow = useCallback(
    async (overrideUser?: User | null, forceAll = false) => {
      const targetUser = overrideUser ?? user;
      if (!targetUser) return;
      if (!navigator.onLine) {
        setSyncState('offline');
        return;
      }
      if (syncingRef.current) return;

      syncingRef.current = true;
      setSyncState('syncing');
      setAuthError(null);
      try {
        await syncDataToCloud({
          uid: targetUser.uid,
          email: targetUser.email,
          displayName: targetUser.displayName,
          photoURL: targetUser.photoURL,
          data: dataRef.current,
          inventory: inventoryRef.current,
          forceAll,
        });
        const now = new Date();
        setLastSyncedAt(now);
            } catch (err) {
        if (isQuotaExceededError(err)) {
          setSyncState('quota');
          setAuthError(
            'Se alcanzó la cuota gratuita diaria de Firestore. Tus obras siguen guardadas en este dispositivo.'
          );
        } else {
          setSyncState('error');
          setAuthError(
            formatFirebaseError(
              err,
              'No se pudo sincronizar con la nube. Tus cambios locales siguen intactos.'
            )
          );
        } 
      } finally {
        syncingRef.current = false;
      }
    },
    [user]
  );
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);
      setPendingMigration(null);

      if (!nextUser) {
        inventoryRef.current = createEmptyInventory();
        setAutoSyncEnabled(false);
        setSyncState('local');
        setLastSyncedAt(null);
        setProfileMeta({
          accountStatus: 'active',
          lastActiveAt: null,
          daysInactive: 0,
          autoArchivedNow: false,
        });
        return;
      }

      setSyncState('loading');
      try {
        const loaded = await loadCloudData(nextUser.uid);
        inventoryRef.current = loaded.inventory;
        setProfileMeta(loaded.profileMeta);

        const localHasData = hasMeaningfulContent(dataRef.current);
        const cloudHasData =
          loaded.hasCloudData && hasMeaningfulContent(loaded.data);

        if (!loaded.hasCloudData) {
          // Cuenta nueva en Firestore: ofrecer subir datos locales o inicializar perfil
          if (localHasData) {
            setPendingMigration({
              localWorks: dataRef.current.p.length,
              cloudWorks: 0,
              cloudData: loaded.data,
            });
            setAutoSyncEnabled(false);
            setSyncState('local');
          } else {
            // Prefill perfil con nombre/foto de Google si está vacío
            const current = dataRef.current;
            if (!current.profile?.name && nextUser.displayName) {
              skipNextAutoSyncRef.current = true;
              replaceRef.current({
                ...current,
                profile: {
                  name: nextUser.displayName.slice(0, 60),
                  handle: current.profile?.handle || '',
                  bio: current.profile?.bio || '',
                  avatar: current.profile?.avatar || nextUser.photoURL || undefined,
                },
              });
            }
            setAutoSyncEnabled(true);
            await runSyncNow(nextUser, true);
          }
        } else if (cloudHasData && !localHasData) {
          // Cargar directamente desde la nube
          skipNextAutoSyncRef.current = true;
          replaceRef.current(loaded.data);
          setAutoSyncEnabled(true);
          setSyncState('synced');
          setLastSyncedAt(new Date());
        } else if (cloudHasData && localHasData) {
          // Ambos tienen contenido: pedir decisión al escritor sin sobreescribir
          setPendingMigration({
            localWorks: dataRef.current.p.length,
            cloudWorks: loaded.data.p.length,
            cloudData: loaded.data,
          });
          setAutoSyncEnabled(false);
          setSyncState('synced');
        } else {
          // Hay doc de cuenta en la nube pero sin obras; si hay locales, ofrecer subir
          if (localHasData) {
            setPendingMigration({
              localWorks: dataRef.current.p.length,
              cloudWorks: 0,
              cloudData: loaded.data,
            });
            setAutoSyncEnabled(false);
            setSyncState('local');
          } else {
            setAutoSyncEnabled(true);
            setSyncState('synced');
          }
        }
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setSyncState('quota');
          setAuthError(
            'Se alcanzó la cuota gratuita diaria de Firestore. Puedes seguir trabajando en modo local.'
          );
        } else if (!navigator.onLine) {
          setSyncState('offline');
        } else {
          setSyncState('error');
          setAuthError(
            'No se pudo cargar tu cuenta en la nube. Tus datos locales siguen disponibles.'
          );
        }
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronización automática con debounce (2.5s) y omitiendo cambios sin efecto
  useEffect(() => {
    if (!user || !autoSyncEnabled || pendingMigration) return;
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }
    if (!isOnline) {
      setSyncState('offline');
      return;
    }

    const timer = window.setTimeout(() => {
      void runSyncNow(user, false);
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [data, user, autoSyncEnabled, pendingMigration, isOnline, runSyncNow]);

  // Re-sincronizar suavemente al recuperar conexión
  useEffect(() => {
    if (isOnline && user && autoSyncEnabled && syncState === 'offline') {
      void runSyncNow(user, false);
    }
  }, [isOnline, user, autoSyncEnabled, syncState, runSyncNow]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'El navegador bloqueó la ventana de Google. Permite ventanas emergentes e intenta de nuevo.'
        );
      } else {
        setAuthError('No se pudo iniciar sesión con Google. Intenta de nuevo.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);
  const signInWithEmail = useCallback(
    async (email: string, password: string, isRegister: boolean) => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        if (isRegister) {
          await createUserWithEmailAndPassword(auth, email, password);
        } else {
          await signInWithEmailAndPassword(auth, email, password);
        }
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/email-already-in-use') {
          setAuthError('Ese correo ya está registrado.');
        } else if (code === 'auth/weak-password') {
          setAuthError('La contraseña debe tener al menos 6 caracteres.');
        } else if (
          code === 'auth/invalid-credential' ||
          code === 'auth/wrong-password' ||
          code === 'auth/user-not-found'
        ) {
          setAuthError('Correo o contraseña incorrectos.');
        } else if (code === 'auth/invalid-email') {
          setAuthError('El formato del correo no es válido.');
        } else {
          setAuthError('No se pudo autenticar con correo y contraseña.');
        }
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );
  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      setAuthError('No se pudo cerrar la sesión.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const uploadLocalToCloud = useCallback(async () => {
    if (!user) return;
    setPendingMigration(null);
    setAutoSyncEnabled(true);
    await runSyncNow(user, true);
  }, [user, runSyncNow]);

  const useCloudSnapshot = useCallback(() => {
    if (!pendingMigration) return;
    skipNextAutoSyncRef.current = true;
    replaceRef.current(pendingMigration.cloudData);
    setPendingMigration(null);
    setAutoSyncEnabled(true);
    setSyncState('synced');
    setLastSyncedAt(new Date());
  }, [pendingMigration]);

  const toggleArchiveStatus = useCallback(
    async (nextStatus: AccountArchiveStatus) => {
      if (!user) return;
      setAuthBusy(true);
      setAuthError(null);
      try {
        if (!inventoryRef.current.hasProfileDoc) {
          await runSyncNow(user, true);
        }
        await setAccountArchiveStatus(user.uid, nextStatus);
        const now = new Date();
        setProfileMeta({
          accountStatus: nextStatus,
          lastActiveAt: now,
          daysInactive: 0,
          autoArchivedNow: false,
        });
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setAuthError('Cuota diaria de Firestore alcanzada.');
        } else {
          setAuthError('No se pudo actualizar el estado de la cuenta.');
        }
      } finally {
        setAuthBusy(false);
      }
    },
    [user, runSyncNow]
  );
const resetPassword = useCallback(async (email: string) => {
  if (!email.trim()) {
    setAuthError('Escribe tu correo arriba primero.');
    return;
  }
  setAuthBusy(true);
  setAuthError(null);
  try {
    await sendPasswordResetEmail(auth, email.trim());
    setAuthError('Te enviamos un enlace a tu correo para crear o cambiar tu contraseña.');
  } catch {
    setAuthError('No se pudo enviar el correo de recuperación.');
  } finally {
    setAuthBusy(false);
  }
}, []);
  return {
    user,
    authReady,
    authBusy,
    authError,
    syncState,
    lastSyncedAt,
    profileMeta,
    pendingMigration,
    formatSyncLabel,
    signInWithGoogle,
    signInWithEmail,
    resetPassword,
    signOutUser,
    syncNow: () => runSyncNow(user, false),
    uploadLocalToCloud,
    useCloudSnapshot,
    toggleArchiveStatus,
  };
  

}
