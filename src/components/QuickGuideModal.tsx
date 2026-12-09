import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Compass,
  Feather,
  Globe,
  Home,
  Library,
  Search,
  Settings,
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
  howToUse: string;
  targetSection: SectionId;
  ctaLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface AppSectionGuide {
  id: SectionId;
  name: string;
  role: string;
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
}

const SLIDES: SlideItem[] = [
  {
    id: 'bienvenida',
    badge: '1 / 4 · Primeros pasos',
    title: 'Crea tu obra y escribe sin distracciones',
    summary:
      'NANTO guarda tus textos localmente al instante y puede sincronizar con tu cuenta en la nube.',
    howToUse:
      'Toca "Nueva obra" o entra a Biblioteca para crear un libro, novela o capítulo, y abre el Editor para empezar a redactar.',
    targetSection: 'biblioteca',
    ctaLabel: 'Ir a Biblioteca',
    icon: Library,
  },
  {
    id: 'editor',
    badge: '2 / 4 · Escritura y barra',
    title: 'Editor con barra adaptable y modo horizontal',
    summary:
      'Incluye diálogos de personajes, símbolos literarios, búsqueda, tamaño de letra, enfoque y control de bloques.',
    howToUse:
      'En horizontal o desde el botón de columnas de la barra, mueve la barra a un lado para ganar espacio vertical. Al escribir en móvil, la barra inferior se oculta.',
    targetSection: 'editor',
    ctaLabel: 'Abrir Editor',
    icon: Feather,
  },
  {
    id: 'mundos',
    badge: '3 / 4 · Historia y mundo',
    title: 'Personajes, universos y cronología',
    summary:
      'Organiza las fichas de tus personajes, los mapas/lugares de tu universo y las ideas o eventos de la trama.',
    howToUse:
      'Usa cada sección para anotar datos clave sin mezclarlos dentro del borrador del capítulo.',
    targetSection: 'personajes',
    ctaLabel: 'Ver Personajes',
    icon: Users,
  },
  {
    id: 'ajustes',
    badge: '4 / 4 · Apariencia y cuenta',
    title: 'Temas Nans / NANTO, respaldos y nube',
    summary:
      'Elige entre Sistema, Claro u Oscuro, cambia de paleta temática y descarga respaldos en JSON o Markdown.',
    howToUse:
      'Entra a Configuración para personalizar la apariencia y revisar el estado de tu sincronización.',
    targetSection: 'configuracion',
    ctaLabel: 'Ir a Configuración',
    icon: Settings,
  },
];

const APP_SECTIONS_GUIDE: AppSectionGuide[] = [
  {
    id: 'inicio',
    name: 'Inicio',
    role: 'Tu panel diario de palabras, racha, capítulo reciente y notas rápidas.',
    tip: 'Toca la meta de palabras para rotar entre 250, 500, 1000 o 2000.',
    icon: Home,
  },
  {
    id: 'biblioteca',
    name: 'Biblioteca',
    role: 'Administra tus obras, portadas, capítulos y respaldos.',
    tip: 'Crea nuevas obras o abre cualquiera directo en su último capítulo.',
    icon: Library,
  },
  {
    id: 'editor',
    name: 'Editor',
    role: 'Redacción por bloques, diálogos, formato, post-its, lectura y revisión.',
    tip: 'Personaliza qué botones se ven en la barra con el ícono de ajustes.',
    icon: Feather,
  },
  {
    id: 'ia',
    name: 'Centro de IA',
    role: 'Revisión narrativa y herramientas de apoyo para coherencia y ritmo.',
    tip: 'Úsalo para revisar repeticiones o explorar funciones de asistencia.',
    icon: Sparkles,
  },
  {
    id: 'personajes',
    name: 'Personajes',
    role: 'Ficha y seguimiento de los personajes de tus historias.',
    tip: 'Ten a mano nombres y detalles para insertarlos rápido en diálogos.',
    icon: Users,
  },
  {
    id: 'universos',
    name: 'Universos',
    role: 'Estructura de mundos, mapas y elementos del escenario.',
    tip: 'Separa las reglas y lugares de tu mundo para mantener coherencia.',
    icon: Globe,
  },
  {
    id: 'planificacion',
    name: 'Planificación',
    role: 'Notas, escaleta e ideas ordenadas para tus escenas y capítulos.',
    tip: 'Agrega ideas rápidas desde Inicio y ordénalas aquí.',
    icon: CalendarRange,
  },
  {
    id: 'comunidad',
    name: 'Comunidad',
    role: 'Espacio social, publicaciones y estudio de ilustración vinculado.',
    tip: 'Conecta ilustraciones y portadas con tus obras y personajes.',
    icon: Compass,
  },
  {
    id: 'perfil',
    name: 'Perfil',
    role: 'Tu identidad pública o local, estadísticas totales y obras.',
    tip: 'Edita tu nombre, @usuario, biografía y foto de perfil.',
    icon: User,
  },
  {
    id: 'configuracion',
    name: 'Configuración',
    role: 'Apariencia (Nans / NANTO y Claro / Oscuro / Sistema), meta y respaldos.',
    tip: 'Descarga copias .json o .md antes de hacer cambios grandes.',
    icon: Settings,
  },
];

const TOOLBAR_TOOLS_GUIDE: ToolbarToolGuide[] = [
  {
    id: 'undo-redo',
    name: 'Deshacer / Rehacer',
    category: 'Historial y bloques',
    purpose: 'Retrocede o vuelve a aplicar cambios recientes en el capítulo (Ctrl+Z / Ctrl+Shift+Z).',
  },
  {
    id: 'dialogue',
    name: 'Diálogo de personaje',
    category: 'Historial y bloques',
    purpose: 'Abre el selector para insertar una línea con el nombre de un personaje o crear uno nuevo al instante.',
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
    purpose: 'Añade un recordatorio o nota rápida pegada al capítulo sin mezclarla con el texto final.',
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
    purpose: 'Envuelve el texto seleccionado con formato (**negrita**, _cursiva_, ~~tachado~~).',
  },
  {
    id: 'h1-h2-quote-list',
    name: 'Título (#), Subtítulo (##), Cita (>) y Lista (•)',
    category: 'Formato y símbolos',
    purpose: 'Da estructura de encabezado, epígrafe/cita o viñetas al bloque o selección actual.',
  },
  {
    id: 'separator',
    name: 'Separador de escena (◇)',
    category: 'Formato y símbolos',
    purpose: 'Inserta un separador visual para marcar un cambio de escena o salto temporal.',
  },
  {
    id: 'symbols',
    name: 'Símbolos literarios («» “” — … ¿? ¡!)',
    category: 'Formato y símbolos',
    purpose: 'Abre un panel con comillas, rayas, puntos suspensivos y signos literarios listos para insertar.',
  },
  {
    id: 'align-indent',
    name: 'Alineación y Sangría',
    category: 'Vista y bloque',
    purpose: 'Alinea a la izquierda, centro, derecha o justificado, y activa o quita la sangría de primera línea.',
  },
  {
    id: 'fontsize-focus',
    name: 'Tamaño de letra y Modo enfoque',
    category: 'Vista y bloque',
    purpose: 'Ajusta el tamaño de fuente del editor y activa el enfoque para centrar la línea o bloque activo.',
  },
  {
    id: 'block-order',
    name: 'Subir, Bajar, Duplicar y Quitar bloque',
    category: 'Vista y bloque',
    purpose: 'Reordena bloques dentro del capítulo, clona un bloque o elimina el actual.',
  },
  {
    id: 'find',
    name: 'Buscar y reemplazar',
    category: 'Capítulo y barra',
    purpose: 'Localiza palabras o frases en el capítulo y reemplaza una por una o todas a la vez.',
  },
  {
    id: 'notes-review-read',
    name: 'Notas, Revisar y Leer',
    category: 'Capítulo y barra',
    purpose: 'Abre las notas del capítulo, el corrector narrativo de solo lectura o la vista de lectura enriquecida.',
  },
  {
    id: 'copy-txt',
    name: 'Copiar y Descargar .txt',
    category: 'Capítulo y barra',
    purpose: 'Copia todo el texto del capítulo al portapapeles o lo descarga como archivo de texto (.txt).',
  },
  {
    id: 'dock-expand-manage',
    name: 'Posición lateral/inferior, Expandir y Mis herramientas',
    category: 'Capítulo y barra',
    purpose: 'Mueve la barra a un lado (ideal en horizontal), la expande en filas o elige qué botones mostrar/guardar.',
  },
];

const TOOL_CATEGORIES: Array<ToolbarToolGuide['category']> = [
  'Historial y bloques',
  'Formato y símbolos',
  'Vista y bloque',
  'Capítulo y barra',
];

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({
  open,
  onClose,
  onNavigateSection,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [tab, setTab] = useState<'diapositivas' | 'secciones' | 'herramientas'>(
    'diapositivas'
  );
  const [selectedSectionId, setSelectedSectionId] =
    useState<SectionId>('inicio');
  const [selectedCategory, setSelectedCategory] = useState<
    'Todas' | ToolbarToolGuide['category']
  >('Todas');
  const [toolSearch, setToolSearch] = useState('');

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
        tool.category.toLowerCase().includes(q)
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

  const goToSlide = (nextIdx: number) => {
    const wrapped = (nextIdx + SLIDES.length) % SLIDES.length;
    setSlideIdx(wrapped);
  };

  const handleOpenSection = (section: SectionId) => {
    onClose();
    onNavigateSection(section);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Guía rápida de NANTO"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface shadow-2xl p-5 sm:p-6 flex flex-col gap-5">
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-light-primary dark:text-dark-primary">
              <BookOpen className="w-3.5 h-3.5" />
              Guía de NANTO
            </span>
            <h2 className="font-headline text-2xl sm:text-3xl font-medium mt-0.5">
              ¿Nuevo por aquí? Empieza en un minuto
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar guía"
            onClick={onClose}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selector de vista dentro de la guía */}
        <div
          role="tablist"
          aria-label="Modo de guía"
          className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'diapositivas'}
            onClick={() => setTab('diapositivas')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tab === 'diapositivas'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Paso a paso (simple)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'secciones'}
            onClick={() => setTab('secciones')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tab === 'secciones'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Secciones de la app
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'herramientas'}
            onClick={() => setTab('herramientas')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tab === 'herramientas'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            Herramientas de la barra
          </button>
        </div>

        {/* Vista 1: Diapositiva simple */}
        {tab === 'diapositivas' && (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {currentSlide.badge}
                </span>
                <span className="w-9 h-9 rounded-xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center">
                  <SlideIcon className="w-4 h-4" />
                </span>
              </div>

              <h3 className="font-headline text-xl sm:text-2xl font-medium">
                {currentSlide.title}
              </h3>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {currentSlide.summary}
              </p>
              <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-3.5 text-xs sm:text-sm">
                <strong className="font-semibold">Cómo usarlo: </strong>
                {currentSlide.howToUse}
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleOpenSection(currentSlide.targetSection)}
                  className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90"
                >
                  {currentSlide.ctaLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('herramientas')}
                  className="text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  Ver para qué sirve cada botón de la barra
                </button>
              </div>
            </div>

            {/* Controles de diapositiva */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => goToSlide(slideIdx - 1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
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
                    aria-label={`Ir a diapositiva ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === slideIdx
                        ? 'w-6 bg-accent-gold'
                        : 'w-2 bg-light-outline-variant dark:bg-dark-outline-variant'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => goToSlide(slideIdx + 1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                Siguiente
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Vista 2: Separado por secciones de la app */}
        {tab === 'secciones' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-1.5">
              {APP_SECTIONS_GUIDE.map((sec) => {
                const active = sec.id === selectedSectionId;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      active
                        ? 'bg-accent-gold text-light-on-primary-container'
                        : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {sec.name}
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center shrink-0">
                  <DetailIcon className="w-4 h-4" />
                </span>
                <h3 className="font-headline text-2xl font-medium">
                  {activeSectionDetail.name}
                </h3>
              </div>

              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {activeSectionDetail.role}
              </p>

              <p className="text-xs sm:text-sm rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-3">
                <strong>Consejo rápido: </strong>
                {activeSectionDetail.tip}
              </p>

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleOpenSection(activeSectionDetail.id)}
                  className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90"
                >
                  Ir a {activeSectionDetail.name}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Vista 3: Qué hace cada herramienta de la toolbar del editor */}
        {tab === 'herramientas' && (
          <div className="flex flex-col gap-3.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={toolSearch}
                onChange={(e) => setToolSearch(e.target.value)}
                placeholder="Buscar botón o función (ej. diálogo, símbolos, enfoque, lateral)…"
                className="w-full rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant pl-8 pr-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />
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

            <div className="flex flex-col gap-2 max-h-[44vh] overflow-y-auto pr-0.5">
              {filteredTools.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">
                  No se encontraron herramientas con ese filtro.
                </p>
              ) : (
                filteredTools.map((tool) => (
                  <div
                    key={tool.id}
                    className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-3 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {tool.name}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                        {tool.category}
                      </span>
                    </div>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {tool.purpose}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => handleOpenSection('editor')}
                className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90"
              >
                Probar en el Editor
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
