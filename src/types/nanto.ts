export type SectionId =
  | 'inicio'
  | 'biblioteca'
  | 'editor'
  | 'ia'
  | 'personajes'
  | 'universos'
  | 'planificacion'
  | 'comunidad'
  | 'perfil'
  | 'sugerencias'
  | 'configuracion';

export type EditorTab =
  | 'Escribir'
  | 'Menú'
  | 'Capítulos'
  | 'Obra'
  | 'Notas'
  | 'Historia'
  | 'Mundo'
  | 'Leer'
  | 'Conexiones'
  | 'Glosario'
  | 'Revisar'
  | 'Canon'
  | 'Laboratorio'
  | 'Detective';

export type ConnectionView = 'Mapa' | 'Árbol' | 'Romance';

export type TextAlign = 'left' | 'center' | 'right' | 'justify';

export type WritingMode = 'texto' | 'manhwa_texto' | 'manhwa_imagen';

export type SpeechBubbleStyle =
  | 'speech'
  | 'thought'
  | 'shout'
  | 'narration'
  | 'sfx';

export type PanelGap = 'tight' | 'normal' | 'dramatic';
export type PanelWidth = 'full' | 'inset';

export interface SpeechBubble {
  id: string;
  text: string;
  speaker?: string;
  /** Coordenada horizontal normalizada (0..100%) */
  x: number;
  /** Coordenada vertical normalizada (0..100%) */
  y: number;
  style: SpeechBubbleStyle;
  color?: string;
}

export interface ChapterBlock {
  t?: string;
  /** Nombre del personaje si es un bloque de diálogo */
  w?: string;
  /** Imagen embebida (data URL comprimida) */
  img?: string;
  al?: TextAlign;
  ind?: boolean;
  /** Globos de diálogo/pensamiento/grito/narración/SFX sobre la viñeta */
  bubbles?: SpeechBubble[];
  /** Cartela o pie narrativo de la viñeta */
  caption?: string;
  /** Onomatopeya / efecto sonoro destacado */
  sfx?: string;
  /** Separación vertical en modo cómic/manhwa */
  panelGap?: PanelGap;
  /** Ancho de viñeta */
  panelWidth?: PanelWidth;
  /** Referencia opcional al ID de ilustración en IndexedDB */
  artId?: string;
}

export type CanonStatus = 'canon' | 'provisional' | 'descartado' | 'secreto';

export interface CanonEntry {
  id: string;
  title: string;
  category: 'Hecho' | 'Regla' | 'Personaje' | 'Lugar' | 'Evento' | 'Objeto';
  status: CanonStatus;
  summary: string;
  chapterRef?: string;
  notes?: string;
}

export interface ChapterSnapshot {
  id: string;
  chapterIdx: number;
  chapterTitle: string;
  label: string;
  text: string;
  wordCount: number;
  createdAt: string;
}

export type ClueKind =
  | 'Pista'
  | 'Secreto'
  | 'Revelación'
  | 'Pista falsa'
  | 'Sospechoso'
  | 'Coartada';

export type ClueStatus = 'Oculta' | 'Sembrada' | 'Sospechada' | 'Revelada';

export interface DetectiveClue {
  id: string;
  title: string;
  kind: ClueKind;
  status: ClueStatus;
  notes: string;
  plantedChapter?: string;
  revealChapter?: string;
  linkedCharacters?: string[];
  x: number;
  y: number;
  color: string;
}

export interface DetectiveLink {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  style?: 'solid' | 'dashed';
  color?: string;
}

export interface ProjectAdvancedMeta {
  canonEntries?: CanonEntry[];
  chapterCanon?: Record<string, CanonStatus>;
  chapterTension?: Record<string, { score: number; beat?: string }>;
  snapshots?: ChapterSnapshot[];
  labScratchpad?: string;
  clues?: DetectiveClue[];
  clueLinks?: DetectiveLink[];
}

export interface StickyPin {
  x: number;
  y: number;
  c: string;
  t: string;
  min?: boolean;
}

export interface Chapter {
  t: string;
  x: string;
  b?: ChapterBlock[];
  pins?: StickyPin[];
  act?: string;
  s?: 'Idea' | 'Borrador' | 'En revisión' | 'Terminado' | string;
  /** Modo de edición/lectura propio del capítulo (hereda de la obra si se omite) */
  mode?: WritingMode;
  /** Notas del capítulo */
  n?: string;
  /** Escenas pendientes */
  e?: string;
}

export interface GlossaryEntry {
  w: string;
  def: string;
}

export interface WorldFolderItem {
  n: string;
  d: string;
}

export type ConnectionTuple = [string, string, string];

export interface Project {
  t: string;
  /** Categoría (Novela, Cuento, Guion, Manga / Cómic, Poesía y ensayo) */
  k?: string;
  /** Género */
  g?: string;
  /** Universo (Canon / Universo alternativo) */
  u?: string;
  /** Formato (Historia larga / Relato único) */
  f?: string;
  /** Modo por defecto: texto clásico, manhwa solo texto o manhwa ilustrado */
  mode?: WritingMode;
  /** Estado (En progreso / Terminada / Archivada) */
  st?: string;
  /** Visibilidad en la nube (privada por defecto) */
  visibility?: 'private' | 'public';
  tags?: string;
  cover?: string;
  /** Sinopsis */
  s?: string;
  /** Ideas generales de la obra */
  n?: string;
  songs?: string;
  c: Chapter[];
  gl?: GlossaryEntry[];
  links?: ConnectionTuple[];
  w?: Record<string, WorldFolderItem[]>;
  /** Herramientas avanzadas Etapa 7: Canon, Laboratorio y Modo Detective */
  adv?: ProjectAdvancedMeta;
  createdAt?: string;
  updatedAt?: string;
}

export interface CharacterItem {
  on: string[];
  v: Record<string, string>;
  rol?: string;
  origen?: string;
  color?: string;
  pron?: string;
  img?: string;
}

/** [Nombre, Tipo, Descripción, Obra] — compatible con nanto-datos original */
export type WorldTuple = [string, string, string, string];

/** [Título, Momento, Qué pasa, Obra] — compatible con nanto-datos original */
export type PlanTuple = [string, string, string, string];

export interface TimelineColumn {
  id: string;
  title: string;
  color?: string;
}

export type TimelineFieldType =
  | 'text'
  | 'textarea'
  | 'select'
  | 'tags'
  | 'date'
  | 'link';

export interface TimelineCustomField {
  id: string;
  label: string;
  type: TimelineFieldType;
  placeholder?: string;
  options?: string[];
  showOnCard?: boolean;
}

export interface TimelineItemMeta {
  color?: string;
  side?: 'top' | 'bottom';
  shape?: 'chevron' | 'card';
  x?: number;
  y?: number;
  highlight?: boolean;
  columnId?: string;
  /** Valores de campos personalizados por ID de campo */
  customValues?: Record<string, string>;
}

export interface TimelineConnection {
  id: string;
  from: number;
  to: number;
  style: 'dashed' | 'solid';
  label?: string;
}

export interface TimelineBackupSnapshot {
  id: string;
  label: string;
  createdAt: string;
  items: PlanTuple[];
  itemMetas: TimelineItemMeta[];
  customFields: TimelineCustomField[];
}

export interface TimelineMeta {
  items: TimelineItemMeta[];
  connections: TimelineConnection[];
  columns?: TimelineColumn[];
  customFields?: TimelineCustomField[];
  history?: TimelineBackupSnapshot[];
  hideTip?: boolean;
}

export type StorycardLinkKind =
  | 'historia'
  | 'personaje'
  | 'lugar'
  | 'escena'
  | 'trama'
  | 'dialogo'
  | 'idea'
  | 'investigar';

export interface WritingStorycard {
  id: string;
  /** Nombre de la obra vinculada (elegir historia primero) */
  work: string;
  title: string;
  linkKind: StorycardLinkKind;
  linkTarget?: string;
  /** Qué podría pasar */
  couldHappen: string;
  /** Qué no puede pasar */
  cannotHappen: string;
  notes?: string;
  tags?: string[];
  pinned?: boolean;
  color?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ToolPreferences {
  /** Secciones fijadas/activas en la navegación principal (en orden) */
  activeSections: SectionId[];
  /** Secciones guardadas en el menú "Guardadas / Más herramientas" */
  savedSections: SectionId[];
}

export interface SemanticNodeMeta {
  x?: number;
  y?: number;
  color?: string;
  level?: 'central' | 'branch' | 'detail';
  shape?: 'pill' | 'box' | 'hex';
}

export interface SemanticEdge {
  id: string;
  from: number;
  to: number;
  label?: string;
  style?: 'solid' | 'dashed';
  arrow?: 'none' | 'one' | 'both';
}

export interface SemanticMapMeta {
  nodes: SemanticNodeMeta[];
  edges: SemanticEdge[];
  hideTip?: boolean;
}

export type ProfileBannerPreset =
  | 'obsidian_gold'
  | 'parchment_ink'
  | 'constellation'
  | 'botanical'
  | 'crimson_velvet'
  | 'manhwa_noir'
  | 'sunset_amber'
  | 'minimal_ruled';

export type ProfileAvatarFrame =
  | 'classic'
  | 'double_folio'
  | 'laurel'
  | 'celestial'
  | 'ink_corner'
  | 'minimal';

export type ProfileOrnament =
  | 'none'
  | 'diamond'
  | 'quill'
  | 'stars'
  | 'fleuron'
  | 'wave';

export type ProfileAccent = 'gold' | 'violet' | 'sage' | 'rose' | 'sky';

export type SocialPlatform =
  | 'instagram'
  | 'tiktok'
  | 'x'
  | 'youtube'
  | 'wattpad'
  | 'ao3'
  | 'discord'
  | 'web';

export type SocialLinksMap = Partial<Record<SocialPlatform, string>>;

export interface LocalProfile {
  name: string;
  handle: string;
  bio: string;
  avatar?: string;
  banner?: string;
  bannerPreset?: ProfileBannerPreset;
  avatarFrame?: ProfileAvatarFrame;
  profileOrnament?: ProfileOrnament;
  accentColor?: ProfileAccent;
  profileTitle?: string;
  socialLinks?: SocialLinksMap;
}

export type PlaceMapCanvasStyle =
  | 'topographic'
  | 'parchment'
  | 'stellar'
  | 'grid';

export interface PlaceMapPin {
  id: string;
  label: string;
  category: string;
  layer: string;
  /** Coordenada horizontal normalizada (0..100%) */
  x: number;
  /** Coordenada vertical normalizada (0..100%) */
  y: number;
  color: string;
  notes?: string;
  worldRef?: string;
}

export interface PlaceMapRoute {
  id: string;
  fromPinId: string;
  toPinId: string;
  label?: string;
  style?: 'solid' | 'dashed';
  color?: string;
}

export interface PlaceMap {
  id: string;
  name: string;
  work?: string;
  baseStyle: PlaceMapCanvasStyle;
  /** Imagen de mapa subida (data URL comprimida) */
  image?: string;
  pins: PlaceMapPin[];
  routes: PlaceMapRoute[];
}

export interface NantoData {
  p: Project[];
  cur: number;
  ch: number;
  day?: string;
  base?: number;
  days?: string[];
  goal?: number;
  size?: number;
  center?: boolean;
  profile?: LocalProfile;
  timelineMeta?: TimelineMeta;
  semanticMapMeta?: SemanticMapMeta;
  placeMaps?: PlaceMap[];
  /** Storycards contextuales ("qué podría pasar / qué no puede pasar") */
  writingStorycards?: WritingStorycard[];
  /** Preferencias de herramientas activas vs. guardadas */
  toolPrefs?: ToolPreferences;
  x: {
    personajes: CharacterItem[];
    universos: WorldTuple[];
    planificacion: PlanTuple[];
  };
}

export const STORAGE_KEY = 'nanto-datos';
export const THEME_STORAGE_KEY = 'nanto-theme';

export const PROJECT_TYPES = [
  'Novela',
  'Cuento',
  'Guion',
  'Manga / Cómic',
  'Poesía y ensayo',
] as const;

export const NANTO_COLORS = [
  '#D8C56A',
  '#9C8FD6',
  '#7FB8A4',
  '#D98C8C',
  '#8AAFD9',
] as const;

export const PIN_COLORS = [
  '#FFE680',
  '#FFB3C7',
  '#B8E6B0',
  '#B3D4FF',
  '#D9C2FF',
] as const;

export const CHARACTER_ASPECTS = [
  'Nombre',
  'Edad',
  'Motivación',
  'Debilidad',
  'Habilidades',
  'Evolución',
  'Obra',
  'Apariencia',
  'Personalidad',
  'Miedo',
  'Secreto',
  'Historia',
  'Relaciones',
] as const;

export const CHARACTER_ROLES = [
  'Protagonista',
  'Coprotagonista',
  'Interés amoroso',
  'Aliado',
  'Rival',
  'Antagonista',
  'Secundario',
  'Otro',
] as const;

export const CHARACTER_ORIGINS = ['Original', 'Canon', 'Mixto'] as const;

export const CHARACTER_PRONOUNS = [
  'Ella',
  'Él',
  'Elle',
  'Personalizado',
] as const;

export const RELATION_TYPES = [
  'Aliados',
  'Rivales',
  'Familia',
  'Es padre o madre de',
  'Romance',
  'Está en',
] as const;

export const WORLD_FOLDERS = [
  'Conexiones',
  'Personajes',
  'Glosario',
  'Lugares',
  'Grupos',
  'Poderes y reglas',
  'Eventos',
  'Especies',
  'Objetos',
  'Documentos',
] as const;

export const CHAPTER_STATUSES = [
  'Idea',
  'Borrador',
  'En revisión',
  'Terminado',
] as const;

export const PROJECT_STATUSES = [
  'En progreso',
  'Terminada',
  'Archivada',
] as const;

export const GOAL_PRESETS = [250, 500, 1000, 2000] as const;

export const MAP_PIN_CATEGORIES = [
  'Ciudad',
  'Fortaleza',
  'Naturaleza',
  'Ruina',
  'Puerto',
  'Santuario',
  'Evento',
  'Otro',
] as const;

export const MAP_LAYERS = [
  'Geografía',
  'Política',
  'Trama',
  'Secretos',
] as const;

export const STORYCARD_LINK_KINDS: ReadonlyArray<{
  id: StorycardLinkKind;
  label: string;
  placeholder: string;
}> = [
  { id: 'historia', label: 'Historia', placeholder: 'Arco o tema general…' },
  { id: 'personaje', label: 'Personaje', placeholder: 'Nombre del personaje…' },
  { id: 'lugar', label: 'Lugar', placeholder: 'Ciudad, sala o escenario…' },
  { id: 'escena', label: 'Escena', placeholder: 'Capítulo o escena…' },
  { id: 'trama', label: 'Trama', placeholder: 'Subtrama o conflicto…' },
  { id: 'dialogo', label: 'Diálogo', placeholder: 'Hablantes o réplica clave…' },
  { id: 'idea', label: 'Idea', placeholder: 'Concepto o giro…' },
  { id: 'investigar', label: 'Investigar', placeholder: 'Tema o dato a verificar…' },
];

export const TIMELINE_FIELD_PRESETS: ReadonlyArray<
  Omit<TimelineCustomField, 'id'>
> = [
  { label: 'Fecha / era', type: 'date', placeholder: 'Ej. Año 412, Era del Sol', showOnCard: true },
  { label: 'Escena', type: 'text', placeholder: 'Ej. Cap. 3 — Escena 2', showOnCard: true },
  { label: 'Personajes', type: 'tags', placeholder: 'Ej. Elena, Mateo', showOnCard: true },
  { label: 'Lugar', type: 'text', placeholder: 'Ej. Torre de obsidiana', showOnCard: false },
  {
    label: 'Estado',
    type: 'select',
    options: ['Borrador', 'Confirmado', 'En duda', 'Descartado'],
    showOnCard: true,
  },
  { label: 'Referencias', type: 'link', placeholder: 'Capítulo, nota o enlace…', showOnCard: false },
];

export const DEFAULT_ACTIVE_SECTIONS: SectionId[] = [
  'inicio',
  'biblioteca',
  'editor',
  'personajes',
  'universos',
  'planificacion',
  'ia',
  'comunidad',
  'perfil',
  'sugerencias',
  'configuracion',
];

export const LOCKED_SECTIONS: ReadonlyArray<SectionId> = [
  'inicio',
  'configuracion',
];

export const SECTION_LABELS: Record<SectionId, string> = {
  inicio: 'Inicio',
  biblioteca: 'Biblioteca',
  editor: 'Editor',
  ia: 'Centro de IA',
  personajes: 'Personajes',
  universos: 'Universos',
  planificacion: 'Planificación',
  comunidad: 'Comunidad',
  perfil: 'Perfil',
  sugerencias: 'Sugerencias',
  configuracion: 'Configuración',
};
