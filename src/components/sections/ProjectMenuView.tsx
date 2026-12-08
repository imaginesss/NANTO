import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookMarked,
  BookOpen,
  BookText,
  Brush,
  CalendarRange,
  FilePenLine,
  FlaskConical,
  FolderOpen,
  Map,
  Network,
  PenLine,
  ScrollText,
  Search,
  SearchCheck,
  ShieldCheck,
  StickyNote,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { EditorTab, NantoData, Project, SectionId } from '../../types/nanto';
import { blocksToPlainText, countWords } from '../../lib/nantoUtils';

interface ProjectMenuViewProps {
  data: NantoData;
  project: Project;
  activeChapterIdx: number;
  onChangeTab: (tab: EditorTab) => void;
  onSelectChapter: (chapterIdx: number) => void;
  onSelectProject: (projectIdx: number) => void;
  onNavigate: (section: SectionId) => void;
  onOpenStudio?: (openArtId?: string) => void;
}

interface MenuCardItem {
  id: EditorTab;
  title: string;
  description: string;
  metric: string;
  metricAccent?: boolean;
  icon: LucideIcon;
}

interface GlobalLinkItem {
  id: string;
  section: SectionId;
  title: string;
  metric: string;
  icon: LucideIcon;
  openStudio?: boolean;
}

const WORDS_PER_MINUTE = 210;

interface ChapterMetric {
  idx: number;
  title: string;
  status: string;
  words: number;
  minutesExact: number;
  minutesRounded: number;
}

function getChapterWordCount(chapter: Project['c'][number]): number {
  const plain =
    chapter.b && chapter.b.length > 0
      ? blocksToPlainText(chapter.b)
      : chapter.x || '';
  return countWords(plain);
}

function formatReadTime(words: number): string {
  if (words <= 0) return '0 min';
  const mins = words / WORDS_PER_MINUTE;
  if (mins < 1) return '< 1 min';
  const rounded = Math.round(mins);
  if (rounded < 60) return `${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

function formatAxisValue(value: number, mode: 'words' | 'minutes'): string {
  if (mode === 'minutes') {
    if (value === 0) return '0';
    return value >= 10 ? `${Math.round(value)}m` : `${value.toFixed(1)}m`;
  }
  if (value >= 1000) {
    const k = value / 1000;
    return `${k >= 10 ? Math.round(k) : k.toFixed(1)}k`;
  }
  return `${Math.round(value)}`;
}

export const ProjectMenuView: React.FC<ProjectMenuViewProps> = ({
  data,
  project,
  activeChapterIdx,
  onChangeTab,
  onSelectChapter,
  onSelectProject,
  onNavigate,
  onOpenStudio,
}) => {
  const [chartMetric, setChartMetric] = useState<'words' | 'minutes'>('words');
  const [hoveredChIdx, setHoveredChIdx] = useState<number | null>(null);

  const stats = useMemo(() => {
    const chapters = project.c || [];
    let totalWords = 0;
    let finishedChapters = 0;
    let chaptersWithNotes = 0;
    let totalPins = 0;
    const chapterMetrics: ChapterMetric[] = [];

    chapters.forEach((ch, idx) => {
      const words = getChapterWordCount(ch);
      totalWords += words;
      if (ch.s === 'Terminado') finishedChapters += 1;
      if ((ch.n && ch.n.trim()) || (ch.e && ch.e.trim())) {
        chaptersWithNotes += 1;
      }
      totalPins += ch.pins?.length || 0;
      const minutesExact = words / WORDS_PER_MINUTE;
      chapterMetrics.push({
        idx,
        title: ch.t?.trim() || `Capítulo ${idx + 1}`,
        status: ch.s || 'Borrador',
        words,
        minutesExact,
        minutesRounded: words === 0 ? 0 : Math.max(1, Math.round(minutesExact)),
      });
    });

    const activeCh = chapters[activeChapterIdx] || chapters[0];
    const activeChWords = activeCh ? getChapterWordCount(activeCh) : 0;
    const readMinutes = Math.max(1, Math.round(totalWords / WORDS_PER_MINUTE));
    const avgWords =
      chapters.length > 0 ? Math.round(totalWords / chapters.length) : 0;
    const avgMinutesExact =
      chapters.length > 0 ? totalWords / WORDS_PER_MINUTE / chapters.length : 0;
    const maxWords = chapterMetrics.reduce(
      (max, c) => (c.words > max ? c.words : max),
      0
    );
    const maxMinutesExact = chapterMetrics.reduce(
      (max, c) => (c.minutesExact > max ? c.minutesExact : max),
      0
    );
    const worldItemsCount = Object.values(project.w || {}).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );
    const linksCount = project.links?.length || 0;
    const glossaryCount = project.gl?.length || 0;
    const projectHasNotes = Boolean(project.n && project.n.trim());
    const notesTotal =
      chaptersWithNotes + totalPins + (projectHasNotes ? 1 : 0);

    const canonEntriesCount = project.adv?.canonEntries?.length || 0;
    const chapterCanonCount = Object.keys(
      project.adv?.chapterCanon || {}
    ).length;
    const snapshotsCount = project.adv?.snapshots?.length || 0;
    const tensionCount = Object.keys(
      project.adv?.chapterTension || {}
    ).length;
    const clues = project.adv?.clues || [];
    const looseEndsCount = clues.filter(
      (c) =>
        c.status !== 'Revelada' &&
        (!c.revealChapter || !c.revealChapter.trim())
    ).length;

    const completionPct =
      chapters.length > 0
        ? Math.round((finishedChapters / chapters.length) * 100)
        : 0;

    return {
      chaptersCount: chapters.length,
      chapterMetrics,
      totalWords,
      avgWords,
      avgMinutesExact,
      maxWords,
      maxMinutesExact,
      finishedChapters,
      completionPct,
      activeChTitle: activeCh?.t?.trim() || `Capítulo ${activeChapterIdx + 1}`,
      activeChStatus: activeCh?.s || 'Borrador',
      activeChWords,
      readMinutes,
      worldItemsCount,
      linksCount,
      glossaryCount,
      notesTotal,
      canonTotal: canonEntriesCount + chapterCanonCount,
      canonEntriesCount,
      snapshotsCount,
      tensionCount,
      cluesCount: clues.length,
      looseEndsCount,
    };
  }, [project, activeChapterIdx]);

  const manuscriptCards: MenuCardItem[] = [
    {
      id: 'Capítulos',
      title: 'Capítulos',
      description: 'Ordenar escenas, actos y estados de avance.',
      metric:
        stats.finishedChapters > 0
          ? `${stats.finishedChapters}/${stats.chaptersCount} terminados`
          : `${stats.chaptersCount} ${stats.chaptersCount === 1 ? 'capítulo' : 'capítulos'}`,
      icon: BookText,
    },
    {
      id: 'Historia',
      title: 'Historia completa',
      description: 'Ver el manuscrito corrido, exportar o importar con #.',
      metric: `${stats.totalWords.toLocaleString('es')} pal.`,
      icon: ScrollText,
    },
    {
      id: 'Notas',
      title: 'Notas e ideas',
      description: 'Apuntes del capítulo activo, escenas pendientes y obra.',
      metric:
        stats.notesTotal === 0
          ? 'Vacío'
          : `${stats.notesTotal} ${stats.notesTotal === 1 ? 'apunte' : 'apuntes'}`,
      icon: StickyNote,
    },
    {
      id: 'Obra',
      title: 'Ficha de la obra',
      description: 'Portada, sinopsis, género, canciones y visibilidad.',
      metric: project.g?.trim() || 'Editar ficha',
      icon: FilePenLine,
    },
  ];

  const universeCards: MenuCardItem[] = [
    {
      id: 'Mundo',
      title: 'El mundo',
      description: 'Diez carpetas de lore, facciones, magia y cultura.',
      metric: `${stats.worldItemsCount} ${stats.worldItemsCount === 1 ? 'ficha' : 'fichas'}`,
      icon: FolderOpen,
    },
    {
      id: 'Conexiones',
      title: 'Conexiones',
      description: 'Grafo interactivo de mapa, árbol y relaciones.',
      metric: `${stats.linksCount} ${stats.linksCount === 1 ? 'vínculo' : 'vínculos'}`,
      icon: Network,
    },
    {
      id: 'Glosario',
      title: 'Glosario',
      description: 'Estante visual de términos propios con lomos.',
      metric: `${stats.glossaryCount} ${stats.glossaryCount === 1 ? 'término' : 'términos'}`,
      icon: BookMarked,
    },
    {
      id: 'Revisar',
      title: 'Revisar estilo',
      description: 'Corrector de solo lectura: repeticiones y ritmo.',
      metric: `Cap. ${activeChapterIdx + 1} · ${stats.activeChWords.toLocaleString('es')} pal.`,
      icon: SearchCheck,
    },
  ];

  const advancedCards: MenuCardItem[] = [
    {
      id: 'Canon',
      title: 'Sistema de Canon',
      description: 'Hechos, reglas oficiales y filtro sin spoilers.',
      metric:
        stats.canonEntriesCount > 0
          ? `${stats.canonEntriesCount} ${stats.canonEntriesCount === 1 ? 'entrada' : 'entradas'}`
          : stats.canonTotal > 0
            ? `${stats.canonTotal} marcados`
            : 'Sin registros',
      icon: ShieldCheck,
    },
    {
      id: 'Laboratorio',
      title: 'Laboratorio',
      description: 'Versiones con diff, curva de tensión y comparador.',
      metric:
        stats.snapshotsCount > 0
          ? `${stats.snapshotsCount} ${stats.snapshotsCount === 1 ? 'versión' : 'versiones'}`
          : stats.tensionCount > 0
            ? `${stats.tensionCount} puntos de tensión`
            : 'Listo para probar',
      icon: FlaskConical,
    },
    {
      id: 'Detective',
      title: 'Modo Detective',
      description: 'Mapa de pistas, secretos conectados y cabos sueltos.',
      metric:
        stats.looseEndsCount > 0
          ? `${stats.looseEndsCount} ${stats.looseEndsCount === 1 ? 'cabo suelto' : 'cabos sueltos'}`
          : `${stats.cluesCount} ${stats.cluesCount === 1 ? 'pista' : 'pistas'}`,
      metricAccent: stats.looseEndsCount > 0,
      icon: Search,
    },
  ];

  const globalLinks: GlobalLinkItem[] = [
    {
      id: 'personajes',
      section: 'personajes',
      title: 'Personajes',
      metric: `${data.x.personajes.length}`,
      icon: Users,
    },
    {
      id: 'universos',
      section: 'universos',
      title: 'Lugares y mapas',
      metric: `${data.x.universos.length}`,
      icon: Map,
    },
    {
      id: 'planificacion',
      section: 'planificacion',
      title: 'Línea de tiempo',
      metric: `${data.x.planificacion.length}`,
      icon: CalendarRange,
    },
    {
      id: 'ilustracion',
      section: 'comunidad',
      title: 'Estudio de ilustración',
      metric: 'Lienzo',
      icon: Brush,
      openStudio: true,
    },
  ];

  const initial = (project.t || 'N').trim().charAt(0).toUpperCase() || 'N';
  const modeLabel =
    project.mode === 'manhwa_imagen'
      ? 'Manhwa visual'
      : project.mode === 'manhwa_texto'
        ? 'Manhwa texto'
        : 'Prosa';

  const metaParts = [
    project.k || 'Novela',
    project.g?.trim(),
    project.st || 'En progreso',
    project.visibility === 'public' ? 'Pública' : 'Privada',
    modeLabel,
  ].filter(Boolean) as string[];

  const renderCard = (item: MenuCardItem, variant: 'default' | 'featured' = 'default') => {
    const Icon = item.icon;
    const isFeatured = variant === 'featured';
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onChangeTab(item.id)}
        className={`group relative text-left flex flex-col justify-between gap-3.5 p-4 rounded-xl border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-gold ${
          isFeatured
            ? 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold dark:hover:border-accent-gold hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
            : 'bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 border-light-outline-variant/75 dark:border-dark-outline-variant/75 hover:border-light-primary/50 dark:hover:border-dark-primary/50 hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                isFeatured
                  ? 'bg-accent-gold/18 text-light-primary dark:text-dark-primary group-hover:bg-accent-gold group-hover:text-light-on-primary-container'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-light-primary dark:group-hover:text-dark-primary'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <h4 className="font-title text-[15px] font-medium text-light-on-surface dark:text-dark-on-surface truncate">
              {item.title}
            </h4>
          </div>
          <ArrowRight
            className="w-4 h-4 shrink-0 mt-1 text-light-on-surface-variant/50 dark:text-dark-on-surface-variant/50 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-light-primary dark:group-hover:text-dark-primary"
            strokeWidth={1.75}
          />
        </div>

        <p className="text-xs leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
          {item.description}
        </p>

        <div className="pt-2 border-t border-light-outline-variant/45 dark:border-dark-outline-variant/45 flex items-center justify-between gap-2">
          <span
            className={`font-mono tabular-nums text-[11px] truncate ${
              item.metricAccent
                ? 'text-amber-700 dark:text-warning font-medium'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {item.metric}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-7 pb-8">
      {/* Frontispicio editorial de la obra */}
      <section className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          {/* Portada o lomo tipográfico */}
          <button
            type="button"
            onClick={() => onChangeTab('Obra')}
            title="Editar portada y ficha de la obra"
            className="group relative w-20 sm:w-24 aspect-[2/3] rounded-lg overflow-hidden shrink-0 border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-high focus-visible:outline-2 focus-visible:outline-accent-gold"
          >
            {project.cover ? (
              <img
                src={project.cover}
                alt={`Portada de ${project.t || 'la obra'}`}
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-between p-2.5 bg-light-surface-container dark:bg-dark-surface-container border-l-4 border-accent-gold">
                <span className="w-full border-t border-accent-gold/50" />
                <span className="font-headline text-3xl sm:text-4xl font-medium text-light-primary dark:text-dark-primary leading-none select-none">
                  {initial}
                </span>
                <span className="w-full text-[9px] font-mono uppercase tracking-widest text-center text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {project.k?.slice(0, 6) || 'OBRA'}
                </span>
              </div>
            )}
          </button>

          {/* Identidad y métricas limpias */}
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                {metaParts.map((part, idx) => (
                  <React.Fragment key={`${part}-${idx}`}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="opacity-45">
                        ·
                      </span>
                    )}
                    <span>{part}</span>
                  </React.Fragment>
                ))}
              </p>

              {data.p.length > 1 && (
                <label className="inline-flex items-center gap-1.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="sr-only">Cambiar obra activa</span>
                  <select
                    value={data.cur}
                    onChange={(e) => onSelectProject(Number(e.target.value))}
                    className="bg-transparent border-b border-light-outline-variant dark:border-dark-outline-variant py-0.5 pr-1 text-xs font-medium text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-accent-gold max-w-[160px] truncate"
                  >
                    {data.p.map((p, idx) => (
                      <option
                        key={`${p.t}-${idx}`}
                        value={idx}
                        className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface"
                      >
                        {p.t || `Obra ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <h2 className="font-headline text-3xl sm:text-4xl font-medium tracking-tight text-light-on-surface dark:text-dark-on-surface leading-[1.1] break-words">
              {project.t || 'Sin título'}
            </h2>

            {project.s && project.s.trim() ? (
              <p className="text-sm leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 max-w-2xl">
                {project.s.trim()}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => onChangeTab('Obra')}
                className="self-start text-xs text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 hover:text-light-primary dark:hover:text-dark-primary underline underline-offset-4 decoration-dotted transition-colors"
              >
                Añadir sinopsis o portada en la ficha de la obra
              </button>
            )}

            {/* Métricas en línea con tipografía tabular */}
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span>
                <strong className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                  {stats.totalWords.toLocaleString('es')}
                </strong>{' '}
                palabras
              </span>
              <span aria-hidden="true" className="opacity-35">
                ·
              </span>
              <span>
                <strong className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                  {stats.chaptersCount}
                </strong>{' '}
                {stats.chaptersCount === 1 ? 'capítulo' : 'capítulos'}
              </span>
              <span aria-hidden="true" className="opacity-35">
                ·
              </span>
              <span>~{stats.readMinutes} min lectura</span>
              {stats.chaptersCount > 0 && (
                <>
                  <span aria-hidden="true" className="opacity-35">
                    ·
                  </span>
                  <span>
                    {stats.finishedChapters}/{stats.chaptersCount} terminados (
                    {stats.completionPct}%)
                  </span>
                </>
              )}
            </div>

            {/* Línea sutil de progreso */}
            {stats.chaptersCount > 0 && (
              <progress
                className="nanto-progress w-full max-w-md h-1 mt-0.5"
                value={stats.finishedChapters}
                max={stats.chaptersCount}
                aria-label={`${stats.finishedChapters} de ${stats.chaptersCount} capítulos terminados`}
              />
            )}
          </div>
        </div>

        {/* Barra de acción principal y salto rápido de capítulo */}
        <div className="pt-4 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onChangeTab('Escribir')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-gold text-light-on-primary-container text-sm font-semibold hover:brightness-95 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-gold"
            >
              <PenLine className="w-4 h-4" strokeWidth={2} />
              <span>Continuar escribiendo</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('Leer')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-gold"
            >
              <BookOpen className="w-4 h-4" strokeWidth={1.75} />
              <span>Leer</span>
            </button>
          </div>

          <div className="flex items-center gap-2 min-w-0 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="shrink-0">Capítulo activo:</span>
            {project.c.length > 1 ? (
              <select
                aria-label="Seleccionar capítulo activo"
                value={activeChapterIdx}
                onChange={(e) => onSelectChapter(Number(e.target.value))}
                className="min-w-0 max-w-[220px] truncate rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-2.5 py-1.5 text-xs font-medium text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-accent-gold"
              >
                {project.c.map((ch, idx) => (
                  <option
                    key={`${ch.t}-${idx}`}
                    value={idx}
                    className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface"
                  >
                    {idx + 1}. {ch.t?.trim() || `Capítulo ${idx + 1}`}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                1. {stats.activeChTitle} ({stats.activeChStatus})
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Gráfico: Desglose de palabras y tiempo estimado de lectura por capítulo */}
      {stats.chapterMetrics.length > 0 && (() => {
        const items = stats.chapterMetrics;
        const isMinutes = chartMetric === 'minutes';
        const rawMax = isMinutes ? stats.maxMinutesExact : stats.maxWords;
        const scaleMax = rawMax > 0 ? rawMax * 1.15 : isMinutes ? 5 : 500;
        const avgVal = isMinutes ? stats.avgMinutesExact : stats.avgWords;

        const padLeft = 40;
        const padRight = 16;
        const padTop = 18;
        const padBottom = 26;
        const plotH = 128;
        const svgH = padTop + plotH + padBottom;
        const slotW = items.length <= 8 ? 64 : items.length <= 14 ? 46 : 38;
        const minPlotW = 560;
        const plotW = Math.max(minPlotW, items.length * slotW);
        const svgW = padLeft + plotW + padRight;
        const step = plotW / items.length;
        const barW = Math.min(40, Math.max(14, step * 0.58));

        const avgY =
          rawMax > 0 ? padTop + plotH - (avgVal / scaleMax) * plotH : null;

        const safeIdx =
          hoveredChIdx !== null && hoveredChIdx < items.length
            ? hoveredChIdx
            : Math.min(activeChapterIdx, items.length - 1);
        const focused = items[safeIdx] || items[0];
        const sharePct =
          stats.totalWords > 0
            ? Math.round((focused.words / stats.totalWords) * 100)
            : 0;

        const yTicks = [0, 0.5, 1];

        return (
          <section
            aria-label="Desglose de palabras y tiempo de lectura por capítulo"
            className="rounded-2xl border border-light-outline-variant/80 dark:border-dark-outline-variant/80 bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 p-4 sm:p-5 flex flex-col gap-4"
          >
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <BarChart3
                    className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0"
                    strokeWidth={1.75}
                  />
                  <h3 className="font-headline text-xl font-medium text-light-on-surface dark:text-dark-on-surface">
                    Extensión y tiempo de lectura
                  </h3>
                </div>
                <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>
                    Prom. {stats.avgWords.toLocaleString('es')} pal./cap.
                  </span>
                  <span aria-hidden="true" className="opacity-35">
                    ·
                  </span>
                  <span>~{formatReadTime(stats.avgWords)}/cap.</span>
                  <span aria-hidden="true" className="opacity-35">
                    ·
                  </span>
                  <span>Total {formatReadTime(stats.totalWords)}</span>
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Métrica del gráfico"
                className="inline-flex self-start sm:self-auto gap-0.5 p-0.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartMetric === 'words'}
                  onClick={() => setChartMetric('words')}
                  className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                    chartMetric === 'words'
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  Palabras
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartMetric === 'minutes'}
                  onClick={() => setChartMetric('minutes')}
                  className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                    chartMetric === 'minutes'
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  Min. lectura
                </button>
              </div>
            </header>

            {/* Gráfico SVG interactivo */}
            <div className="w-full overflow-x-auto pb-1">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-44 min-w-[420px] select-none"
                role="img"
                aria-label={`Gráfico de barras de ${isMinutes ? 'minutos estimados de lectura' : 'palabras'} por capítulo`}
                onMouseLeave={() => setHoveredChIdx(null)}
              >
                {/* Líneas guía horizontales */}
                {yTicks.map((ratio) => {
                  const y = padTop + plotH - ratio * plotH;
                  const tickVal = ratio * scaleMax;
                  return (
                    <g key={ratio}>
                      <line
                        x1={padLeft}
                        x2={svgW - padRight}
                        y1={y}
                        y2={y}
                        className="stroke-light-outline-variant/45 dark:stroke-dark-outline-variant/45"
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-light-on-surface-variant dark:fill-dark-on-surface-variant font-mono text-[10px]"
                      >
                        {formatAxisValue(tickVal, chartMetric)}
                      </text>
                    </g>
                  );
                })}

                {/* Línea de promedio */}
                {avgY !== null && items.length > 1 && (
                  <g>
                    <line
                      x1={padLeft}
                      x2={svgW - padRight}
                      y1={avgY}
                      y2={avgY}
                      className="stroke-light-primary/70 dark:stroke-accent-gold/70"
                      strokeWidth={1}
                      strokeDasharray="4 4"
                    />
                    <text
                      x={svgW - padRight}
                      y={Math.max(padTop - 4, avgY - 4)}
                      textAnchor="end"
                      className="fill-light-primary dark:fill-accent-gold font-mono text-[9px]"
                    >
                      prom. {formatAxisValue(avgVal, chartMetric)}
                    </text>
                  </g>
                )}

                {/* Barras por capítulo */}
                {items.map((item) => {
                  const val = isMinutes ? item.minutesExact : item.words;
                  const h =
                    rawMax > 0
                      ? Math.max(val > 0 ? 4 : 2, (val / scaleMax) * plotH)
                      : 3;
                  const cx = padLeft + item.idx * step + step / 2;
                  const x = cx - barW / 2;
                  const y = padTop + plotH - h;
                  const isActive = item.idx === activeChapterIdx;
                  const isFocused = item.idx === focused.idx;
                  const isFinished = item.status === 'Terminado';

                  const barClass = isActive
                    ? 'fill-accent-gold'
                    : isFocused
                      ? 'fill-light-primary dark:fill-dark-primary'
                      : isFinished
                        ? 'fill-light-secondary/75 dark:fill-dark-secondary/75'
                        : 'fill-light-on-surface-variant/35 dark:fill-dark-on-surface-variant/35';

                  return (
                    <g
                      key={item.idx}
                      className="cursor-pointer outline-none"
                      tabIndex={0}
                      role="button"
                      aria-label={`Capítulo ${item.idx + 1}: ${item.title}, ${item.words.toLocaleString('es')} palabras, ${formatReadTime(item.words)} de lectura`}
                      onMouseEnter={() => setHoveredChIdx(item.idx)}
                      onFocus={() => setHoveredChIdx(item.idx)}
                      onBlur={() => setHoveredChIdx(null)}
                      onClick={() => onSelectChapter(item.idx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectChapter(item.idx);
                        }
                      }}
                    >
                      {/* Área táctil completa de la columna */}
                      <rect
                        x={padLeft + item.idx * step}
                        y={padTop}
                        width={step}
                        height={plotH + padBottom}
                        fill="transparent"
                      />
                      {/* Pista sutil */}
                      <rect
                        x={x}
                        y={padTop}
                        width={barW}
                        height={plotH}
                        rx={4}
                        className={`transition-opacity duration-150 ${
                          isFocused
                            ? 'fill-light-surface-container-highest/70 dark:fill-dark-surface-container-highest/60 opacity-100'
                            : 'opacity-0'
                        }`}
                      />
                      {/* Barra real */}
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx={4}
                        className={`${barClass} transition-all duration-200`}
                      />
                      {/* Valor sobre la barra si hay pocos capítulos */}
                      {items.length <= 10 && item.words > 0 && (
                        <text
                          x={cx}
                          y={Math.max(11, y - 5)}
                          textAnchor="middle"
                          className={`font-mono text-[9.5px] transition-opacity ${
                            isFocused || isActive
                              ? 'fill-light-on-surface dark:fill-dark-on-surface font-medium'
                              : 'fill-light-on-surface-variant/80 dark:fill-dark-on-surface-variant/80'
                          }`}
                        >
                          {formatAxisValue(val, chartMetric)}
                        </text>
                      )}
                      {/* Etiqueta inferior C1, C2... */}
                      <text
                        x={cx}
                        y={padTop + plotH + 16}
                        textAnchor="middle"
                        className={`font-mono text-[10px] ${
                          isActive
                            ? 'fill-light-primary dark:fill-accent-gold font-semibold'
                            : isFocused
                              ? 'fill-light-on-surface dark:fill-dark-on-surface font-medium'
                              : 'fill-light-on-surface-variant dark:fill-dark-on-surface-variant'
                        }`}
                      >
                        C{item.idx + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Barra de detalle del capítulo enfocado + leyenda */}
            <div className="pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface truncate max-w-[240px]">
                  Cap. {focused.idx + 1}: {focused.title}
                </span>
                <span aria-hidden="true" className="opacity-35">
                  ·
                </span>
                <span>{focused.status}</span>
                <span aria-hidden="true" className="opacity-35">
                  ·
                </span>
                <span className="font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                  {focused.words.toLocaleString('es')} pal.
                </span>
                <span aria-hidden="true" className="opacity-35">
                  ·
                </span>
                <span className="font-mono tabular-nums">
                  {formatReadTime(focused.words)}
                </span>
                {stats.totalWords > 0 && (
                  <>
                    <span aria-hidden="true" className="opacity-35">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      {sharePct}% del libro
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onSelectChapter(focused.idx);
                  onChangeTab('Escribir');
                }}
                className="inline-flex items-center gap-1 self-start sm:self-auto text-xs font-medium text-light-primary dark:text-dark-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                <span>Abrir Cap. {focused.idx + 1}</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>

            {stats.totalWords === 0 && (
              <p className="text-[11px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
                Empieza a escribir en tus capítulos para ver cómo crece el ritmo
                y el tiempo de lectura (calculado a 210 palabras por minuto).
              </p>
            )}
          </section>
        );
      })()}

      {/* Sección 1: Manuscrito */}
      <section className="flex flex-col gap-3">
        <header className="flex items-baseline justify-between gap-2 px-0.5">
          <h3 className="font-headline text-xl font-medium text-light-on-surface dark:text-dark-on-surface">
            Manuscrito
          </h3>
          <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Texto, estructura y ficha
          </span>
        </header>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {manuscriptCards.map((item) => renderCard(item))}
        </div>
      </section>

      {/* Sección 2: Universo y revisión */}
      <section className="flex flex-col gap-3">
        <header className="flex items-baseline justify-between gap-2 px-0.5">
          <h3 className="font-headline text-xl font-medium text-light-on-surface dark:text-dark-on-surface">
            Universo y revisión
          </h3>
          <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Contexto, vínculos y estilo
          </span>
        </header>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {universeCards.map((item) => renderCard(item))}
        </div>
      </section>

      {/* Sección 3: Herramientas avanzadas (Etapa 7) */}
      <section className="flex flex-col gap-3">
        <header className="flex items-baseline justify-between gap-2 px-0.5">
          <h3 className="font-headline text-xl font-medium text-light-on-surface dark:text-dark-on-surface">
            Herramientas avanzadas
          </h3>
          <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Coherencia, versiones e intriga
          </span>
        </header>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {advancedCards.map((item) => renderCard(item, 'featured'))}
        </div>
      </section>

      {/* Sección 4: Accesos del estudio */}
      <section className="flex flex-col gap-3">
        <header className="flex items-baseline justify-between gap-2 px-0.5">
          <h3 className="font-headline text-lg font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Accesos del estudio
          </h3>
          <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Secciones compartidas
          </span>
        </header>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {globalLinks.map((link) => {
            const Icon = link.icon;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() =>
                  link.openStudio && onOpenStudio
                    ? onOpenStudio()
                    : onNavigate(link.section)
                }
                className="group flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container/65 dark:bg-dark-surface-container/65 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:border-light-outline-variant dark:hover:border-dark-outline-variant transition-colors text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-gold"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className="w-4 h-4 shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors"
                    strokeWidth={1.75}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                      {link.title}
                    </div>
                    <div className="font-mono tabular-nums text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {link.metric}
                    </div>
                  </div>
                </div>
                <ArrowUpRight
                  className="w-3.5 h-3.5 shrink-0 text-light-on-surface-variant/50 dark:text-dark-on-surface-variant/50 group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors"
                  strokeWidth={1.75}
                />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
