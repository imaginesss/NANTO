import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AdMob, RewardAdOptions } from '@capacitor-community/admob';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Contrast,
  Download,
  Heart,
  LogIn,
  LogOut,
  Moon,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Sun,
} from 'lucide-react';
import {
  Chapter,
  GOAL_PRESETS,
  LocalProfile,
  NantoData,
  Project,
  SectionId,
} from '../../types/nanto';
import { pickAndResizeImage, projectWordCount } from '../../lib/nantoUtils';
import {
  AccountArchiveStatus,
  CloudProfileMeta,
  INACTIVITY_ARCHIVE_DAYS,
} from '../../lib/cloudSync';
import { FIREBASE_UPGRADE_URL } from '../../lib/firebase';
import { PaletteId, ThemeModePreference } from '../../App';
import { ReviewReadOnlyView } from './EditorSubViews';

const TEST_REWARDED_AD_ID = 'ca-app-pub-3940256099942544/5224354917';
const REAL_REWARDED_AD_ID = 'ca-app-pub-6684883561544643/7346660362';
const USE_TEST_SUPPORT_ADS = true; // Cámbialo a false cuando lances la versión final

export interface CloudUIProps {
  isSignedIn: boolean;
  userEmail: string | null;
  authBusy: boolean;
  authError: string | null;
  isOnline: boolean;
  syncLabel: string;
  isQuotaError: boolean;
  lastSyncedAt: Date | null;
  profileMeta: CloudProfileMeta;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onToggleArchive: (next: AccountArchiveStatus) => void;
}

function formatDateEs(date: Date | null): string {
  if (!date) return 'Sin registro aún';
  return date.toLocaleString('es', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildMarkdownArchive(data: NantoData): string {
  const lines: string[] = [
    `# Respaldo de manuscritos — NANTO`,
    `Exportado: ${new Date().toLocaleString('es')}`,
    '',
  ];
  if (data.p.length === 0) {
    lines.push('_Sin obras registradas._');
  } else {
    for (const proj of data.p) {
      lines.push(`# ${proj.t || 'Sin título'}`);
      const metaParts = [proj.k, proj.g, proj.st].filter(Boolean);
      if (metaParts.length > 0) lines.push(`_${metaParts.join(' · ')}_`);
      if (proj.s?.trim()) {
        lines.push('', `> ${proj.s.trim().replace(/\n/g, '\n> ')}`);
      }
      lines.push('');
      for (const ch of proj.c) {
        lines.push(`## ${ch.t || 'Capítulo'}`);
        if (ch.act?.trim() || ch.s?.trim()) {
          lines.push(`_${[ch.act, ch.s].filter(Boolean).join(' · ')}_`);
        }
        lines.push('', (ch.x || '').trim(), '');
      }
      lines.push('---', '');
    }
  }
  return lines.join('\n');
}

/* ---------- 4. CENTRO DE IA ---------- */
export const AISection: React.FC<{
  currentProject: Project | null;
  currentChapter: Chapter | null;
  onNavigate: (section: SectionId) => void;
}> = ({ currentProject, currentChapter, onNavigate }) => {
  const [subTab, setSubTab] = useState<'corrector' | 'catalogo' | 'consejo'>(
    'corrector'
  );

  const providers = [
    {
      name: 'Gemini',
      vendor: 'Google',
      role: 'Construcción de mundos, revisión extensa y coherencia',
      stage: 'Se conecta en Etapa 4 (activo por defecto)',
    },
    {
      name: 'Claude',
      vendor: 'Anthropic',
      role: 'Escritura creativa, ritmo literario y diálogos',
      stage: 'Proxy backend opcional (Etapa 4)',
    },
    {
      name: 'GPT',
      vendor: 'OpenAI',
      role: 'Estructura, escaletas y resúmenes de capítulos',
      stage: 'Proxy backend opcional (Etapa 4)',
    },
    {
      name: 'DeepSeek',
      vendor: 'DeepSeek',
      role: 'Continuidad, lógica de trama y cronologías',
      stage: 'Proxy backend opcional (Etapa 4)',
    },
  ];

  return (
    <div className="max-w-5xl w-full mx-auto flex flex-col gap-7 py-1">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-3xl sm:text-4xl font-medium tracking-tight">
          Centro de IA
        </h1>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          El corrector narrativo local de solo lectura ya está activo. Los
          proveedores de IA en servidor se conectan en la Etapa 4 del plan.
        </p>
      </header>

      {/* Pestañas */}
      <div
        role="tablist"
        aria-label="Herramientas de IA"
        className="inline-flex flex-wrap gap-1 p-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 self-start"
      >
        {(
          [
            ['corrector', 'Corrector inteligente'],
            ['catalogo', 'Modelos y especialidades'],
            ['consejo', 'Consejo de IAs'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            onClick={() => setSubTab(id)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              subTab === id
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'corrector' && (
        <div className="rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low p-6 sm:p-7 shadow-xs">
          {currentProject && currentChapter ? (
            <ReviewReadOnlyView
              chapterTitle={`${currentProject.t || 'Sin título'} · ${
                currentChapter.t || 'Sin título'
              }`}
              text={currentChapter.x}
            />
          ) : (
            <div className="flex flex-col items-start gap-3.5">
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Abre o crea una obra en el editor para analizar repeticiones y
                ritmo sin alterar tu texto.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('biblioteca')}
                className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Ir a Biblioteca
              </button>
            </div>
          )}
        </div>
      )}

      {subTab === 'catalogo' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {providers.map((p) => (
            <article
              key={p.name}
              className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 sm:p-6 flex flex-col gap-2 shadow-xs"
            >
              <h2 className="font-title text-base font-semibold">{p.name}</h2>
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {p.vendor}
              </span>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex-1">
                {p.role}
              </p>
              <span className="text-xs text-light-primary dark:text-dark-primary pt-1">
                {p.stage}
              </span>
            </article>
          ))}
        </div>
      )}

      {subTab === 'consejo' && (
        <div className="rounded-3xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-low/50 p-6 sm:p-7 flex flex-col gap-2">
          <h2 className="font-title text-base font-semibold">
            Consejo de IAs (pendiente de Etapa 4)
          </h2>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
            En la Etapa 4 esta vista enviará el capítulo seleccionado a
            perspectivas especializadas en paralelo (ritmo, coherencia,
            estructura y síntesis) mediante proxy backend real, sin respuestas
            simuladas.
          </p>
        </div>
      )}
    </div>
  );
};

/* ---------- 8. COMUNIDAD E ILUSTRACIÓN ---------- */
export const CommunitySection: React.FC<{
  projectCount: number;
  isSignedIn: boolean;
  onNavigate: (section: SectionId) => void;
}> = ({ projectCount, isSignedIn, onNavigate }) => (
  <div className="max-w-5xl w-full mx-auto flex flex-col gap-7 py-1">
    <header className="flex flex-col gap-1">
      <h1 className="font-headline text-3xl sm:text-4xl font-medium tracking-tight">
        Comunidad e Ilustración
      </h1>
      <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Espacio reservado para los módulos sociales y el estudio de ilustración.
      </p>
    </header>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <article className="rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low p-6 flex flex-col gap-2 shadow-xs">
        <span className="text-xs font-medium text-light-primary dark:text-dark-primary">
          Etapa 6 · Con Firebase
        </span>
        <h2 className="font-headline text-2xl font-medium">
          Feed y reto diario
        </h2>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Publicación real de obras, capítulos en modo novela o manhwa,
          cronologías y retos diarios con votación entre escritores.
        </p>
      </article>

      <article className="rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low p-6 flex flex-col gap-2 shadow-xs">
        <span className="text-xs font-medium text-light-primary dark:text-dark-primary">
          Etapa 6 · Tiempo real
        </span>
        <h2 className="font-headline text-2xl font-medium">
          Salas (hasta 100)
        </h2>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Servidores comunitarios con control real de aforo, presencia en vivo,
          chat y lectura grupal sincronizada.
        </p>
      </article>

      <article className="rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low p-6 flex flex-col gap-2 shadow-xs">
        <span className="text-xs font-medium text-light-tertiary dark:text-dark-tertiary">
          Etapa 5 · Lienzo multicapa
        </span>
        <h2 className="font-headline text-2xl font-medium">
          Estudio de ilustración
        </h2>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Lienzo estilo ibisPaint con capas, opacidad, pinceles y vinculación
          directa a capítulos, viñetas y personajes.
        </p>
      </article>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-3 p-6 rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 shadow-xs">
      <span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums">
        Tienes {projectCount} {projectCount === 1 ? 'obra' : 'obras'}{' '}
        {isSignedIn
          ? 'sincronizadas en tu cuenta en la nube.'
          : 'guardadas localmente. Conecta Google en Configuración para subirlas.'}
      </span>
      <button
        type="button"
        onClick={() => onNavigate('biblioteca')}
        className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
      >
        Ver mi biblioteca
      </button>
    </div>
  </div>
);

/* ---------- 9. PERFIL (LOCAL + NUBE) ---------- */
export const ProfileSection: React.FC<{
  data: NantoData;
  totalWords: number;
  streakDays: number;
  cloud: CloudUIProps;
  onUpdateProfile: (profile: LocalProfile) => void;
  onOpenProject: (index: number) => void;
}> = ({
  data,
  totalWords,
  streakDays,
  cloud,
  onUpdateProfile,
  onOpenProject,
}) => {
  const profile: LocalProfile = data.profile || {
    name: '',
    handle: '',
    bio: '',
  };
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<LocalProfile>(profile);

  const startEdit = () => {
    setDraft(profile);
    setEditing(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: draft.name.trim(),
      handle: draft.handle.trim().replace(/^@+/, ''),
      bio: draft.bio.trim(),
      avatar: draft.avatar,
    });
    setEditing(false);
  };

  const displayName = profile.name || 'Escritor en NANTO';
  const displayHandle = profile.handle ? `@${profile.handle}` : 'Sin @usuario';
  const isArchived =
    cloud.isSignedIn &&
    cloud.profileMeta.accountStatus === 'archived_old_book';

  return (
    <div className="max-w-3xl w-full mx-auto flex flex-col gap-7 py-1">
      {isArchived && (
        <div className="rounded-3xl border border-accent-gold/50 bg-accent-gold/10 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <BookOpen className="w-5 h-5 text-accent-gold shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h2 className="font-headline text-lg font-medium">
                Libro viejo — archivo temporal
              </h2>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tu perfil está en pausa temporal sin borrar ninguna obra ni
                capítulo. Reactívalo cuando quieras volver a estar activo.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={cloud.authBusy || !cloud.isOnline}
            onClick={() => cloud.onToggleArchive('active')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium shrink-0 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reactivar cuenta
          </button>
        </div>
      )}

      {/* Tarjeta principal de perfil limpia */}
      <section className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-6 sm:p-7 flex flex-col gap-5 shadow-xs">
        {!editing ? (
          <div className="flex flex-col items-center text-center gap-4">
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-full object-cover shrink-0 border-2 border-accent-gold/60"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-accent-gold text-light-on-primary-container text-3xl font-headline font-semibold flex items-center justify-center shrink-0">
                {displayName[0].toUpperCase()}
              </div>
            )}

            <div className="flex flex-col gap-1 max-w-md">
              <h1 className="font-headline text-3xl font-medium truncate">
                {displayName}
              </h1>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {displayHandle}
                {profile.bio
                  ? ` · ${profile.bio}`
                  : cloud.isSignedIn
                    ? ' · Sincronizado en la nube'
                    : ' · Perfil local editable'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={startEdit}
                className="px-4 py-2 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold transition-colors"
              >
                Editar perfil
              </button>
              {!cloud.isSignedIn ? (
                <button
                  type="button"
                  disabled={cloud.authBusy || !cloud.isOnline}
                  onClick={cloud.onSignIn}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-50"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Conectar Google
                </button>
              ) : (
                <button
                  type="button"
                  disabled={cloud.authBusy}
                  onClick={cloud.onSignOut}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Salir
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={save} className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              {draft.avatar ? (
                <img
                  src={draft.avatar}
                  alt="Avatar"
                  className="w-16 h-16 rounded-full object-cover border border-light-outline-variant dark:border-dark-outline-variant"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-accent-gold text-light-on-primary-container text-2xl font-headline font-semibold flex items-center justify-center">
                  {(draft.name || 'N')[0].toUpperCase()}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    pickAndResizeImage(
                      { maxSize: 240, square: true, quality: 0.8 },
                      (src) => setDraft({ ...draft, avatar: src })
                    )
                  }
                  className="px-4 py-1.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium"
                >
                  {draft.avatar ? 'Cambiar foto' : 'Subir foto'}
                </button>
                {draft.avatar && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, avatar: undefined })}
                    className="text-xs underline opacity-70"
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Nombre público
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Tu nombre o seudónimo"
                  className="rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Usuario (@)
                </span>
                <input
                  type="text"
                  maxLength={32}
                  value={draft.handle}
                  onChange={(e) =>
                    setDraft({ ...draft, handle: e.target.value })
                  }
                  placeholder="tu_usuario"
                  className="rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Biografía
              </span>
              <textarea
                rows={3}
                maxLength={220}
                value={draft.bio}
                onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                placeholder="Qué géneros escribes, qué universos estás construyendo…"
                className="rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2.5 text-sm"
              />
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Guardar perfil
              </button>
            </div>
          </form>
        )}
      </section>
      {/* Cuadrícula limpia de estadísticas (2x2 en móvil, 4 columnas en escritorio) */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Estadísticas
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 flex flex-col items-center text-center gap-1 shadow-xs">
            <span className="font-headline text-2xl font-semibold tabular-nums">
              {streakDays} {streakDays === 1 ? 'día' : 'días'}
            </span>
            <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Racha actual
            </span>
          </div>

          <div className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 flex flex-col items-center text-center gap-1 shadow-xs">
            <span className="font-headline text-2xl font-semibold tabular-nums">
              {totalWords.toLocaleString('es')}
            </span>
            <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Palabras totales
            </span>
          </div>

          <div className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 flex flex-col items-center text-center gap-1 shadow-xs">
            <span className="font-headline text-2xl font-semibold tabular-nums">
              {data.p.length}
            </span>
            <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Obras
            </span>
          </div>

          <div className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 flex flex-col items-center text-center gap-1 shadow-xs">
            <span className="font-headline text-2xl font-semibold tabular-nums">
              {data.x.personajes.length}
            </span>
            <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Personajes
            </span>
          </div>
        </div>
      </section>

      {/* Cuadrícula de obras reales */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Tus obras ({data.p.length})
        </h2>
        {data.p.length === 0 ? (
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Cuando crees obras aparecerán aquí.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {data.p.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onOpenProject(idx)}
                className="rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden text-left hover:border-accent-gold transition-colors flex flex-col shadow-xs"
              >
                {p.cover ? (
                  <img
                    src={p.cover}
                    alt={p.t || 'Portada'}
                    className="w-full aspect-[3/4] object-cover"
                  />
                ) : (
                  <div className="w-full aspect-[3/4] bg-gradient-to-br from-accent-gold to-light-primary-container p-4 flex items-center justify-center text-center font-headline text-xl font-medium text-light-on-primary-container">
                    {p.t || 'Sin título'}
                  </div>
                )}
                <div className="p-3.5">
                  <div className="font-headline text-base font-medium truncate">
                    {p.t || 'Sin título'}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {p.k || 'Novela'} · {projectWordCount(p).toLocaleString('es')} pal.
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

const PALETTES: { id: PaletteId; label: string }[] = [
  { id: 'nans', label: 'Nans' },
  { id: 'nanto', label: 'NANTO' },
];

/* ---------- 10. CONFIGURACIÓN ---------- */
export const SettingsSection: React.FC<{
  theme: 'dark' | 'light';
  themeModePref: ThemeModePreference;
  palette: PaletteId;
  goal: number;
  data: NantoData;
  cloud: CloudUIProps;
  onChangeThemeModePref: (pref: ThemeModePreference) => void;
  onChangePalette: (palette: PaletteId) => void;
  onToggleTheme: () => void;
  onSetGoal: (goal: number) => void;
  onResetAll: () => void;
}> = ({
  themeModePref,
  palette,
  goal,
  data,
  cloud,
  onChangeThemeModePref,
  onChangePalette,
  onSetGoal,
  onResetAll,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [loadingAd, setLoadingAd] = useState(false);
  const [thankedAd, setThankedAd] = useState(false);
  const [adStatusMsg, setAdStatusMsg] = useState<string | null>(null);

  const currentPaletteIdx = PALETTES.findIndex((p) => p.id === palette);
  const currentPaletteMeta = PALETTES[currentPaletteIdx] || PALETTES[0];

  const cyclePalette = (dir: -1 | 1) => {
    const nextIdx =
      (currentPaletteIdx + dir + PALETTES.length) % PALETTES.length;
    onChangePalette(PALETTES[nextIdx].id);
  };

  const handleWatchSupportAd = async () => {
    setAdStatusMsg(null);
    setThankedAd(false);

    if (!Capacitor.isNativePlatform()) {
      setAdStatusMsg('Disponible al abrir NANTO desde el APK de Android.');
      return;
    }

    setLoadingAd(true);
    try {
      await AdMob.initialize({
        initializeForTesting: USE_TEST_SUPPORT_ADS,
      });

      const options: RewardAdOptions = {
        adId: USE_TEST_SUPPORT_ADS ? TEST_REWARDED_AD_ID : REAL_REWARDED_AD_ID,
        isTesting: USE_TEST_SUPPORT_ADS,
      };

      await AdMob.prepareRewardVideoAd(options);
      const rewardItem = await AdMob.showRewardVideoAd();

      if (rewardItem) {
        setThankedAd(true);
        setAdStatusMsg('¡Gracias por apoyar a NANTO!');
      }
    } catch {
      setAdStatusMsg('No se pudo cargar el anuncio ahora. Intenta de nuevo.');
    } finally {
      setLoadingAd(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nanto-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownArchive(data);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nanto-manuscritos-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const daysRemaining = Math.max(
    0,
    INACTIVITY_ARCHIVE_DAYS - cloud.profileMeta.daysInactive
  );
  const isArchived =
    cloud.profileMeta.accountStatus === 'archived_old_book';

  return (
    <div className="max-w-3xl w-full mx-auto flex flex-col gap-6 py-1">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-3xl sm:text-4xl font-medium tracking-tight">
          Ajustes
        </h1>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Apariencia, meta diaria, respaldos y cuenta.
        </p>
      </header>

      {/* Apariencia limpia (sin vaso ni vista previa morada) */}
      <section className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 sm:p-6 flex flex-col gap-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-title text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Apariencia
          </h2>
          <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {currentPaletteMeta.label}
          </span>
        </div>

        {/* Selector segmentado de 3 modos: Sistema / Claro / Oscuro */}
        <div
          role="group"
          aria-label="Modo de brillo"
          className="grid grid-cols-3 p-1.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70"
        >
          {(
            [
              { id: 'system', label: 'Sistema', Icon: Contrast },
              { id: 'light', label: 'Claro', Icon: Sun },
              { id: 'dark', label: 'Oscuro', Icon: Moon },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = themeModePref === id;
            return (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={active}
                onClick={() => onChangeThemeModePref(id)}
                className={`h-10 rounded-full flex items-center justify-center gap-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Selector de paleta tipo píldora: < Nans / NANTO > */}
        <div className="h-12 px-3 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex items-center justify-between">
          <button
            type="button"
            aria-label="Tema anterior"
            onClick={() => cyclePalette(-1)}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <span className="font-title text-sm font-semibold">
            {currentPaletteMeta.label}
          </span>

          <button
            type="button"
            aria-label="Siguiente tema"
            onClick={() => cyclePalette(1)}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* Cuenta y sincronización en la nube (Firebase) */}
      <section className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 sm:p-6 flex flex-col gap-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-title text-base font-semibold flex items-center gap-2">
              <Cloud className="w-4 h-4 text-accent-gold shrink-0" />
              Cuenta y almacenamiento en la nube
            </h2>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {cloud.isSignedIn
                ? `Conectado como ${cloud.userEmail || 'tu cuenta de Google'}. Estado: ${cloud.syncLabel}.`
                : 'Inicia sesión con Google para respaldar tus obras, personajes, universos y cronologías en Firestore con caché sin conexión.'}
            </p>
            {cloud.isSignedIn && (
              <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                Última sincronización: {formatDateEs(cloud.lastSyncedAt)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {cloud.isSignedIn ? (
              <>
                <button
                  type="button"
                  disabled={cloud.authBusy || !cloud.isOnline}
                  onClick={cloud.onSyncNow}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sincronizar ahora
                </button>
                <button
                  type="button"
                  disabled={cloud.authBusy}
                  onClick={cloud.onSignOut}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cerrar sesión
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={cloud.authBusy || !cloud.isOnline}
                onClick={cloud.onSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />
                Iniciar sesión con Google
              </button>
            )}
          </div>
        </div>

        {cloud.authError && (
          <div className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-light-on-surface dark:text-dark-on-surface flex flex-wrap items-center justify-between gap-2">
            <span>{cloud.authError}</span>
            {cloud.isQuotaError && (
              <a
                href={FIREBASE_UPGRADE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-medium"
              >
                Ver cuota en Firebase
              </a>
            )}
          </div>
        )}
      </section>

      {/* Meta diaria */}
      <section className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 sm:p-6 flex flex-col gap-3.5 shadow-xs">
        <div>
          <h2 className="font-title text-base font-semibold">
            Meta diaria de palabras
          </h2>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            Define cuántas palabras quieres escribir cada día.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {GOAL_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onSetGoal(preset)}
              className={`px-4 py-1.5 rounded-full text-xs font-mono tabular-nums font-medium transition-colors ${
                goal === preset
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold'
              }`}
            >
              {preset.toLocaleString('es')} pal.
            </button>
          ))}
        </div>
      </section>

      {/* Copias de seguridad (JSON y Markdown) */}
      <section className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="min-w-0 flex-1">
          <h2 className="font-title text-base font-semibold">
            Copias de seguridad
          </h2>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            Descarga tu respaldo completo en JSON (compatible con NANTO) o todos
            tus manuscritos en un solo archivo Markdown.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar .json
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar .md
          </button>
        </div>
      </section>

      {/* Archivo temporal por inactividad («libro viejo») */}
      <section className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 sm:p-6 flex flex-col gap-3 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-title text-base font-semibold flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-accent-gold shrink-0" />
              Archivo temporal de cuenta («libro viejo»)
            </h2>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Si permaneces más de {INACTIVITY_ARCHIVE_DAYS} días sin actividad,
              tu perfil pasa automáticamente a estado «libro viejo» sin eliminar
              jamás tus obras ni capítulos. Puedes reactivarlo en un clic.
            </p>
            {cloud.isSignedIn && (
              <div className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Estado: {isArchived ? 'Libro viejo (archivado)' : 'Activa'}
                </span>
                <span>
                  Última actividad: {formatDateEs(cloud.profileMeta.lastActiveAt)}
                </span>
                {!isArchived && (
                  <span>
                    Margen antes de archivo: {daysRemaining}{' '}
                    {daysRemaining === 1 ? 'día' : 'días'}
                  </span>
                )}
              </div>
            )}
          </div>

          {cloud.isSignedIn && (
            <button
              type="button"
              disabled={cloud.authBusy || !cloud.isOnline}
              onClick={() =>
                cloud.onToggleArchive(
                  isArchived ? 'active' : 'archived_old_book'
                )
              }
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium shrink-0 disabled:opacity-50 transition-colors ${
                isArchived
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold'
              }`}
            >
              {isArchived ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reactivar cuenta
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5" />
                  Pausar como libro viejo
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* Apoyo opcional mediante anuncio recompensado (AdMob) */}
      <section className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 sm:p-6 flex flex-col gap-2.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-title text-base font-semibold flex items-center gap-2">
              <Heart className="w-4 h-4 text-accent-gold shrink-0" />
              Apoyar a NANTO
            </h2>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Si quieres colaborar con el proyecto de forma voluntaria, mira un
              anuncio corto.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingAd}
            onClick={handleWatchSupportAd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium shrink-0 disabled:opacity-50 transition-opacity"
          >
            <PlayCircle className="w-3.5 h-3.5" />
            {loadingAd ? 'Cargando...' : 'Ver anuncio'}
          </button>
        </div>

        {adStatusMsg && (
          <p className="flex items-center gap-1.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant pt-0.5">
            {thankedAd && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            )}
            <span>{adStatusMsg}</span>
          </p>
        )}
      </section>

      {/* Zona de reinicio local */}
      <section className="rounded-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="font-title text-base font-semibold">
            Reiniciar datos locales
          </h2>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            Descarga un respaldo antes si deseas conservar tus manuscritos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!confirmReset) {
              setConfirmReset(true);
              return;
            }
            setConfirmReset(false);
            onResetAll();
          }}
          onBlur={() => setConfirmReset(false)}
          className={`px-4 py-2 rounded-full text-xs font-medium transition-colors ${
            confirmReset
              ? 'bg-red-600 text-white'
              : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
          }`}
        >
          {confirmReset
            ? 'Pulsa otra vez para borrar todo'
            : 'Borrar datos locales'}
        </button>
      </section>
    </div>
  );
};
