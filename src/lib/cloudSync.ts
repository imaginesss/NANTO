import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Chapter,
  CharacterItem,
  ConnectionTuple,
  LocalProfile,
  NantoData,
  PlaceMap,
  PlaceMapPin,
  PlaceMapRoute,
  PlanTuple,
  Project,
  SemanticEdge,
  SemanticNodeMeta,
  TimelineBackupSnapshot,
  TimelineColumn,
  TimelineConnection,
  TimelineCustomField,
  TimelineItemMeta,
  ToolPreferences,
  WorldTuple,
  WritingStorycard,
} from '../types/nanto';
import { sanitizeSocialLinks } from './socialLinks';
import {
  allWordCount,
  createEmptyData,
  normalizeNantoData,
  normalizeToolPrefs,
} from './nantoUtils';
import { db, handleFirestoreError, OperationType } from './firebase';

export type AccountArchiveStatus = 'active' | 'archived_old_book';

export const INACTIVITY_ARCHIVE_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface CloudProfileMeta {
  accountStatus: AccountArchiveStatus;
  lastActiveAt: Date | null;
  daysInactive: number;
  autoArchivedNow: boolean;
}

export interface CloudDocInventory {
  hasUserDoc: boolean;
  hasProfileDoc: boolean;
  projectIds: Set<string>;
  chapterIdsByProject: Map<string, Set<string>>;
  characterIds: Set<string>;
  worldIds: Set<string>;
  storycardIds: Set<string>;
  writingCardIds: Set<string>;
  mapIds: Set<string>;
  hashes: Map<string, string>;
}

export function createEmptyInventory(): CloudDocInventory {
  return {
    hasUserDoc: false,
    hasProfileDoc: false,
    projectIds: new Set(),
    chapterIdsByProject: new Map(),
    characterIds: new Set(),
    worldIds: new Set(),
    storycardIds: new Set(),
    writingCardIds: new Set(),
    mapIds: new Set(),
    hashes: new Map(),
  };
}

export interface CloudLoadResult {
  hasCloudData: boolean;
  data: NantoData;
  profileMeta: CloudProfileMeta;
  inventory: CloudDocInventory;
}

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(min, Math.min(max, n));
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function tsToDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    try {
      return (value as { toDate: () => Date }).toDate();
    } catch {
      return null;
    }
  }
  return null;
}

function stableHash(obj: unknown): string {
  return JSON.stringify(obj);
}

function buildUserFields(email: string | null | undefined, data: NantoData) {
  const days = (data.days || [])
    .filter((d): d is string => typeof d === 'string')
    .slice(-400);
  const timelineColumns = (data.timelineMeta?.columns || [])
    .slice(0, 20)
    .map((col) =>
      stripUndefined({
        id: clampStr(col.id, 64),
        title: clampStr(col.title, 80),
        color: col.color ? clampStr(col.color, 20) : undefined,
      })
    );
  const timelineConnections = (data.timelineMeta?.connections || [])
    .slice(0, 150)
    .map((conn) =>
      stripUndefined({
        id: clampStr(conn.id, 64),
        from: clampNum(conn.from, 0, 2000, 0),
        to: clampNum(conn.to, 0, 2000, 0),
        style: conn.style === 'solid' ? 'solid' : 'dashed',
        label: conn.label ? clampStr(conn.label, 120) : undefined,
      })
    );
  const semanticEdges = (data.semanticMapMeta?.edges || [])
    .slice(0, 200)
    .map((edge) =>
      stripUndefined({
        id: clampStr(edge.id, 64),
        from: clampNum(edge.from, 0, 2000, 0),
        to: clampNum(edge.to, 0, 2000, 0),
        label: edge.label ? clampStr(edge.label, 120) : undefined,
        style: edge.style === 'dashed' ? 'dashed' : 'solid',
        arrow:
          edge.arrow === 'none' || edge.arrow === 'both' ? edge.arrow : 'one',
      })
    );

  const timelineCustomFields = (data.timelineMeta?.customFields || [])
    .slice(0, 30)
    .map((f) =>
      stripUndefined({
        id: clampStr(f.id, 64),
        label: clampStr(f.label, 60),
        type:
          f.type === 'textarea' ||
          f.type === 'select' ||
          f.type === 'tags' ||
          f.type === 'date' ||
          f.type === 'link'
            ? f.type
            : 'text',
        placeholder: f.placeholder ? clampStr(f.placeholder, 100) : undefined,
        options: Array.isArray(f.options)
          ? f.options.slice(0, 30).map((o) => clampStr(String(o), 60))
          : undefined,
        showOnCard: Boolean(f.showOnCard),
      })
    );
  const timelineHistory = (data.timelineMeta?.history || [])
    .slice(0, 12)
    .map((snap) =>
      stripUndefined({
        id: clampStr(snap.id, 64),
        label: clampStr(snap.label, 80),
        createdAt: clampStr(snap.createdAt, 40),
        items: (snap.items || []).slice(0, 200).map((t) => ({
          t: clampStr(t[0] ?? '', 120),
          m: clampStr(t[1] ?? '', 60),
          d: clampStr(t[2] ?? '', 400),
          w: clampStr(t[3] ?? '', 80),
        })),
        itemMetas: (snap.itemMetas || []).slice(0, 200).map((im) =>
          stripUndefined({
            color: im.color ? clampStr(im.color, 20) : undefined,
            side: im.side,
            shape: im.shape,
            columnId: im.columnId ? clampStr(im.columnId, 64) : undefined,
            customValues:
              im.customValues && typeof im.customValues === 'object'
                ? Object.fromEntries(
                    Object.entries(im.customValues)
                      .slice(0, 30)
                      .map(([k, v]) => [clampStr(k, 64), clampStr(String(v ?? ''), 300)])
                  )
                : undefined,
          })
        ),
        customFields: (snap.customFields || []).slice(0, 30).map((f) =>
          stripUndefined({
            id: clampStr(f.id, 64),
            label: clampStr(f.label, 60),
            type: f.type,
            placeholder: f.placeholder ? clampStr(f.placeholder, 100) : undefined,
            options: Array.isArray(f.options)
              ? f.options.slice(0, 30).map((o) => clampStr(String(o), 60))
              : undefined,
            showOnCard: Boolean(f.showOnCard),
          })
        ),
      })
    );
  const normPrefs = normalizeToolPrefs(data.toolPrefs);

  return stripUndefined({
    email: email ? clampStr(email, 254) : '',
    goal: clampNum(data.goal, 50, 20000, 500),
    size: clampNum(data.size, 14, 32, 18),
    center: Boolean(data.center),
    day: clampStr(data.day ?? '', 40),
    base: clampNum(data.base, 0, 50000000, 0),
    days,
    timelineColumns,
    timelineConnections,
    timelineCustomFields,
    timelineHistory,
    toolPrefs: {
      activeSections: normPrefs.activeSections.slice(0, 20),
      savedSections: normPrefs.savedSections.slice(0, 20),
    },
    semanticEdges,
    hideTimelineTip: Boolean(data.timelineMeta?.hideTip),
    hideSemanticTip: Boolean(data.semanticMapMeta?.hideTip),
  });
}

function buildProfileEditFields(
  data: NantoData,
  fallbackName?: string | null,
  fallbackAvatar?: string | null
) {
  const p = data.profile;
  const rawAvatar = p?.avatar || fallbackAvatar || '';
  const rawBanner = p?.banner || '';
  return stripUndefined({
    name: clampStr(p?.name || fallbackName || '', 60),
    handle: clampStr((p?.handle || '').replace(/^@+/, ''), 32),
    bio: clampStr(p?.bio || '', 220),
    avatar: rawAvatar.length <= 120000 ? rawAvatar : '',
    banner: rawBanner.length <= 240000 ? rawBanner : '',
    bannerPreset: clampStr(p?.bannerPreset || 'obsidian_gold', 30),
    avatarFrame: clampStr(p?.avatarFrame || 'classic', 30),
    profileOrnament: clampStr(p?.profileOrnament || 'none', 30),
    accentColor: clampStr(p?.accentColor || 'gold', 20),
    profileTitle: clampStr(p?.profileTitle || '', 48),
    socialLinks: sanitizeSocialLinks(p?.socialLinks) || {},
    worksCount: clampNum(data.p.length, 0, 5000, 0),
    totalWords: clampNum(allWordCount(data), 0, 50000000, 0),
  });
}

function buildProjectFields(project: Project, order: number) {
  const rawCover = project.cover || '';
  const links = (project.links || [])
    .slice(0, 400)
    .filter((tuple): tuple is ConnectionTuple => Array.isArray(tuple))
    .map(([from, to, rel]) => ({
      from: clampStr(from ?? '', 120),
      to: clampStr(to ?? '', 120),
      rel: clampStr(rel ?? '', 80),
    }));
  const gl = (project.gl || []).slice(0, 400).map((entry) => ({
    w: clampStr(entry.w ?? '', 120),
    def: clampStr(entry.def ?? '', 2000),
  }));
  const cleanWorld: Record<string, Array<{ n: string; d: string }>> = {};
  if (project.w && typeof project.w === 'object') {
    for (const [folder, list] of Object.entries(project.w)) {
      if (Array.isArray(list)) {
        cleanWorld[clampStr(folder, 60)] = list.slice(0, 200).map((item) => ({
          n: clampStr(item?.n ?? '', 120),
          d: clampStr(item?.d ?? '', 3000),
        }));
      }
    }
  }

  return stripUndefined({
    order: clampNum(order, 0, 5000, 0),
    t: clampStr(project.t || 'Sin título', 120),
    k: clampStr(project.k || 'Novela', 40),
    g: clampStr(project.g || '', 80),
    u: clampStr(project.u || 'Canon', 40),
    f: clampStr(project.f || 'Historia larga', 40),
    mode:
      project.mode === 'manhwa_texto' ||
      project.mode === 'manhwa_imagen' ||
      project.mode === 'texto'
        ? project.mode
        : undefined,
    st: clampStr(project.st || 'En progreso', 30),
    visibility: project.visibility === 'public' ? 'public' : 'private',
    tags: clampStr(project.tags || '', 300),
    cover: rawCover.length <= 200000 ? rawCover : '',
    s: clampStr(project.s || '', 5000),
    n: clampStr(project.n || '', 12000),
    songs: clampStr(project.songs || '', 4000),
    gl,
    links,
    w: cleanWorld,
    adv:
      project.adv && typeof project.adv === 'object'
        ? stripUndefined({
            canonEntries: Array.isArray(project.adv.canonEntries)
              ? project.adv.canonEntries.slice(0, 200).map((ce) =>
                  stripUndefined({
                    id: clampStr(ce.id, 64),
                    title: clampStr(ce.title, 140),
                    category: ce.category,
                    status: ce.status,
                    summary: clampStr(ce.summary || '', 1500),
                    chapterRef: ce.chapterRef
                      ? clampStr(ce.chapterRef, 120)
                      : undefined,
                    notes: ce.notes ? clampStr(ce.notes, 1000) : undefined,
                  })
                )
              : undefined,
            chapterCanon: project.adv.chapterCanon,
            chapterTension: project.adv.chapterTension,
            snapshots: Array.isArray(project.adv.snapshots)
              ? project.adv.snapshots.slice(0, 30).map((sn) =>
                  stripUndefined({
                    id: clampStr(sn.id, 64),
                    chapterIdx: clampNum(sn.chapterIdx, 0, 2000, 0),
                    chapterTitle: clampStr(sn.chapterTitle, 140),
                    label: clampStr(sn.label, 80),
                    text: clampStr(sn.text || '', 25000),
                    wordCount: clampNum(sn.wordCount, 0, 500000, 0),
                    createdAt: clampStr(sn.createdAt || '', 40),
                  })
                )
              : undefined,
            labScratchpad: project.adv.labScratchpad
              ? clampStr(project.adv.labScratchpad, 8000)
              : undefined,
            clues: Array.isArray(project.adv.clues)
              ? project.adv.clues.slice(0, 150).map((cl) =>
                  stripUndefined({
                    id: clampStr(cl.id, 64),
                    title: clampStr(cl.title, 140),
                    kind: cl.kind,
                    status: cl.status,
                    notes: clampStr(cl.notes || '', 1200),
                    plantedChapter: cl.plantedChapter
                      ? clampStr(cl.plantedChapter, 120)
                      : undefined,
                    revealChapter: cl.revealChapter
                      ? clampStr(cl.revealChapter, 120)
                      : undefined,
                    linkedCharacters: Array.isArray(cl.linkedCharacters)
                      ? cl.linkedCharacters
                          .slice(0, 20)
                          .map((n) => clampStr(String(n), 80))
                      : undefined,
                    x: clampNum(cl.x, 0, 2000, 120),
                    y: clampNum(cl.y, 0, 2000, 120),
                    color: clampStr(cl.color || '#D8C56A', 20),
                  })
                )
              : undefined,
            clueLinks: Array.isArray(project.adv.clueLinks)
              ? project.adv.clueLinks.slice(0, 200).map((lk) =>
                  stripUndefined({
                    id: clampStr(lk.id, 64),
                    fromId: clampStr(lk.fromId, 64),
                    toId: clampStr(lk.toId, 64),
                    label: lk.label ? clampStr(lk.label, 80) : undefined,
                    style: lk.style === 'dashed' ? 'dashed' : 'solid',
                    color: lk.color ? clampStr(lk.color, 20) : undefined,
                  })
                )
              : undefined,
          })
        : undefined,
  });
}

function buildChapterFields(chapter: Chapter, order: number) {
  const blocks = (chapter.b || []).slice(0, 800).map((blk) =>
    stripUndefined({
      t: blk.t !== undefined ? clampStr(blk.t, 40000) : undefined,
      w: blk.w !== undefined ? clampStr(blk.w, 80) : undefined,
      img:
        blk.img !== undefined && blk.img.length <= 150000 ? blk.img : undefined,
      al: blk.al,
      ind: blk.ind,
      bubbles:
        Array.isArray(blk.bubbles) && blk.bubbles.length > 0
          ? blk.bubbles.slice(0, 40).map((bub) =>
              stripUndefined({
                id: clampStr(bub.id || '', 64),
                text: clampStr(bub.text || '', 600),
                speaker: bub.speaker ? clampStr(bub.speaker, 80) : undefined,
                x: clampNum(bub.x, 0, 100, 50),
                y: clampNum(bub.y, 0, 100, 20),
                style:
                  bub.style === 'thought' ||
                  bub.style === 'shout' ||
                  bub.style === 'narration' ||
                  bub.style === 'sfx'
                    ? bub.style
                    : 'speech',
                color: bub.color ? clampStr(bub.color, 20) : undefined,
              })
            )
          : undefined,
      caption: blk.caption ? clampStr(blk.caption, 600) : undefined,
      sfx: blk.sfx ? clampStr(blk.sfx, 120) : undefined,
      panelGap:
        blk.panelGap === 'tight' ||
        blk.panelGap === 'normal' ||
        blk.panelGap === 'dramatic'
          ? blk.panelGap
          : undefined,
      panelWidth:
        blk.panelWidth === 'full' || blk.panelWidth === 'inset'
          ? blk.panelWidth
          : undefined,
      artId: blk.artId ? clampStr(blk.artId, 80) : undefined,
    })
  );
  const pins = (chapter.pins || []).slice(0, 100).map((pin) =>
    stripUndefined({
      x: clampNum(pin.x, 0, 5000, 0),
      y: clampNum(pin.y, 0, 5000, 0),
      c: clampStr(pin.c || '#FFE680', 20),
      t: clampStr(pin.t || '', 2000),
      min: Boolean(pin.min),
    })
  );

  return stripUndefined({
    order: clampNum(order, 0, 2000, 0),
    t: clampStr(chapter.t || 'Capítulo', 160),
    x: clampStr(chapter.x || '', 350000),
    b: blocks,
    pins,
    act: clampStr(chapter.act || '', 80),
    s: clampStr(chapter.s || 'Borrador', 30),
    mode:
      chapter.mode === 'texto' ||
      chapter.mode === 'manhwa_texto' ||
      chapter.mode === 'manhwa_imagen'
        ? chapter.mode
        : undefined,
    n: clampStr(chapter.n || '', 12000),
    e: clampStr(chapter.e || '', 8000),
  });
}

function buildCharacterFields(char: CharacterItem, order: number) {
  const on = (char.on || [])
    .filter((k): k is string => typeof k === 'string')
    .slice(0, 60)
    .map((k) => clampStr(k, 80));
  const v: Record<string, string> = {};
  if (char.v && typeof char.v === 'object') {
    for (const [k, val] of Object.entries(char.v).slice(0, 80)) {
      v[clampStr(k, 80)] = clampStr(val ?? '', 4000);
    }
  }
  const rawImg = char.img || '';
  return stripUndefined({
    order: clampNum(order, 0, 2000, 0),
    on,
    v,
    rol: clampStr(char.rol || '', 40),
    origen: clampStr(char.origen || '', 30),
    color: clampStr(char.color || '', 20),
    pron: clampStr(char.pron || '', 30),
    img: rawImg.length <= 150000 ? rawImg : '',
  });
}

function buildWorldFields(
  tuple: WorldTuple,
  meta: SemanticNodeMeta | undefined,
  order: number
) {
  return stripUndefined({
    order: clampNum(order, 0, 2000, 0),
    name: clampStr(tuple[0] || '', 120),
    kind: clampStr(tuple[1] || '', 80),
    description: clampStr(tuple[2] || '', 6000),
    work: clampStr(tuple[3] || '', 120),
    meta: stripUndefined({
      x: typeof meta?.x === 'number' ? meta.x : undefined,
      y: typeof meta?.y === 'number' ? meta.y : undefined,
      color: meta?.color ? clampStr(meta.color, 20) : undefined,
      level: meta?.level,
      shape: meta?.shape,
    }),
  });
}

function buildStorycardFields(
  tuple: PlanTuple,
  meta: TimelineItemMeta | undefined,
  order: number
) {
  const cleanCustomValues: Record<string, string> = {};
  if (meta?.customValues && typeof meta.customValues === 'object') {
    for (const [k, v] of Object.entries(meta.customValues).slice(0, 30)) {
      const ck = clampStr(k, 64);
      if (ck) cleanCustomValues[ck] = clampStr(String(v ?? ''), 1500);
    }
  }
  return stripUndefined({
    order: clampNum(order, 0, 2000, 0),
    title: clampStr(tuple[0] || '', 160),
    moment: clampStr(tuple[1] || '', 80),
    details: clampStr(tuple[2] || '', 4000),
    work: clampStr(tuple[3] || '', 120),
    meta: stripUndefined({
      color: meta?.color ? clampStr(meta.color, 20) : undefined,
      side: meta?.side,
      shape: meta?.shape,
      x: typeof meta?.x === 'number' ? meta.x : undefined,
      y: typeof meta?.y === 'number' ? meta.y : undefined,
      highlight: meta?.highlight,
      columnId: meta?.columnId ? clampStr(meta.columnId, 64) : undefined,
      customValues:
        Object.keys(cleanCustomValues).length > 0 ? cleanCustomValues : undefined,
    }),
  });
}

function buildWritingCardFields(card: WritingStorycard, order: number) {
  const tags = Array.isArray(card.tags)
    ? card.tags
        .map((t) => clampStr(String(t).trim(), 32))
        .filter(Boolean)
        .slice(0, 12)
    : [];
  return stripUndefined({
    order: clampNum(order, 0, 2000, 0),
    work: clampStr(card.work || '', 120),
    title: clampStr(card.title || 'Sin título', 140),
    linkKind: card.linkKind,
    linkTarget: card.linkTarget ? clampStr(card.linkTarget, 120) : '',
    couldHappen: clampStr(card.couldHappen || '', 3000),
    cannotHappen: clampStr(card.cannotHappen || '', 3000),
    notes: card.notes ? clampStr(card.notes, 2000) : '',
    tags,
    pinned: Boolean(card.pinned),
    color: card.color ? clampStr(card.color, 20) : '#D8C56A',
  });
}

function buildPlaceMapFields(mapItem: PlaceMap, order: number) {
  const rawImg = mapItem.image || '';
  const pins = (mapItem.pins || []).slice(0, 200).map((pin) =>
    stripUndefined({
      id: clampStr(pin.id || 'pin', 64),
      label: clampStr(pin.label || 'Lugar', 80),
      category: clampStr(pin.category || 'Ciudad', 40),
      layer: clampStr(pin.layer || 'Geografía', 40),
      x: clampNum(pin.x, 0, 100, 50),
      y: clampNum(pin.y, 0, 100, 50),
      color: clampStr(pin.color || '#D8C56A', 20),
      notes: pin.notes ? clampStr(pin.notes, 1000) : undefined,
      worldRef: pin.worldRef ? clampStr(pin.worldRef, 120) : undefined,
    })
  );
  const routes = (mapItem.routes || []).slice(0, 200).map((rt) =>
    stripUndefined({
      id: clampStr(rt.id || 'rt', 64),
      fromPinId: clampStr(rt.fromPinId || '', 64),
      toPinId: clampStr(rt.toPinId || '', 64),
      label: rt.label ? clampStr(rt.label, 80) : undefined,
      style: rt.style === 'solid' ? 'solid' : 'dashed',
      color: rt.color ? clampStr(rt.color, 20) : undefined,
    })
  );
  return stripUndefined({
    order: clampNum(order, 0, 200, 0),
    name: clampStr(mapItem.name || `Mapa ${order + 1}`, 120),
    work: clampStr(mapItem.work || '', 120),
    baseStyle:
      mapItem.baseStyle === 'parchment' ||
      mapItem.baseStyle === 'stellar' ||
      mapItem.baseStyle === 'grid'
        ? mapItem.baseStyle
        : 'topographic',
    image: rawImg.length <= 350000 ? rawImg : '',
    pins,
    routes,
  });
}

export async function setAccountArchiveStatus(
  uid: string,
  status: AccountArchiveStatus
): Promise<void> {
  const profilePath = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      accountStatus: status,
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }
}

export async function loadCloudData(uid: string): Promise<CloudLoadResult> {
  const inventory = createEmptyInventory();
  const userPath = `users/${uid}`;
  const profilePath = `profiles/${uid}`;

  let userSnap;
  let profileSnap;
  try {
    [userSnap, profileSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'profiles', uid)),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  inventory.hasUserDoc = userSnap.exists();
  inventory.hasProfileDoc = profileSnap.exists();

  let accountStatus: AccountArchiveStatus = 'active';
  let lastActiveAt: Date | null = null;
  let daysInactive = 0;
  let autoArchivedNow = false;

  const profileData = profileSnap.exists() ? profileSnap.data() : null;
  if (profileData) {
    accountStatus =
      profileData.accountStatus === 'archived_old_book'
        ? 'archived_old_book'
        : 'active';
    lastActiveAt = tsToDate(profileData.lastActiveAt);
    if (lastActiveAt) {
      daysInactive = Math.max(
        0,
        Math.floor((Date.now() - lastActiveAt.getTime()) / MS_PER_DAY)
      );
      if (daysInactive > INACTIVITY_ARCHIVE_DAYS && accountStatus === 'active') {
        accountStatus = 'archived_old_book';
        autoArchivedNow = true;
        try {
          await updateDoc(doc(db, 'profiles', uid), {
            accountStatus: 'archived_old_book',
            lastActiveAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, profilePath);
        }
      }
    }
  }

  const projectsPath = `users/${uid}/projects`;
  const charactersPath = `users/${uid}/characters`;
  const worldsPath = `users/${uid}/worlds`;
  const storycardsPath = `users/${uid}/storycards`;
  const writingCardsPath = `users/${uid}/writingCards`;
  const mapsPath = `users/${uid}/maps`;

  let projSnap;
  let charSnap;
  let worldSnap;
  let cardSnap;
  let writingCardSnap;
  let mapSnap;
  try {
    [projSnap, charSnap, worldSnap, cardSnap, writingCardSnap, mapSnap] =
      await Promise.all([
        getDocs(
          query(
            collection(db, projectsPath),
            where('ownerId', '==', uid),
            limit(150)
          )
        ),
        getDocs(
          query(
            collection(db, charactersPath),
            where('ownerId', '==', uid),
            limit(400)
          )
        ),
        getDocs(
          query(
            collection(db, worldsPath),
            where('ownerId', '==', uid),
            limit(400)
          )
        ),
        getDocs(
          query(
            collection(db, storycardsPath),
            where('ownerId', '==', uid),
            limit(500)
          )
        ),
        getDocs(
          query(
            collection(db, writingCardsPath),
            where('ownerId', '==', uid),
            limit(500)
          )
        ),
        getDocs(
          query(
            collection(db, mapsPath),
            where('ownerId', '==', uid),
            limit(80)
          )
        ),
      ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, projectsPath);
  }

  const hasCloudData =
    userSnap.exists() ||
    profileSnap.exists() ||
    !projSnap.empty ||
    !charSnap.empty ||
    !worldSnap.empty ||
    !cardSnap.empty ||
    !writingCardSnap.empty ||
    !mapSnap.empty;

  if (!hasCloudData) {
    return {
      hasCloudData: false,
      data: createEmptyData(),
      profileMeta: {
        accountStatus: 'active',
        lastActiveAt: null,
        daysInactive: 0,
        autoArchivedNow: false,
      },
      inventory,
    };
  }

  const sortedProjects = [...projSnap.docs].sort(
    (a, b) => Number(a.data().order ?? 0) - Number(b.data().order ?? 0)
  );

  const projects: Project[] = [];
  for (const pDoc of sortedProjects) {
    const pd = pDoc.data();
    inventory.projectIds.add(pDoc.id);
    const chPath = `users/${uid}/projects/${pDoc.id}/chapters`;
    let chSnap;
    try {
      chSnap = await getDocs(
        query(
          collection(db, chPath),
          where('ownerId', '==', uid),
          where('projectId', '==', pDoc.id),
          limit(300)
        )
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, chPath);
    }

    const chSet = new Set<string>();
    const sortedChapters = [...chSnap.docs].sort(
      (a, b) => Number(a.data().order ?? 0) - Number(b.data().order ?? 0)
    );
    const chapters: Chapter[] = sortedChapters.map((cDoc, cIdx) => {
      chSet.add(cDoc.id);
      const cd = cDoc.data();
      const ch: Chapter = {
        t: String(cd.t ?? 'Capítulo'),
        x: String(cd.x ?? ''),
        b: Array.isArray(cd.b) ? cd.b : [{ t: String(cd.x ?? '') }],
        pins: Array.isArray(cd.pins) ? cd.pins : [],
        act: typeof cd.act === 'string' && cd.act ? cd.act : undefined,
        s: typeof cd.s === 'string' && cd.s ? cd.s : 'Borrador',
        mode:
          cd.mode === 'texto' ||
          cd.mode === 'manhwa_texto' ||
          cd.mode === 'manhwa_imagen'
            ? cd.mode
            : undefined,
        n: typeof cd.n === 'string' ? cd.n : '',
        e: typeof cd.e === 'string' ? cd.e : '',
      };
      inventory.hashes.set(
        `ch:${pDoc.id}:${cDoc.id}`,
        stableHash(buildChapterFields(ch, cIdx))
      );
      return ch;
    });
    inventory.chapterIdsByProject.set(pDoc.id, chSet);

    const links: ConnectionTuple[] = Array.isArray(pd.links)
      ? pd.links.map((item: { from?: string; to?: string; rel?: string }) => [
          String(item?.from ?? ''),
          String(item?.to ?? ''),
          String(item?.rel ?? ''),
        ])
      : [];

    const proj: Project = {
      t: String(pd.t ?? 'Sin título'),
      k: String(pd.k ?? 'Novela'),
      g: typeof pd.g === 'string' ? pd.g : '',
      u: typeof pd.u === 'string' ? pd.u : 'Canon',
      f: typeof pd.f === 'string' ? pd.f : 'Historia larga',
      mode:
        pd.mode === 'texto' ||
        pd.mode === 'manhwa_texto' ||
        pd.mode === 'manhwa_imagen'
          ? pd.mode
          : undefined,
      st: typeof pd.st === 'string' ? pd.st : 'En progreso',
      visibility: pd.visibility === 'public' ? 'public' : 'private',
      tags: typeof pd.tags === 'string' ? pd.tags : '',
      cover: typeof pd.cover === 'string' && pd.cover ? pd.cover : undefined,
      s: typeof pd.s === 'string' ? pd.s : '',
      n: typeof pd.n === 'string' ? pd.n : '',
      songs: typeof pd.songs === 'string' ? pd.songs : '',
      c:
        chapters.length > 0
          ? chapters
          : [{ t: 'Capítulo 1', x: '', b: [{ t: '' }], pins: [], s: 'Borrador' }],
      gl: Array.isArray(pd.gl) ? pd.gl : [],
      links,
      w: pd.w && typeof pd.w === 'object' ? pd.w : {},
      adv: pd.adv && typeof pd.adv === 'object' ? pd.adv : undefined,
    };
    inventory.hashes.set(
      `proj:${pDoc.id}`,
      stableHash(buildProjectFields(proj, projects.length))
    );
    projects.push(proj);
  }

  const sortedChars = [...charSnap.docs].sort(
    (a, b) => Number(a.data().order ?? 0) - Number(b.data().order ?? 0)
  );
  const characters: CharacterItem[] = sortedChars.map((cDoc, idx) => {
    inventory.characterIds.add(cDoc.id);
    const cd = cDoc.data();
    const char: CharacterItem = {
      on: Array.isArray(cd.on) ? cd.on.map(String) : ['Nombre'],
      v: cd.v && typeof cd.v === 'object' ? cd.v : {},
      rol: typeof cd.rol === 'string' && cd.rol ? cd.rol : undefined,
      origen: typeof cd.origen === 'string' && cd.origen ? cd.origen : undefined,
      color: typeof cd.color === 'string' && cd.color ? cd.color : undefined,
      pron: typeof cd.pron === 'string' && cd.pron ? cd.pron : undefined,
      img: typeof cd.img === 'string' && cd.img ? cd.img : undefined,
    };
    inventory.hashes.set(
      `char:${cDoc.id}`,
      stableHash(buildCharacterFields(char, idx))
    );
    return char;
  });

  const sortedWorlds = [...worldSnap.docs].sort(
    (a, b) => Number(a.data().order ?? 0) - Number(b.data().order ?? 0)
  );
  const worlds: WorldTuple[] = [];
  const worldMetas: SemanticNodeMeta[] = [];
  sortedWorlds.forEach((wDoc, idx) => {
    inventory.worldIds.add(wDoc.id);
    const wd = wDoc.data();
    const tuple: WorldTuple = [
      String(wd.name ?? ''),
      String(wd.kind ?? ''),
      String(wd.description ?? ''),
      String(wd.work ?? ''),
    ];
    const meta: SemanticNodeMeta =
      wd.meta && typeof wd.meta === 'object' ? wd.meta : {};
    worlds.push(tuple);
    worldMetas.push(meta);
    inventory.hashes.set(
      `world:${wDoc.id}`,
      stableHash(buildWorldFields(tuple, meta, idx))
    );
  });

  const sortedCards = [...cardSnap.docs].sort(
    (a, b) => Number(a.data().order ?? 0) - Number(b.data().order ?? 0)
  );
  const storycards: PlanTuple[] = [];
  const cardMetas: TimelineItemMeta[] = [];
  sortedCards.forEach((sDoc, idx) => {
    inventory.storycardIds.add(sDoc.id);
    const sd = sDoc.data();
    const tuple: PlanTuple = [
      String(sd.title ?? ''),
      String(sd.moment ?? ''),
      String(sd.details ?? ''),
      String(sd.work ?? ''),
    ];
    const meta: TimelineItemMeta =
      sd.meta && typeof sd.meta === 'object' ? sd.meta : {};
    storycards.push(tuple);
    cardMetas.push(meta);
    inventory.hashes.set(
      `card:${sDoc.id}`,
      stableHash(buildStorycardFields(tuple, meta, idx))
    );
  });

  const sortedWritingCards = [...writingCardSnap.docs].sort(
    (a, b) => Number(a.data().order ?? 0) - Number(b.data().order ?? 0)
  );
  const writingStorycards: WritingStorycard[] = sortedWritingCards.map(
    (wDoc, idx) => {
      inventory.writingCardIds.add(wDoc.id);
      const wd = wDoc.data();
      const createdDate = tsToDate(wd.createdAt);
      const updatedDate = tsToDate(wd.updatedAt);
      const item: WritingStorycard = {
        id: wDoc.id,
        work: String(wd.work ?? ''),
        title: String(wd.title ?? 'Sin título'),
        linkKind: (wd.linkKind as WritingStorycard['linkKind']) || 'idea',
        linkTarget:
          typeof wd.linkTarget === 'string' && wd.linkTarget
            ? wd.linkTarget
            : undefined,
        couldHappen: String(wd.couldHappen ?? ''),
        cannotHappen: String(wd.cannotHappen ?? ''),
        notes: typeof wd.notes === 'string' && wd.notes ? wd.notes : undefined,
        tags: Array.isArray(wd.tags) ? wd.tags.map(String) : undefined,
        pinned: Boolean(wd.pinned),
        color: typeof wd.color === 'string' && wd.color ? wd.color : '#D8C56A',
        createdAt: createdDate
          ? createdDate.toISOString()
          : new Date().toISOString(),
        updatedAt: updatedDate
          ? updatedDate.toISOString()
          : new Date().toISOString(),
      };
      inventory.hashes.set(
        `wcard:${wDoc.id}`,
        stableHash(buildWritingCardFields(item, idx))
      );
      return item;
    }
  );

  const sortedMaps = [...mapSnap.docs].sort(
    (a, b) => Number(a.data().order ?? 0) - Number(b.data().order ?? 0)
  );
  const placeMaps: PlaceMap[] = sortedMaps.map((mDoc, idx) => {
    inventory.mapIds.add(mDoc.id);
    const md = mDoc.data();
    const item: PlaceMap = {
      id: mDoc.id,
      name: String(md.name ?? `Mapa ${idx + 1}`),
      work: typeof md.work === 'string' && md.work ? md.work : undefined,
      baseStyle:
        md.baseStyle === 'parchment' ||
        md.baseStyle === 'stellar' ||
        md.baseStyle === 'grid'
          ? md.baseStyle
          : 'topographic',
      image: typeof md.image === 'string' && md.image ? md.image : undefined,
      pins: Array.isArray(md.pins) ? (md.pins as PlaceMapPin[]) : [],
      routes: Array.isArray(md.routes) ? (md.routes as PlaceMapRoute[]) : [],
    };
    inventory.hashes.set(
      `map:${mDoc.id}`,
      stableHash(buildPlaceMapFields(item, idx))
    );
    return item;
  });

  const ud = userSnap.exists() ? userSnap.data() : {};
  const profile: LocalProfile = {
    name: typeof profileData?.name === 'string' ? profileData.name : '',
    handle: typeof profileData?.handle === 'string' ? profileData.handle : '',
    bio: typeof profileData?.bio === 'string' ? profileData.bio : '',
    avatar:
      typeof profileData?.avatar === 'string' && profileData.avatar
        ? profileData.avatar
        : undefined,
    banner:
      typeof profileData?.banner === 'string' && profileData.banner
        ? profileData.banner
        : undefined,
    bannerPreset:
      typeof profileData?.bannerPreset === 'string' && profileData.bannerPreset
        ? (profileData.bannerPreset as LocalProfile['bannerPreset'])
        : undefined,
    avatarFrame:
      typeof profileData?.avatarFrame === 'string' && profileData.avatarFrame
        ? (profileData.avatarFrame as LocalProfile['avatarFrame'])
        : undefined,
    profileOrnament:
      typeof profileData?.profileOrnament === 'string' &&
      profileData.profileOrnament
        ? (profileData.profileOrnament as LocalProfile['profileOrnament'])
        : undefined,
    accentColor:
      typeof profileData?.accentColor === 'string' && profileData.accentColor
        ? (profileData.accentColor as LocalProfile['accentColor'])
        : undefined,
    profileTitle:
      typeof profileData?.profileTitle === 'string' && profileData.profileTitle
        ? profileData.profileTitle
        : undefined,
    socialLinks: sanitizeSocialLinks(profileData?.socialLinks),
  };

  const reconstructed = normalizeNantoData({
    p: projects,
    cur: 0,
    ch: 0,
    day: typeof ud.day === 'string' ? ud.day : undefined,
    base: typeof ud.base === 'number' ? ud.base : undefined,
    days: Array.isArray(ud.days) ? ud.days : [],
    goal: typeof ud.goal === 'number' ? ud.goal : 500,
    size: typeof ud.size === 'number' ? ud.size : 18,
    center: Boolean(ud.center),
    profile,
    timelineMeta: {
      items: cardMetas,
      connections: Array.isArray(ud.timelineConnections)
        ? (ud.timelineConnections as TimelineConnection[])
        : [],
      columns: Array.isArray(ud.timelineColumns) && ud.timelineColumns.length > 0
        ? (ud.timelineColumns as TimelineColumn[])
        : undefined,
      customFields: Array.isArray(ud.timelineCustomFields)
        ? (ud.timelineCustomFields as TimelineCustomField[])
        : undefined,
      history: Array.isArray(ud.timelineHistory)
        ? (ud.timelineHistory as Array<{
            id?: string;
            label?: string;
            createdAt?: string;
            items?: Array<{ t?: string; m?: string; d?: string; w?: string } | PlanTuple>;
            itemMetas?: TimelineItemMeta[];
            customFields?: TimelineCustomField[];
          }>).map((snap, sIdx): TimelineBackupSnapshot => ({
            id: String(snap?.id || `snap_${sIdx}`),
            label: String(snap?.label || 'Respaldo'),
            createdAt: String(snap?.createdAt || new Date().toISOString()),
            items: Array.isArray(snap?.items)
              ? snap.items.map((it): PlanTuple =>
                  Array.isArray(it)
                    ? [String(it[0] ?? ''), String(it[1] ?? ''), String(it[2] ?? ''), String(it[3] ?? '')]
                    : [String(it?.t ?? ''), String(it?.m ?? ''), String(it?.d ?? ''), String(it?.w ?? '')]
                )
              : [],
            itemMetas: Array.isArray(snap?.itemMetas) ? snap.itemMetas : [],
            customFields: Array.isArray(snap?.customFields) ? snap.customFields : [],
          }))
        : undefined,
      hideTip: Boolean(ud.hideTimelineTip),
    },
    semanticMapMeta: {
      nodes: worldMetas,
      edges: Array.isArray(ud.semanticEdges)
        ? (ud.semanticEdges as SemanticEdge[])
        : [],
      hideTip: Boolean(ud.hideSemanticTip),
    },
    placeMaps,
    writingStorycards,
    toolPrefs:
      ud.toolPrefs && typeof ud.toolPrefs === 'object'
        ? normalizeToolPrefs(ud.toolPrefs as Partial<ToolPreferences>)
        : undefined,
    x: {
      personajes: characters,
      universos: worlds,
      planificacion: storycards,
    },
  });

  inventory.hashes.set(
    'user',
    stableHash(buildUserFields(typeof ud.email === 'string' ? ud.email : '', reconstructed))
  );
  inventory.hashes.set(
    'profile',
    stableHash(buildProfileEditFields(reconstructed))
  );

  return {
    hasCloudData: true,
    data: reconstructed,
    profileMeta: {
      accountStatus,
      lastActiveAt,
      daysInactive,
      autoArchivedNow,
    },
    inventory,
  };
}

export async function syncDataToCloud(params: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  data: NantoData;
  inventory: CloudDocInventory;
  forceAll?: boolean;
}): Promise<{ writes: number }> {
  const { uid, email, displayName, photoURL, data, inventory, forceAll } = params;
  let writes = 0;

  // 1. Documento privado de cuenta (/users/{uid})
  const userFields = buildUserFields(email, data);
  const userHash = stableHash(userFields);
  if (forceAll || !inventory.hasUserDoc || inventory.hashes.get('user') !== userHash) {
    const path = `users/${uid}`;
    try {
      if (!inventory.hasUserDoc) {
        await setDoc(doc(db, 'users', uid), {
          uid,
          ...userFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        inventory.hasUserDoc = true;
      } else {
        await updateDoc(doc(db, 'users', uid), {
          ...userFields,
          updatedAt: serverTimestamp(),
        });
      }
      inventory.hashes.set('user', userHash);
      writes += 1;
    } catch (error) {
      handleFirestoreError(
        error,
        inventory.hasUserDoc ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    }
  }

  // 2. Perfil público (/profiles/{uid}) — sin PII
  const profileFields = buildProfileEditFields(data, displayName, photoURL);
  const profileHash = stableHash(profileFields);
  if (
    forceAll ||
    !inventory.hasProfileDoc ||
    inventory.hashes.get('profile') !== profileHash
  ) {
    const path = `profiles/${uid}`;
    try {
      if (!inventory.hasProfileDoc) {
        await setDoc(doc(db, 'profiles', uid), {
          uid,
          ...profileFields,
          accountStatus: 'active',
          lastActiveAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        inventory.hasProfileDoc = true;
      } else {
        await updateDoc(doc(db, 'profiles', uid), {
          ...profileFields,
          lastActiveAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      inventory.hashes.set('profile', profileHash);
      writes += 1;
    } catch (error) {
      handleFirestoreError(
        error,
        inventory.hasProfileDoc ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    }
  }

  // 3. Obras y capítulos (crear proyecto padre ANTES de sus capítulos)
  const desiredProjectIds = new Set<string>();
  for (let i = 0; i < data.p.length; i += 1) {
    const project = data.p[i];
    const projectId = `proj_${i}`;
    desiredProjectIds.add(projectId);

    const projFields = buildProjectFields(project, i);
    const projHash = stableHash(projFields);
    const projExists = inventory.projectIds.has(projectId);
    const projPath = `users/${uid}/projects/${projectId}`;

    if (forceAll || !projExists || inventory.hashes.get(`proj:${projectId}`) !== projHash) {
      try {
        if (!projExists) {
          await setDoc(doc(db, 'users', uid, 'projects', projectId), {
            ownerId: uid,
            ...projFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          inventory.projectIds.add(projectId);
        } else {
          await updateDoc(doc(db, 'users', uid, 'projects', projectId), {
            ...projFields,
            updatedAt: serverTimestamp(),
          });
        }
        inventory.hashes.set(`proj:${projectId}`, projHash);
        writes += 1;
      } catch (error) {
        handleFirestoreError(
          error,
          projExists ? OperationType.UPDATE : OperationType.CREATE,
          projPath
        );
      }
    }

    const existingChapters =
      inventory.chapterIdsByProject.get(projectId) ?? new Set<string>();
    inventory.chapterIdsByProject.set(projectId, existingChapters);
    const desiredChapterIds = new Set<string>();

    for (let j = 0; j < project.c.length; j += 1) {
      const ch = project.c[j];
      const chapterId = `ch_${j}`;
      desiredChapterIds.add(chapterId);

      const chFields = buildChapterFields(ch, j);
      const chHash = stableHash(chFields);
      const chExists = existingChapters.has(chapterId);
      const chPath = `users/${uid}/projects/${projectId}/chapters/${chapterId}`;

      if (
        forceAll ||
        !chExists ||
        inventory.hashes.get(`ch:${projectId}:${chapterId}`) !== chHash
      ) {
        try {
          if (!chExists) {
            await setDoc(
              doc(db, 'users', uid, 'projects', projectId, 'chapters', chapterId),
              {
                ownerId: uid,
                projectId,
                ...chFields,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }
            );
            existingChapters.add(chapterId);
          } else {
            await updateDoc(
              doc(db, 'users', uid, 'projects', projectId, 'chapters', chapterId),
              {
                ...chFields,
                updatedAt: serverTimestamp(),
              }
            );
          }
          inventory.hashes.set(`ch:${projectId}:${chapterId}`, chHash);
          writes += 1;
        } catch (error) {
          handleFirestoreError(
            error,
            chExists ? OperationType.UPDATE : OperationType.CREATE,
            chPath
          );
        }
      }
    }

    for (const oldChId of [...existingChapters]) {
      if (!desiredChapterIds.has(oldChId)) {
        const chPath = `users/${uid}/projects/${projectId}/chapters/${oldChId}`;
        try {
          await deleteDoc(
            doc(db, 'users', uid, 'projects', projectId, 'chapters', oldChId)
          );
          existingChapters.delete(oldChId);
          inventory.hashes.delete(`ch:${projectId}:${oldChId}`);
          writes += 1;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, chPath);
        }
      }
    }
  }

  // Eliminar proyectos sobrantes (primero sus capítulos para cumplir el Master Gate)
  for (const oldProjId of [...inventory.projectIds]) {
    if (!desiredProjectIds.has(oldProjId)) {
      const oldChapters = inventory.chapterIdsByProject.get(oldProjId);
      if (oldChapters) {
        for (const oldChId of [...oldChapters]) {
          const chPath = `users/${uid}/projects/${oldProjId}/chapters/${oldChId}`;
          try {
            await deleteDoc(
              doc(db, 'users', uid, 'projects', oldProjId, 'chapters', oldChId)
            );
            oldChapters.delete(oldChId);
            inventory.hashes.delete(`ch:${oldProjId}:${oldChId}`);
            writes += 1;
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, chPath);
          }
        }
      }
      const projPath = `users/${uid}/projects/${oldProjId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'projects', oldProjId));
        inventory.projectIds.delete(oldProjId);
        inventory.chapterIdsByProject.delete(oldProjId);
        inventory.hashes.delete(`proj:${oldProjId}`);
        writes += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, projPath);
      }
    }
  }

  // 4. Personajes
  const desiredCharIds = new Set<string>();
  for (let i = 0; i < data.x.personajes.length; i += 1) {
    const charId = `char_${i}`;
    desiredCharIds.add(charId);
    const fields = buildCharacterFields(data.x.personajes[i], i);
    const hash = stableHash(fields);
    const exists = inventory.characterIds.has(charId);
    const path = `users/${uid}/characters/${charId}`;

    if (forceAll || !exists || inventory.hashes.get(`char:${charId}`) !== hash) {
      try {
        if (!exists) {
          await setDoc(doc(db, 'users', uid, 'characters', charId), {
            ownerId: uid,
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          inventory.characterIds.add(charId);
        } else {
          await updateDoc(doc(db, 'users', uid, 'characters', charId), {
            ...fields,
            updatedAt: serverTimestamp(),
          });
        }
        inventory.hashes.set(`char:${charId}`, hash);
        writes += 1;
      } catch (error) {
        handleFirestoreError(
          error,
          exists ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    }
  }
  for (const oldId of [...inventory.characterIds]) {
    if (!desiredCharIds.has(oldId)) {
      const path = `users/${uid}/characters/${oldId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'characters', oldId));
        inventory.characterIds.delete(oldId);
        inventory.hashes.delete(`char:${oldId}`);
        writes += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  }

  // 5. Universos / nodos semánticos
  const desiredWorldIds = new Set<string>();
  for (let i = 0; i < data.x.universos.length; i += 1) {
    const worldId = `world_${i}`;
    desiredWorldIds.add(worldId);
    const fields = buildWorldFields(
      data.x.universos[i],
      data.semanticMapMeta?.nodes?.[i],
      i
    );
    const hash = stableHash(fields);
    const exists = inventory.worldIds.has(worldId);
    const path = `users/${uid}/worlds/${worldId}`;

    if (forceAll || !exists || inventory.hashes.get(`world:${worldId}`) !== hash) {
      try {
        if (!exists) {
          await setDoc(doc(db, 'users', uid, 'worlds', worldId), {
            ownerId: uid,
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          inventory.worldIds.add(worldId);
        } else {
          await updateDoc(doc(db, 'users', uid, 'worlds', worldId), {
            ...fields,
            updatedAt: serverTimestamp(),
          });
        }
        inventory.hashes.set(`world:${worldId}`, hash);
        writes += 1;
      } catch (error) {
        handleFirestoreError(
          error,
          exists ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    }
  }
  for (const oldId of [...inventory.worldIds]) {
    if (!desiredWorldIds.has(oldId)) {
      const path = `users/${uid}/worlds/${oldId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'worlds', oldId));
        inventory.worldIds.delete(oldId);
        inventory.hashes.delete(`world:${oldId}`);
        writes += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  }

  // 6. Storycards / planificación
  const desiredCardIds = new Set<string>();
  for (let i = 0; i < data.x.planificacion.length; i += 1) {
    const cardId = `card_${i}`;
    desiredCardIds.add(cardId);
    const fields = buildStorycardFields(
      data.x.planificacion[i],
      data.timelineMeta?.items?.[i],
      i
    );
    const hash = stableHash(fields);
    const exists = inventory.storycardIds.has(cardId);
    const path = `users/${uid}/storycards/${cardId}`;

    if (forceAll || !exists || inventory.hashes.get(`card:${cardId}`) !== hash) {
      try {
        if (!exists) {
          await setDoc(doc(db, 'users', uid, 'storycards', cardId), {
            ownerId: uid,
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          inventory.storycardIds.add(cardId);
        } else {
          await updateDoc(doc(db, 'users', uid, 'storycards', cardId), {
            ...fields,
            updatedAt: serverTimestamp(),
          });
        }
        inventory.hashes.set(`card:${cardId}`, hash);
        writes += 1;
      } catch (error) {
        handleFirestoreError(
          error,
          exists ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    }
  }
  for (const oldId of [...inventory.storycardIds]) {
    if (!desiredCardIds.has(oldId)) {
      const path = `users/${uid}/storycards/${oldId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'storycards', oldId));
        inventory.storycardIds.delete(oldId);
        inventory.hashes.delete(`card:${oldId}`);
        writes += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  }

  // 7. Mapas interactivos de lugares (/users/{uid}/maps/{mapId})
  const mapsList = data.placeMaps || [];
  const desiredMapIds = new Set<string>();
  for (let i = 0; i < mapsList.length; i += 1) {
    const mapItem = mapsList[i];
    const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(mapItem.id)
      ? mapItem.id
      : `map_${i}`;
    desiredMapIds.add(safeId);
    const fields = buildPlaceMapFields(mapItem, i);
    const hash = stableHash(fields);
    const exists = inventory.mapIds.has(safeId);
    const path = `users/${uid}/maps/${safeId}`;

    if (forceAll || !exists || inventory.hashes.get(`map:${safeId}`) !== hash) {
      try {
        if (!exists) {
          await setDoc(doc(db, 'users', uid, 'maps', safeId), {
            ownerId: uid,
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          inventory.mapIds.add(safeId);
        } else {
          await updateDoc(doc(db, 'users', uid, 'maps', safeId), {
            ...fields,
            updatedAt: serverTimestamp(),
          });
        }
        inventory.hashes.set(`map:${safeId}`, hash);
        writes += 1;
      } catch (error) {
        handleFirestoreError(
          error,
          exists ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    }
  }
  for (const oldId of [...inventory.mapIds]) {
    if (!desiredMapIds.has(oldId)) {
      const path = `users/${uid}/maps/${oldId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'maps', oldId));
        inventory.mapIds.delete(oldId);
        inventory.hashes.delete(`map:${oldId}`);
        writes += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  }

  // 8. Storycards contextuales de escritura (/users/{uid}/writingCards/{cardId})
  const wCards = data.writingStorycards || [];
  const desiredWCardIds = new Set<string>();
  for (let i = 0; i < wCards.length; i += 1) {
    const wc = wCards[i];
    const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(wc.id)
      ? wc.id
      : `wcard_${i}`;
    desiredWCardIds.add(safeId);
    const fields = buildWritingCardFields(wc, i);
    const hash = stableHash(fields);
    const exists = inventory.writingCardIds.has(safeId);
    const path = `users/${uid}/writingCards/${safeId}`;

    if (forceAll || !exists || inventory.hashes.get(`wcard:${safeId}`) !== hash) {
      try {
        if (!exists) {
          await setDoc(doc(db, 'users', uid, 'writingCards', safeId), {
            ownerId: uid,
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          inventory.writingCardIds.add(safeId);
        } else {
          await updateDoc(doc(db, 'users', uid, 'writingCards', safeId), {
            ...fields,
            updatedAt: serverTimestamp(),
          });
        }
        inventory.hashes.set(`wcard:${safeId}`, hash);
        writes += 1;
      } catch (error) {
        handleFirestoreError(
          error,
          exists ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    }
  }
  for (const oldId of [...inventory.writingCardIds]) {
    if (!desiredWCardIds.has(oldId)) {
      const path = `users/${uid}/writingCards/${oldId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'writingCards', oldId));
        inventory.writingCardIds.delete(oldId);
        inventory.hashes.delete(`wcard:${oldId}`);
        writes += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  }

  return { writes };
}
