import React, { useState } from 'react';
import {
  Archive,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Contrast,
  Download,
  LogIn,
  LogOut,
  Moon,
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
import { PWAInstallButton } from '../PWAControls';
import { ReviewReadOnlyView } from './EditorSubViews';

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
    <div className="max-w-5xl w-full mx-auto flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-3xl sm:text-4xl font-medium">
          Centro de IA
        </h1>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
          El corrector narrativo local de solo lectura ya está activo. Los
          proveedores de IA en servidor se conectan en la Etapa 4 del plan.
        </p>
      </div>

      {/* Pestañas */}
      <div
        role="tablist"
        aria-label="Herramientas de IA"
        className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant self-start"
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
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              subTab === id
                ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'corrector' && (
        <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-6">
          {currentProject && currentChapter ? (
            <ReviewReadOnlyView
              chapterTitle={`${currentProject.t || 'Sin título'} · ${
                currentChapter.t || 'Sin título'
              }`}
              text={currentChapter.x}
            />
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Abre o crea una obra en el editor para analizar repeticiones y
                ritmo sin alterar tu texto.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('biblioteca')}
                className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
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
              className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-2"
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
        <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-2">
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
  <div className="max-w-5xl w-full mx-auto flex flex-col gap-6">
    <div>
      <h1 className="font-headline text-3xl sm:text-4xl font-medium">
        Comunidad e Ilustración
      </h1>
      <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
        Se eliminaron las publicaciones de ejemplo para evitar contenido
        simulado. Aquí vivirán los módulos sociales y el lienzo real.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <article className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-2">
        <span className="text-xs text-light-primary dark:text-dark-primary">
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

      <article className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-2">
        <span className="text-xs text-light-primary dark:text-dark-primary">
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

      <article className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-2">
        <span className="text-xs text-light-tertiary dark:text-dark-tertiary">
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

    <div className="flex flex-wrap items-center justify-between gap-3 p-5 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant">
      <span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums">
        Tienes {projectCount} {projectCount === 1 ? 'obra' : 'obras'}{' '}
        {isSignedIn
          ? 'sincronizadas en tu cuenta en la nube.'
          : 'guardadas localmente. Conecta Google en Configuración para subirlas.'}
      </span>
      <button
        type="button"
        onClick={() => onNavigate('biblioteca')}
        className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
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
    <div className="max-w-3xl w-full mx-auto flex flex-col gap-6">
      {isArchived && (
        <div className="rounded-xl border border-accent-gold/50 bg-accent-gold/10 p-4 flex flex-wrap items-center justify-between gap-3">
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium shrink-0 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reactivar cuenta
          </button>
        </div>
      )}

      <section className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-5">
        {!editing ? (
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-full object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-accent-gold text-light-on-primary-container text-3xl font-headline font-semibold flex items-center justify-center shrink-0">
                {displayName[0].toUpperCase()}
              </div>
            )}
            <div className="flex flex-col gap-1.5 flex-1 text-center sm:text-left min-w-0">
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
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1 text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>{data.p.length} obras</span>
                <span>·</span>
                <span>{totalWords.toLocaleString('es')} palabras</span>
                <span>·</span>
                <span>{data.x.personajes.length} personajes</span>
                <span>·</span>
                <span>
                  Racha: {streakDays} {streakDays === 1 ? 'día' : 'días'}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={startEdit}
                className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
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
                  Google
                </button>
              ) : (
                <button
                  type="button"
                  disabled={cloud.authBusy}
                  onClick={cloud.onSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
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
                  className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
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
                  className="rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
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
                  className="rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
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
                className="rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
              />
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Guardar perfil
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Cuadrícula de obras reales */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Tus obras ({data.p.length})
        </h2>
        {data.p.length === 0 ? (
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Cuando crees obras aparecerán aquí.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {data.p.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onOpenProject(idx)}
                className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden text-left hover:border-accent-gold transition-colors flex flex-col"
              >
                {p.cover ? (
                  <img
                    src={p.cover}
                    alt={p.t || 'Portada'}
                    className="w-full aspect-[3/4] object-cover"
                  />
                ) : (
                  <div className="w-full aspect-[3/4] bg-gradient-to-br from-accent-gold to-[#9C8FD6] p-4 flex items-center justify-center text-center font-headline text-xl font-medium text-black">
                    {p.t || 'Sin título'}
                  </div>
                )}
                <div className="p-3">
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

const PALETTES: { id: PaletteId; label: string; tagline: string }[] = [
  { id: 'nans', label: 'Nans', tagline: 'Lavanda suave y tinta violeta' },
  { id: 'nanto', label: 'NANTO', tagline: 'Papel clásico y dorado editorial' },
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

  const currentPaletteIdx = PALETTES.findIndex((p) => p.id === palette);
  const currentPaletteMeta = PALETTES[currentPaletteIdx] || PALETTES[0];

  const cyclePalette = (dir: -1 | 1) => {
    const nextIdx =
      (currentPaletteIdx + dir + PALETTES.length) % PALETTES.length;
    onChangePalette(PALETTES[nextIdx].id);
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
    <div className="max-w-3xl w-full mx-auto flex flex-col gap-5">
      <h1 className="font-headline text-3xl sm:text-4xl font-medium">
        Ajustes
      </h1>

      {/* Apariencia estilo Minou */}
      <section className="flex flex-col gap-3.5">
        <h2 className="font-title text-base font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Apariencia
        </h2>

        {/* Selector segmentado de 3 modos: Sistema / Claro / Oscuro */}
        <div
          role="group"
          aria-label="Modo de brillo"
          className="grid grid-cols-3 p-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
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
                className={`h-11 rounded-full flex items-center justify-center transition-all ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high/60 dark:hover:bg-dark-surface-container-high/60'
                }`}
              >
                <Icon className="w-5 h-5" />
              </button>
            );
          })}
        </div>

        {/* Selector de paleta tipo píldora: < Nans > */}
        <div className="h-12 px-3 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-between shadow-sm">
          <button
            type="button"
            aria-label="Tema anterior"
            onClick={() => cyclePalette(-1)}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <span className="font-title text-sm sm:text-base font-medium tracking-wide">
            {currentPaletteMeta.label}
          </span>

          <button
            type="button"
            aria-label="Siguiente tema"
            onClick={() => cyclePalette(1)}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Tarjeta central de vista previa del tema */}
        <div className="flex flex-col items-center justify-center py-2">
          <div className="w-40 h-44 rounded-3xl bg-light-primary-container/65 dark:bg-dark-primary-container/35 border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center justify-center gap-2 p-4 shadow-sm transition-colors">
            {palette === 'nans' ? (
              <svg
                viewBox="0 0 120 130"
                className="w-24 h-24"
                aria-hidden="true"
              >
                {/* Orejas */}
                <path
                  d="M34 42 C24 20, 44 16, 48 34 Z"
                  fill="#4A2E70"
                  stroke="#3A215A"
                  strokeWidth="3"
                />
                <path
                  d="M86 42 C96 20, 76 16, 72 34 Z"
                  fill="#4A2E70"
                  stroke="#3A215A"
                  strokeWidth="3"
                />
                {/* Cabeza / crema */}
                <path
                  d="M30 50 Q30 28 60 28 Q90 28 90 50 L86 58 L34 58 Z"
                  fill="#FBF7FF"
                  stroke="#5B3B85"
                  strokeWidth="3.5"
                />
                {/* Ojos */}
                <circle cx="47" cy="45" r="7" fill="#CDB4F3" stroke="#5B3B85" strokeWidth="2.5" />
                <circle cx="73" cy="45" r="7" fill="#CDB4F3" stroke="#5B3B85" strokeWidth="2.5" />
                <circle cx="45" cy="43" r="2" fill="#FFFFFF" />
                <circle cx="71" cy="43" r="2" fill="#FFFFFF" />
                {/* Vaso */}
                <path
                  d="M35 58 L85 58 L80 112 Q79 118 72 118 L48 118 Q41 118 40 112 Z"
                  fill="#E8D8FC"
                  stroke="#5B3B85"
                  strokeWidth="3.5"
                />
                <path
                  d="M41 72 L79 72 L76 108 Q75 112 70 112 L50 112 Q45 112 44 108 Z"
                  fill="#C49FF2"
                />
              </svg>
            ) : (
              <svg
                viewBox="0 0 120 130"
                className="w-24 h-24"
                aria-hidden="true"
              >
                <rect
                  x="28"
                  y="24"
                  width="64"
                  height="82"
                  rx="10"
                  fill="#F5E183"
                  stroke="#6C5E0A"
                  strokeWidth="3.5"
                />
                <line x1="42" y1="46" x2="78" y2="46" stroke="#6C5E0A" strokeWidth="3" strokeLinecap="round" />
                <line x1="42" y1="60" x2="74" y2="60" stroke="#6C5E0A" strokeWidth="3" strokeLinecap="round" />
                <line x1="42" y1="74" x2="66" y2="74" stroke="#6C5E0A" strokeWidth="3" strokeLinecap="round" />
              </svg>
            )}
            <span className="text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant text-center leading-tight">
              {currentPaletteMeta.tagline}
            </span>
          </div>
        </div>
      </section>

      {/* Cuenta y sincronización en la nube (Firebase) */}
      <section className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4">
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sincronizar ahora
                </button>
                <button
                  type="button"
                  disabled={cloud.authBusy}
                  onClick={cloud.onSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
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
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />
                Iniciar sesión con Google
              </button>
            )}
          </div>
        </div>

        {cloud.authError && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-light-on-surface dark:text-dark-on-surface flex flex-wrap items-center justify-between gap-2">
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

      {/* Modo sin conexión e instalación PWA */}
      <section className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-title text-base font-semibold">
            Aplicación instalable y modo sin conexión (PWA)
          </h2>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Instala NANTO en tu escritorio o móvil para escribir sin internet.
            Los cambios se sincronizan al recuperar la conexión.
          </p>
        </div>
        <PWAInstallButton alwaysShow />
      </section>

      {/* Meta diaria */}
      <section className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-3">
        <div>
          <h2 className="font-title text-base font-semibold">
            Meta diaria de palabras
          </h2>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Define cuántas palabras quieres escribir cada día.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {GOAL_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onSetGoal(preset)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-mono tabular-nums font-medium transition-colors ${
                goal === preset
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              {preset.toLocaleString('es')} pal.
            </button>
          ))}
        </div>
      </section>

      {/* Copias de seguridad (JSON y Markdown) */}
      <section className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-title text-base font-semibold">
            Copias de seguridad
          </h2>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Descarga tu respaldo completo en JSON (compatible con NANTO) o todos
            tus manuscritos en un solo archivo Markdown.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar .json
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar .md
          </button>
        </div>
      </section>

      {/* Archivo temporal por inactividad («libro viejo») */}
      <section className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-3">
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
              <div className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2 flex flex-wrap gap-x-4 gap-y-1">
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium shrink-0 disabled:opacity-50 ${
                isArchived
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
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

      {/* Zona de reinicio local */}
      <section className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-title text-base font-semibold">
            Reiniciar datos locales
          </h2>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
            confirmReset
              ? 'bg-red-600 text-white'
              : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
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
