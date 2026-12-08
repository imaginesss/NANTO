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
  | 'Revisar';

export type ConnectionView = 'Mapa' | 'Árbol' | 'Romance';

export type TextAlign = 'left' | 'center' | 'right' | 'justify';

export interface ChapterBlock {
  t?: string;
  /** Nombre del personaje si es un bloque de diálogo */
  w?: string;
  /** Imagen embebida (data URL comprimida) */
  img?: string;
  al?: TextAlign;
  ind?: boolean;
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

export interface TimelineItemMeta {
  color?: string;
  side?: 'top' | 'bottom';
  shape?: 'chevron' | 'card';
  x?: number;
  y?: number;
  highlight?: boolean;
  columnId?: string;
}

export interface TimelineConnection {
  id: string;
  from: number;
  to: number;
  style: 'dashed' | 'solid';
  label?: string;
}

export interface TimelineMeta {
  items: TimelineItemMeta[];
  connections: TimelineConnection[];
  columns?: TimelineColumn[];
  hideTip?: boolean;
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

export interface LocalProfile {
  name: string;
  handle: string;
  bio: string;
  avatar?: string;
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
  configuracion: 'Configuración',
};
