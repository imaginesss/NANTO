import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Feather,
  Globe,
  Hand,
  Home,
  Keyboard,
  Layers,
  Library,
  Lightbulb,
  Paintbrush,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { SectionId } from '../types/nanto';

interface QuickGuideModalProps {
  open: boolean;
  onClose: () => void;
  onNavigateSection: (section: SectionId) => void;
}

interface SlideItem {
  id: string;
  badge: string;
  title: string;
  summary: string;
  steps: string[];
  howToUse: string;
  targetSection: SectionId;
  ctaLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface AppSectionGuide {
  id: SectionId;
  name: string;
  shortDesc: string;
  role: string;
  features: string[];
  tip: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface ToolbarToolGuide {
  id: string;
  name: string;
  category:
    | 'Historial y bloques'
    | 'Formato y símbolos'
    | 'Vista y bloque'
    | 'Capítulo y barra';
  purpose: string;
  shortcut?: string;
}

const SLIDES: SlideItem[] = [
  {
    id: 'bienvenida',
    badge: 'Paso 1 · Primeros pasos',
    title: 'Crea tu obra y escribe sin perder nada',
    summary:
      'NANTO guarda cada cambio al instante en tu dispositivo y puede sincronizarlo con tu cuenta en la nube.',
    steps: [
      'Crea una obra en Biblioteca (libro, novela, cuento o borrador).',
      'Agrega o selecciona un capítulo para abrir el Editor.',
      'Escribe libremente: todo se guarda mientras avanzas.',
    ],
    howToUse:
      'Usa "Biblioteca" para organizar tus proyectos por portada, capítulos y respaldos.',
    targetSection: 'biblioteca',
    ctaLabel: 'Ir a Biblioteca',
    icon: Library,
  },
  {
    id: 'editor',
    badge: 'Paso 2 · Escritura fluida',
    title: 'Editor por bloques y barra adaptable',
    summary:
      'Redacta diálogos de personajes, narración, citas, notas adhesivas y formato sin distraerte.',
    steps: [
      'Inserta diálogos eligiendo un personaje o creando uno al vuelo.',
      'Mueve la barra a un lateral cuando escribas en horizontal.',
      'Activa el modo enfoque para centrar el bloque actual.',
    ],
    howToUse:
      'Toca el botón de ajustes dentro de la barra para mostrar u ocultar las herramientas que más usas.',
    targetSection: 'editor',
    ctaLabel: 'Abrir Editor',
    icon: Feather,
  },
  {
    id: 'mundos',
    badge: 'Paso 3 · Universo y trama',
    title: 'Organiza personajes, mundos y escenas',
    summary:
      'Separa tus ideas, fichas de personajes y reglas del universo para no saturar el borrador.',
    steps: [
      'Registra datos clave de cada personaje en Personajes.',
      'Define lugares, historia y reglas en Universos.',
      'Ordena capítulos, escaleta y notas rápidas en Planificación.',
    ],
    howToUse:
      'Todo queda vinculado a tu flujo de escritura para consultarlo en cualquier momento.',
    targetSection: 'personajes',
    ctaLabel: 'Ver Personajes',
    icon: Users,
  },
  {
    id: 'ilustracion',
    badge: 'Paso 4 · Estudio creativo',
    title: 'Dibuja portadas e ilustraciones en la app',
    summary:
      'Incluye lienzo táctil con zoom de hasta 3200%, círculo cromático, pinceles importables por QR y exportación PNG.',
    steps: [
      'Haz zoom o desplaza con dos dedos sin dejar puntos accidentales.',
      'Usa el modo Mano si quieres mover el lienzo con un solo dedo.',
      'Exporta tu dibujo en PNG o compártelo con código QR.',
    ],
    howToUse:
      'Abre Comunidad para entrar al Estudio de Ilustración y guardar tus piezas en el proyecto.',
    targetSection: 'comunidad',
    ctaLabel: 'Ir a Comunidad',
    icon: Paintbrush,
  },
  {
    id: 'ajustes',
    badge: 'Paso 5 · Temas y seguridad',
    title: 'Personaliza la apariencia y haz respaldos',
    summary:
      'Alterna entre Sistema, Claro u Oscuro, elige paleta temática y descarga copias de seguridad en JSON o Markdown.',
    steps: [
      'Ajusta el tema visual y tu meta diaria de palabras.',
      'Revisa el estado de tu sesión y sincronización en la nube.',
      'Exporta un respaldo .json o .md antes de cambios grandes.',
    ],
    howToUse:
      'Mantener una copia local te protege aunque cambies de teléfono o navegador.',
    targetSection: 'configuracion',
    ctaLabel: 'Ir a Configuración',
    icon: Settings,
  },
];

const APP_SECTIONS_GUIDE: AppSectionGuide[] = [
  {
    id: 'inicio',
    name: 'Inicio',
    shortDesc: 'Resumen y meta diaria',
    role: 'Tu panel diario de palabras, racha, capítulo reciente y notas rápidas.',
    features: [
      'Progreso diario hacia tu meta de palabras.',
      'Acceso directo al último capítulo editado.',
      'Captura rápida de ideas para tu trama.',
    ],
    tip: 'Toca la meta de palabras para rotar entre 250, 500, 1000 o 2000.',
    icon: Home,
  },
  {
    id: 'biblioteca',
    name: 'Biblioteca',
    shortDesc: 'Obras y capítulos',
    role: 'Administra tus obras, portadas, capítulos y respaldos.',
    features: [
      'Crea libros, novelas o colecciones de capítulos.',
      'Asigna portadas y organiza el orden de tus proyectos.',
      'Exporta o importa tus respaldos locales.',
    ],
    tip: 'Abre cualquier obra directo en su último capítulo para retomar al instante.',
    icon: Library,
  },
  {
    id: 'editor',
    name: 'Editor',
    shortDesc: 'Redacción por bloques',
    role: 'Redacción por bloques, diálogos, formato, post-its, lectura y revisión.',
    features: [
      'Diálogos con selector rápido de personajes.',
      'Formato visual, citas, listas y separadores de escena.',
      'Modo enfoque, lectura enriquecida y buscar/reemplazar.',
    ],
    tip: 'Personaliza qué botones se ven en la barra con el ícono de ajustes.',
    icon: Feather,
  },
  {
    id: 'ia',
    name: 'Centro de IA',
    shortDesc: 'Revisión y apoyo',
    role: 'Revisión narrativa y herramientas de apoyo para coherencia y ritmo.',
    features: [
      'Detección de repeticiones y mejoras de ritmo.',
      'Consultas rápidas para destrabar escenas.',
      'Apoyo de coherencia con tus notas y capítulos.',
    ],
    tip: 'Úsalo al terminar un borrador para pulir el estilo sin reescribir desde cero.',
    icon: Sparkles,
  },
  {
    id: 'personajes',
    name: 'Personajes',
    shortDesc: 'Fichas y perfiles',
    role: 'Ficha y seguimiento de los personajes de tus historias.',
    features: [
      'Registra nombres, rasgos, motivaciones y relaciones.',
      'Consulta detalles rápidos mientras redactas.',
      'Integración directa con el botón de diálogo del Editor.',
    ],
    tip: 'Ten a mano nombres y detalles para insertarlos rápido en diálogos.',
    icon: Users,
  },
  {
    id: 'universos',
    name: 'Universos',
    shortDesc: 'Mundos y reglas',
    role: 'Estructura de mundos, mapas y elementos del escenario.',
    features: [
      'Organiza lugares, facciones, magia o tecnología.',
      'Guarda notas de ambientación y lore.',
      'Evita contradicciones entre capítulos.',
    ],
    tip: 'Separa las reglas y lugares de tu mundo para mantener coherencia.',
    icon: Globe,
  },
  {
    id: 'planificacion',
    name: 'Planificación',
    shortDesc: 'Escaleta e ideas',
    role: 'Notas, escaleta e ideas ordenadas para tus escenas y capítulos.',
    features: [
      'Estructura el inicio, nudo y desenlace de cada capítulo.',
      'Guarda escenas sueltas antes de pasarlas al borrador.',
      'Sigue el ritmo general de la historia.',
    ],
    tip: 'Agrega ideas rápidas desde Inicio y ordénalas con calma aquí.',
    icon: CalendarRange,
  },
  {
    id: 'comunidad',
    name: 'Comunidad',
    shortDesc: 'Social e ilustración',
    role: 'Espacio social, publicaciones y estudio de ilustración vinculado.',
    features: [
      'Acceso al Estudio de Ilustración con lienzo táctil.',
      'Círculo cromático, pinceles importables por QR y zoom 3200%.',
      'Vincula tus dibujos y portadas con tus obras.',
    ],
    tip: 'Activa el modo Mano en el lienzo cuando solo quieras desplazarte sin pintar.',
    icon: Compass,
  },
  {
    id: 'perfil',
    name: 'Perfil',
    shortDesc: 'Identidad y métricas',
    role: 'Tu identidad pública o local, estadísticas totales y obras.',
    features: [
      'Personaliza nombre, @usuario, biografía y foto.',
      'Visualiza tus estadísticas acumuladas de escritura.',
      'Resumen rápido de tus proyectos publicados o locales.',
    ],
    tip: 'Mantén tu biografía corta y clara para presentar tu estilo.',
    icon: User,
  },
  {
    id: 'configuracion',
    name: 'Configuración',
    shortDesc: 'Temas y respaldos',
    role: 'Apariencia (Nans / NANTO y Claro / Oscuro / Sistema), meta y respaldos.',
    features: [
      'Selector de modo Claro, Oscuro o Sistema.',
      'Cambio de paleta temática de la app.',
      'Descarga de respaldos en .json o .md.',
    ],
    tip: 'Descarga copias .json o .md antes de hacer cambios grandes.',
    icon: Settings,
  },
];

const TOOLBAR_TOOLS_GUIDE: ToolbarToolGuide[] = [
  {
    id: 'undo-redo',
    name: 'Deshacer / Rehacer',
    category: 'Historial y bloques',
    purpose: 'Retrocede o vuelve a aplicar cambios recientes en el capítulo.',
    shortcut: 'Ctrl+Z / Ctrl+Shift+Z',
  },
  {
    id: 'dialogue',
    name: 'Diálogo de personaje',
    category: 'Historial y bloques',
    purpose:
      'Abre el selector para insertar una línea con el nombre de un personaje o crear uno nuevo al instante.',
  },
  {
    id: 'narrator',
    name: 'Raya de narrador (—)',
    category: 'Historial y bloques',
    purpose: 'Inserta una línea iniciada con raya para narración o acotación.',
  },
  {
    id: 'paragraph',
    name: 'Párrafo nuevo',
    category: 'Historial y bloques',
    purpose: 'Crea un bloque de párrafo nuevo para continuar escribiendo.',
  },
  {
    id: 'pin',
    name: 'Nota adhesiva (Post-it)',
    category: 'Historial y bloques',
    purpose:
      'Añade un recordatorio o nota rápida pegada al capítulo sin mezclarla con el texto final.',
  },
  {
    id: 'image',
    name: 'Imagen',
    category: 'Historial y bloques',
    purpose: 'Inserta una ilustración o imagen dentro del capítulo.',
  },
  {
    id: 'bold-italic-strike',
    name: 'Negrita, Cursiva y Tachado',
    category: 'Formato y símbolos',
    purpose:
      'Envuelve el texto seleccionado con formato (**negrita**, _cursiva_, ~~tachado~~).',
  },
  {
    id: 'h1-h2-quote-list',
    name: 'Título (#), Subtítulo (##), Cita (>) y Lista (•)',
    category: 'Formato y símbolos',
    purpose:
      'Da estructura de encabezado, epígrafe/cita o viñetas al bloque o selección actual.',
  },
  {
    id: 'separator',
    name: 'Separador de escena (◇)',
    category: 'Formato y símbolos',
    purpose:
      'Inserta un separador visual para marcar un cambio de escena o salto temporal.',
  },
  {
    id: 'symbols',
    name: 'Símbolos literarios («» “” — … ¿? ¡!)',
    category: 'Formato y símbolos',
    purpose:
      'Abre un panel con comillas, rayas, puntos suspensivos y signos literarios listos para insertar.',
  },
  {
    id: 'align-indent',
    name: 'Alineación y Sangría',
    category: 'Vista y bloque',
    purpose:
      'Alinea a la izquierda, centro, derecha o justificado, y activa o quita la sangría de primera línea.',
  },
  {
    id: 'fontsize-focus',
    name: 'Tamaño de letra y Modo enfoque',
    category: 'Vista y bloque',
    purpose:
      'Ajusta el tamaño de fuente del editor y activa el enfoque para centrar la línea o bloque activo.',
  },
  {
    id: 'block-order',
    name: 'Subir, Bajar, Duplicar y Quitar bloque',
    category: 'Vista y bloque',
    purpose:
      'Reordena bloques dentro del capítulo, clona un bloque o elimina el actual.',
  },
  {
    id: 'find',
    name: 'Buscar y reemplazar',
    category: 'Capítulo y barra',
    purpose:
      'Localiza palabras o frases en el capítulo y reemplaza una por una o todas a la vez.',
    shortcut: 'Ctrl+F',
  },
  {
    id: 'notes-review-read',
    name: 'Notas, Revisar y Leer',
    category: 'Capítulo y barra',
    purpose:
      'Abre las notas del capítulo, el corrector narrativo de solo lectura o la vista de lectura enriquecida.',
  },
  {
    id: 'copy-txt',
    name: 'Copiar y Descargar .txt',
    category: 'Capítulo y barra',
    purpose:
      'Copia todo el texto del capítulo al portapapeles o lo descarga como archivo de texto (.txt).',
  },
  {
    id: 'dock-expand-manage',
    name: 'Posición lateral/inferior, Expandir y Mis herramientas',
    category: 'Capítulo y barra',
    purpose:
      'Mueve la barra a un lado (ideal en horizontal), la expande en filas o elige qué botones mostrar/guardar.',
  },
];

const TOOL_CATEGORIES: Array<ToolbarToolGuide['category']> = [
  'Historial y bloques',
  'Formato y símbolos',
  'Vista y bloque',
  'Capítulo y barra',
];

const SHORTCUTS_LIST = [
  { keys: 'Ctrl + Z', desc: 'Deshacer el último cambio en el editor.' },
  { keys: 'Ctrl + Shift + Z', desc: 'Rehacer un cambio deshecho.' },
  { keys: 'Ctrl + F', desc: 'Abrir Buscar y reemplazar en el capítulo.' },
  { keys: 'Esc', desc: 'Cerrar ventanas o modales como esta guía.' },
  { keys: '← / →', desc: 'Cambiar de diapositiva en la pestaña Inicio rápido.' },
];

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({
  open,
  onClose,
  onNavigateSection,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [tab, setTab] = useState<
    'diapositivas' | 'secciones' | 'herramientas' | 'tips'
  >('diapositivas');
  const [selectedSectionId, setSelectedSectionId] =
    useState<SectionId>('inicio');
  const [selectedCategory, setSelectedCategory] = useState<
    'Todas' | ToolbarToolGuide['category']
  >('Todas');
  const [toolSearch, setToolSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolSearch('');
        onClose();
        return;
      }
      if (tab === 'diapositivas') {
        if (e.key === 'ArrowRight') {
          setSlideIdx((idx) => (idx + 1) % SLIDES.length);
        } else if (e.key === 'ArrowLeft') {
          setSlideIdx((idx) => (idx - 1 + SLIDES.length) % SLIDES.length);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, tab]);

  const filteredTools = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    return TOOLBAR_TOOLS_GUIDE.filter((tool) => {
      const matchesCat =
        selectedCategory === 'Todas' || tool.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.purpose.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        (tool.shortcut?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [selectedCategory, toolSearch]);

  if (!open) return null;

  const currentSlide = SLIDES[slideIdx] || SLIDES[0];
  const SlideIcon = currentSlide.icon;
  const activeSectionDetail =
    APP_SECTIONS_GUIDE.find((s) => s.id === selectedSectionId) ||
    APP_SECTIONS_GUIDE[0];
  const DetailIcon = activeSectionDetail.icon;
  const progressPct = Math.round(((slideIdx + 1) / SLIDES.length) * 100);

  const handleCloseModal = () => {
    setToolSearch('');
    onClose();
  };

  const goToSlide = (nextIdx: number) => {
    const wrapped = (nextIdx + SLIDES.length) % SLIDES.length;
    setSlideIdx(wrapped);
  };

  const handleOpenSection = (section: SectionId) => {
    setToolSearch('');
    onClose();
    onNavigateSection(section);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Guía rápida de NANTO"
      onClick={handleCloseModal}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface shadow-2xl p-4 sm:p-6 flex flex-col gap-4 sm:gap-5"
      >
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-accent-gold">
              <BookOpen className="w-3.5 h-3.5" />
              Guía interactiva de NANTO
            </span>
            <h2 className="font-headline text-2xl sm:text-3xl font-medium leading-tight">
              Domina tu espacio de escritura y arte
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar guía"
            onClick={handleCloseModal}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de pestañas */}
        <div
          role="tablist"
          aria-label="Modo de guía"
          className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/70 dark:border-dark-outline-variant/70"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'diapositivas'}
            onClick={() => setTab('diapositivas')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
              tab === 'diapositivas'
                ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Inicio rápido
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'secciones'}
            onClick={() => setTab('secciones')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
              tab === 'secciones'
                ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Secciones
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'herramientas'}
            onClick={() => setTab('herramientas')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
              tab === 'herramientas'
                ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            Barra del editor
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tips'}
            onClick={() => setTab('tips')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
              tab === 'tips'
                ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Atajos y tips
          </button>
        </div>

        {/* Vista 1: Inicio rápido */}
        {tab === 'diapositivas' && (
          <div className="flex flex-col gap-4">
            {/* Progreso */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                <div
                  style={{ width: `${progressPct}%` }}
                  className="h-full rounded-full bg-accent-gold transition-all duration-300"
                />
              </div>
              <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                {slideIdx + 1} / {SLIDES.length}
              </span>
            </div>

            <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-mono text-accent-gold">
                    {currentSlide.badge}
                  </span>
                  <h3 className="font-headline text-xl sm:text-2xl font-medium">
                    {currentSlide.title}
                  </h3>
                </div>
                <span className="w-11 h-11 rounded-2xl bg-accent-gold/15 text-accent-gold inline-flex items-center justify-center shrink-0">
                  <SlideIcon className="w-5 h-5" />
                </span>
              </div>

              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                {currentSlide.summary}
              </p>

              <ul className="flex flex-col gap-2">
                {currentSlide.steps.map((step, i) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 text-xs sm:text-sm"
                  >
                    <span className="w-5 h-5 rounded-full bg-accent-gold/15 text-accent-gold font-mono text-[11px] font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>

              <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-3.5 text-xs sm:text-sm flex items-start gap-2.5">
                <Lightbulb className="w-4 h-4 text-accent-gold shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold">Consejo: </strong>
                  {currentSlide.howToUse}
                </div>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleOpenSection(currentSlide.targetSection)}
                  className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90 transition-opacity"
                >
                  {currentSlide.ctaLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('herramientas')}
                  className="text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  Explorar botones de la barra
                </button>
              </div>
            </div>

            {/* Navegación */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => goToSlide(slideIdx - 1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </button>

              <div
                className="flex items-center gap-1.5"
                aria-label="Indicador de diapositivas"
              >
                {SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Ir a paso ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === slideIdx
                        ? 'w-7 bg-accent-gold'
                        : 'w-2 bg-light-outline-variant dark:bg-dark-outline-variant hover:bg-accent-gold/50'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => goToSlide(slideIdx + 1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Siguiente
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Vista 2: Secciones */}
        {tab === 'secciones' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {APP_SECTIONS_GUIDE.map((sec) => {
                const active = sec.id === selectedSectionId;
                const Icon = sec.icon;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`flex flex-col items-start gap-1.5 p-2.5 rounded-2xl border text-left transition-all ${
                      active
                        ? 'border-accent-gold bg-accent-gold/15 text-light-on-surface dark:text-dark-on-surface'
                        : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface hover:border-accent-gold/50'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
                        active
                          ? 'bg-accent-gold text-light-on-primary-container'
                          : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-accent-gold'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-semibold truncate w-full">
                      {sec.name}
                    </span>
                    <span className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate w-full">
                      {sec.shortDesc}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-5 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-xl bg-accent-gold/15 text-accent-gold inline-flex items-center justify-center shrink-0">
                    <DetailIcon className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="font-headline text-2xl font-medium leading-none">
                      {activeSectionDetail.name}
                    </h3>
                    <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {activeSectionDetail.shortDesc}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenSection(activeSectionDetail.id)}
                  className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90 shrink-0"
                >
                  Abrir {activeSectionDetail.name}
                </button>
              </div>

              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {activeSectionDetail.role}
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {activeSectionDetail.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/50 p-2.5 text-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-accent-gold shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <p className="text-xs sm:text-sm rounded-xl bg-accent-gold/10 border border-accent-gold/25 p-3 flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-accent-gold shrink-0 mt-0.5" />
                <span>
                  <strong>Consejo rápido: </strong>
                  {activeSectionDetail.tip}
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Vista 3: Barra del editor */}
        {tab === 'herramientas' && (
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={toolSearch}
                  onChange={(e) => setToolSearch(e.target.value)}
                  placeholder="Buscar botón o función (ej. diálogo, símbolos, enfoque, Ctrl+F)…"
                  className="w-full rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant pl-8 pr-8 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                />
                {toolSearch && (
                  <button
                    type="button"
                    aria-label="Limpiar búsqueda"
                    onClick={() => setToolSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 px-1">
                {filteredTools.length} de {TOOLBAR_TOOLS_GUIDE.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['Todas', ...TOOL_CATEGORIES] as const).map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      active
                        ? 'bg-accent-gold text-light-on-primary-container'
                        : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[44vh] overflow-y-auto pr-0.5">
              {filteredTools.length === 0 ? (
                <p className="sm:col-span-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant py-6 text-center">
                  No se encontraron herramientas con ese filtro.
                </p>
              ) : (
                filteredTools.map((tool) => (
                  <div
                    key={tool.id}
                    className="rounded-xl border border-light-outline-variant/75 dark:border-dark-outline-variant/75 bg-light-surface dark:bg-dark-surface p-3 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-light-on-surface dark:text-dark-on-surface leading-snug">
                        {tool.name}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                        {tool.category}
                      </span>
                    </div>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                      {tool.purpose}
                    </p>
                    {tool.shortcut && (
                      <span className="self-start text-[10px] font-mono px-2 py-0.5 rounded-md bg-accent-gold/15 text-accent-gold">
                        {tool.shortcut}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => handleOpenSection('editor')}
                className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90"
              >
                Probar en el Editor
              </button>
            </div>
          </div>
        )}

        {/* Vista 4: Atajos y tips */}
        {tab === 'tips' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Keyboard className="w-4 h-4 text-accent-gold" />
                Atajos de teclado
              </div>
              <div className="flex flex-col gap-2">
                {SHORTCUTS_LIST.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-2 text-xs border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 pb-2 last:border-b-0 last:pb-0"
                  >
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.desc}
                    </span>
                    <kbd className="px-2 py-0.5 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-mono text-[10px] shrink-0">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-4 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Paintbrush className="w-4 h-4 text-accent-gold" />
                  Estudio de Ilustración
                </div>
                <ul className="flex flex-col gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <li className="flex items-start gap-2">
                    <Hand className="w-3.5 h-3.5 text-accent-gold shrink-0 mt-0.5" />
                    <span>
                      Usa dos dedos para hacer zoom o activa <strong>Mano</strong> para mover el lienzo sin pintar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <QrCode className="w-3.5 h-3.5 text-accent-gold shrink-0 mt-0.5" />
                    <span>
                      Importa pinceles mediante captura o enlace QR y exporta tus ilustraciones en PNG.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-4 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4 text-accent-gold" />
                  Respaldos seguros
                </div>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                  Tus cambios se guardan en local al instante. Antes de reordenar obras grandes, descarga una copia <strong>.json</strong> o <strong>.md</strong> desde Configuración.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuickGuideModal;
