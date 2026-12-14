import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { ChapterBlock, PlanTuple, Project, SocialLinksMap } from '../types/nanto';
import { countWords } from './nantoUtils';
import { sanitizeSocialLinks } from './socialLinks';

export type PublicationFormat =
  | 'novela'
  | 'manhwa_texto'
  | 'manhwa_imagen'
  | 'cronologia';

export interface PublicProfileDoc {
  uid: string;
  name: string;
  handle: string;
  bio: string;
  avatar?: string;
  banner?: string;
  bannerPreset?: string;
  avatarFrame?: string;
  profileOrnament?: string;
  accentColor?: string;
  profileTitle?: string;
  socialLinks?: SocialLinksMap;
  accountStatus: 'active' | 'archived_old_book';
  worksCount: number;
  totalWords: number;
  lastActiveAtMs: number;
}

export interface TimelineEventSnapshot {
  title: string;
  moment: string;
  details: string;
  work?: string;
}

export interface PublicationDoc {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  title: string;
  chapterTitle?: string;
  category?: string;
  format: PublicationFormat;
  synopsis?: string;
  cover?: string;
  tags?: string;
  contentText?: string;
  blocks?: ChapterBlock[];
  timelineEvents?: TimelineEventSnapshot[];
  wordCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PublicationComment {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorAvatar?: string;
  text: string;
  createdAtMs: number;
  updatedAtMs?: number;
}

export interface SavedPublicationDoc {
  pubId: string;
  title: string;
  authorId?: string;
  authorName?: string;
  format: PublicationFormat;
  cover?: string;
  savedAtMs: number;
}

export interface ChallengeEntry {
  id: string;
  dateKey: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorAvatar?: string;
  title: string;
  text: string;
  wordCount: number;
  createdAtMs: number;
}

export interface ChallengeVote {
  voterId: string;
  entryId: string;
  dateKey: string;
}

export interface RoomDoc {
  id: string;
  hostId: string;
  hostName: string;
  name: string;
  topic?: string;
  description?: string;
  maxMembers: number;
  readingTitle?: string;
  readingChapter?: string;
  readingExcerpt?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RoomMember {
  uid: string;
  name: string;
  handle?: string;
  avatar?: string;
  joinedAtMs: number;
  lastSeenAtMs: number;
}

export interface RoomMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderHandle?: string;
  senderAvatar?: string;
  text: string;
  kind: 'chat' | 'quote' | 'system';
  createdAtMs: number;
}

export interface AuthorIdentity {
  uid: string;
  name: string;
  handle: string;
  avatar?: string;
}

const DAILY_PROMPTS: Array<{ title: string; prompt: string; limitWords: string }> = [
  {
    title: 'La carta sin remitente',
    prompt: 'Tu personaje encuentra una carta escrita con su propia letra, fechada diez años en el futuro.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'El último tren de medianoche',
    prompt: 'Dos desconocidos descubren que ninguno recuerda haber subido al vagón ni cuál es la siguiente estación.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Un objeto prestado',
    prompt: 'Alguien devuelve un objeto que jurabas haber perdido en la infancia, pero ahora tiene una marca nueva.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Silencio en la biblioteca',
    prompt: 'Un libro se abre siempre en la misma página y cambia una sola palabra cada vez que llueve.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'La promesa rota',
    prompt: 'Escribe una conversación donde ambos personajes saben que uno está mintiendo, pero ninguno lo dice en voz alta.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Faro tierra adentro',
    prompt: 'En medio del desierto se enciende un faro antiguo una sola noche al año. Hoy es esa noche.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Memoria en venta',
    prompt: 'Una tienda pequeña compra recuerdos tristes y vende recuerdos felices de desconocidos.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'El mapa incompleto',
    prompt: 'Una ciudad entera desapareció de todos los mapas oficiales, excepto del que dibujó tu abuelo.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Tres minutos antes',
    prompt: 'Narra los últimos tres minutos antes de que empiece una guerra… desde la cocina del palacio.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'La sombra impaciente',
    prompt: 'La sombra del protagonista empieza a moverse medio segundo antes que él.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Llave maestra',
    prompt: 'Heredas una llave de latón con una nota: «No abre puertas, abre habitaciones que ya no existen».',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Testigo accidental',
    prompt: 'Un gato callejero observa el encuentro secreto que cambiará el destino del reino.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Reloj detenido',
    prompt: 'Todos los relojes del pueblo se detuvieron a las 4:17, menos el de la persona que acaba de llegar.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Diálogo bajo la lluvia',
    prompt: 'Cuenta una reconciliación usando casi únicamente diálogo y pequeños gestos.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'El nombre verdadero',
    prompt: 'En este universo regalar tu nombre verdadero te quita un miedo… pero le da un poder al otro.',
    limitWords: '100 – 500 palabras',
  },
  {
    title: 'Mensaje en la radio',
    prompt: 'Sintonizando una frecuencia muerta, alguien lee en voz alta el capítulo que aún no escribes.',
    limitWords: '100 – 500 palabras',
  },
];

const PROFILES_CACHE_KEY = 'nanto_live_profiles_v1';
const PUBS_CACHE_KEY = 'nanto_live_pubs_v1';

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorageJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignorar si excede cuota
  }
}

export function getCachedProfilesMap(): Record<string, PublicProfileDoc> {
  return readStorageJson<Record<string, PublicProfileDoc>>(
    PROFILES_CACHE_KEY,
    {}
  );
}

export function getCachedPublications(): PublicationDoc[] {
  return readStorageJson<PublicationDoc[]>(PUBS_CACHE_KEY, []);
}

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyPrompt(dateKey = getTodayDateKey()) {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return DAILY_PROMPTS[hash % DAILY_PROMPTS.length];
}

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function clamp(v: string | undefined, max: number): string {
  if (!v) return '';
  return v.length > max ? v.slice(0, max) : v;
}

function tsMs(v: unknown): number {
  if (v instanceof Timestamp) return v.toMillis();
  if (
    v &&
    typeof v === 'object' &&
    'toMillis' in v &&
    typeof (v as { toMillis: unknown }).toMillis === 'function'
  ) {
    try {
      return (v as { toMillis: () => number }).toMillis();
    } catch {
      return Date.now();
    }
  }
  return Date.now();
}

function cleanObj<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

function compressDataUrlForCloud(
  dataUrl: string,
  maxChars: number,
  maxDim = 820
): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || dataUrl.length <= maxChars) {
    return Promise.resolve(dataUrl);
  }

  if (typeof document === 'undefined') {
    return Promise.resolve(
      dataUrl.length <= maxChars ? dataUrl : dataUrl.slice(0, maxChars)
    );
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(dataUrl);
    img.onload = () => {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.max(1, Math.round((height * maxDim) / width));
          width = maxDim;
        } else {
          width = Math.max(1, Math.round((width * maxDim) / height));
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let q = 0.72;
      let out = canvas.toDataURL('image/jpeg', q);
      while (out.length > maxChars && q > 0.3) {
        q -= 0.08;
        out = canvas.toDataURL('image/jpeg', q);
      }

      let scale = 0.82;
      while (out.length > maxChars && scale >= 0.4) {
        const w2 = Math.max(1, Math.round(width * scale));
        const h2 = Math.max(1, Math.round(height * scale));
        const c2 = document.createElement('canvas');
        c2.width = w2;
        c2.height = h2;
        const ctx2 = c2.getContext('2d');
        if (!ctx2) break;
        ctx2.fillStyle = '#ffffff';
        ctx2.fillRect(0, 0, w2, h2);
        ctx2.drawImage(img, 0, 0, w2, h2);
        out = c2.toDataURL('image/jpeg', Math.max(0.32, q));
        scale -= 0.14;
      }

      resolve(out);
    };
    img.src = dataUrl;
  });
}

function mapProfileDoc(id: string, pd: Record<string, unknown>): PublicProfileDoc {
  return {
    uid: String(pd.uid || id),
    name: String(pd.name || 'Escritor en NANTO'),
    handle: String(pd.handle || ''),
    bio: String(pd.bio || ''),
    avatar: typeof pd.avatar === 'string' && pd.avatar ? pd.avatar : undefined,
    banner: typeof pd.banner === 'string' && pd.banner ? pd.banner : undefined,
    bannerPreset:
      typeof pd.bannerPreset === 'string' && pd.bannerPreset
        ? pd.bannerPreset
        : undefined,
    avatarFrame:
      typeof pd.avatarFrame === 'string' && pd.avatarFrame
        ? pd.avatarFrame
        : undefined,
    profileOrnament:
      typeof pd.profileOrnament === 'string' && pd.profileOrnament
        ? pd.profileOrnament
        : undefined,
    accentColor:
      typeof pd.accentColor === 'string' && pd.accentColor
        ? pd.accentColor
        : undefined,
    profileTitle:
      typeof pd.profileTitle === 'string' && pd.profileTitle
        ? pd.profileTitle
        : undefined,
    socialLinks: sanitizeSocialLinks(pd.socialLinks),
    accountStatus:
      pd.accountStatus === 'archived_old_book' ? 'archived_old_book' : 'active',
    worksCount: Number(pd.worksCount || 0),
    totalWords: Number(pd.totalWords || 0),
    lastActiveAtMs: tsMs(pd.lastActiveAt || pd.updatedAt),
  };
}

/* ==================== PERFILES PÚBLICOS Y SEGUIDORES ==================== */

export async function savePublicProfile(
  profile: Partial<PublicProfileDoc> & { uid: string }
): Promise<PublicProfileDoc> {
  const existingMap = getCachedProfilesMap();
  const prev = existingMap[profile.uid];
  const merged: PublicProfileDoc = {
    uid: profile.uid,
    name:
      clamp(profile.name ?? prev?.name ?? 'Escritor en NANTO', 60) ||
      'Escritor en NANTO',
    handle: clamp(
      (profile.handle ?? prev?.handle ?? '').replace(/^@+/, ''),
      32
    ),
    bio: clamp(profile.bio ?? prev?.bio ?? '', 500),
    avatar:
      profile.avatar !== undefined
        ? profile.avatar && profile.avatar.length <= 115000
          ? profile.avatar
          : undefined
        : prev?.avatar,
    banner:
      profile.banner !== undefined
        ? profile.banner && profile.banner.length <= 190000
          ? profile.banner
          : undefined
        : prev?.banner,
    bannerPreset: profile.bannerPreset ?? prev?.bannerPreset,
    avatarFrame: profile.avatarFrame ?? prev?.avatarFrame,
    profileOrnament: profile.profileOrnament ?? prev?.profileOrnament,
    accentColor: profile.accentColor ?? prev?.accentColor,
    profileTitle:
      profile.profileTitle !== undefined
        ? clamp(profile.profileTitle, 80)
        : prev?.profileTitle,
    socialLinks:
      profile.socialLinks !== undefined
        ? sanitizeSocialLinks(profile.socialLinks)
        : prev?.socialLinks,
    accountStatus: profile.accountStatus ?? prev?.accountStatus ?? 'active',
    worksCount: Number(profile.worksCount ?? prev?.worksCount ?? 0),
    totalWords: Number(profile.totalWords ?? prev?.totalWords ?? 0),
    lastActiveAtMs: Date.now(),
  };

  existingMap[profile.uid] = merged;
  writeStorageJson(PROFILES_CACHE_KEY, existingMap);

  await setDoc(
    doc(db, 'profiles', profile.uid),
    cleanObj({
      uid: merged.uid,
      name: merged.name,
      handle: merged.handle,
      bio: merged.bio,
      avatar: merged.avatar,
      banner: merged.banner,
      bannerPreset: merged.bannerPreset,
      avatarFrame: merged.avatarFrame,
      profileOrnament: merged.profileOrnament,
      accentColor: merged.accentColor,
      profileTitle: merged.profileTitle,
      socialLinks: merged.socialLinks,
      accountStatus: merged.accountStatus,
      worksCount: merged.worksCount,
      totalWords: merged.totalWords,
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    { merge: true }
  );

  return merged;
}

export function subscribePublicProfiles(
  onUpdate: (
    profiles: PublicProfileDoc[],
    byId: Record<string, PublicProfileDoc>
  ) => void,
  max = 80
): () => void {
  const initialMap = getCachedProfilesMap();
  const initialList = Object.values(initialMap).sort(
    (a, b) => b.lastActiveAtMs - a.lastActiveAtMs
  );
  if (initialList.length > 0) {
    onUpdate(initialList, initialMap);
  }

  return onSnapshot(
    query(collection(db, 'profiles'), limit(max)),
    (snap) => {
      const nextMap: Record<string, PublicProfileDoc> = {
        ...getCachedProfilesMap(),
      };
      snap.docs.forEach((d) => {
        nextMap[d.id] = mapProfileDoc(d.id, d.data());
      });
      writeStorageJson(PROFILES_CACHE_KEY, nextMap);
      const list = Object.values(nextMap).sort(
        (a, b) => b.lastActiveAtMs - a.lastActiveAtMs
      );
      onUpdate(list, nextMap);
    },
    () => {}
  );
}

export function subscribePublicProfile(
  uid: string,
  onUpdate: (profile: PublicProfileDoc | null) => void
): () => void {
  const cached = getCachedProfilesMap()[uid];
  if (cached) {
    onUpdate(cached);
  }

  return onSnapshot(
    doc(db, 'profiles', uid),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(cached || null);
        return;
      }
      const mapped = mapProfileDoc(snap.id, snap.data());
      const map = getCachedProfilesMap();
      map[uid] = mapped;
      writeStorageJson(PROFILES_CACHE_KEY, map);
      onUpdate(mapped);
    },
    () => {}
  );
}

export async function listPublicProfiles(max = 40): Promise<PublicProfileDoc[]> {
  const snap = await getDocs(query(collection(db, 'profiles'), limit(max)));
  const map = getCachedProfilesMap();
  const list = snap.docs
    .map((d) => {
      const mapped = mapProfileDoc(d.id, d.data());
      map[d.id] = mapped;
      return mapped;
    })
    .sort((a, b) => b.lastActiveAtMs - a.lastActiveAtMs);
  writeStorageJson(PROFILES_CACHE_KEY, map);
  return list;
}

export async function getPublicProfile(
  uid: string
): Promise<PublicProfileDoc | null> {
  const snap = await getDoc(doc(db, 'profiles', uid));
  if (!snap.exists()) return getCachedProfilesMap()[uid] || null;
  const mapped = mapProfileDoc(snap.id, snap.data());
  const map = getCachedProfilesMap();
  map[uid] = mapped;
  writeStorageJson(PROFILES_CACHE_KEY, map);
  return mapped;
}

export async function getFollowStats(
  targetUid: string,
  viewerUid?: string
): Promise<{
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
}> {
  const [followersSnap, followingSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, 'follows'),
        where('targetId', '==', targetUid),
        limit(300)
      )
    ),
    getDocs(
      query(
        collection(db, 'follows'),
        where('followerId', '==', targetUid),
        limit(300)
      )
    ),
  ]);
  const isFollowing = Boolean(
    viewerUid &&
      viewerUid !== targetUid &&
      followersSnap.docs.some((d) => d.data().followerId === viewerUid)
  );
  return {
    followersCount: followersSnap.size,
    followingCount: followingSnap.size,
    isFollowing,
  };
}

export async function toggleFollowUser(
  myUid: string,
  targetUid: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  if (!myUid || !targetUid || myUid === targetUid) return false;
  const followId = `${myUid}_${targetUid}`;
  const ref = doc(db, 'follows', followId);
  if (currentlyFollowing) {
    await deleteDoc(ref);
    return false;
  }
  await setDoc(ref, {
    followerId: myUid,
    targetId: targetUid,
    createdAt: serverTimestamp(),
  });
  return true;
}

/* ==================== PUBLICACIONES (COMUNIDAD) ==================== */

function hydratePubWithProfiles(
  pub: PublicationDoc,
  profilesById: Record<string, PublicProfileDoc>
): PublicationDoc {
  const prof = profilesById[pub.authorId];
  if (!prof) return pub;
  return {
    ...pub,
    authorName: prof.name || pub.authorName,
    authorHandle: prof.handle || pub.authorHandle,
    authorAvatar: prof.avatar ?? pub.authorAvatar,
  };
}

export function subscribePublications(
  onUpdate: (pubs: PublicationDoc[]) => void,
  max = 80
): () => void {
  const cachedPubs = getCachedPublications();
  const cachedProfiles = getCachedProfilesMap();
  if (cachedPubs.length > 0) {
    onUpdate(
      cachedPubs.map((p) => hydratePubWithProfiles(p, cachedProfiles))
    );
  }

  let latestRawPubs: PublicationDoc[] = cachedPubs;
  let latestProfiles: Record<string, PublicProfileDoc> = cachedProfiles;

  const emit = () => {
    const hydrated = latestRawPubs
      .map((p) => hydratePubWithProfiles(p, latestProfiles))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    onUpdate(hydrated);
  };

  const unsubProfiles = onSnapshot(
    query(collection(db, 'profiles'), limit(120)),
    (snap) => {
      const nextMap: Record<string, PublicProfileDoc> = { ...latestProfiles };
      snap.docs.forEach((d) => {
        nextMap[d.id] = mapProfileDoc(d.id, d.data());
      });
      latestProfiles = nextMap;
      writeStorageJson(PROFILES_CACHE_KEY, nextMap);
      emit();
    },
    () => {}
  );

  const unsubPubs = onSnapshot(
    query(collection(db, 'publications'), limit(max)),
    (snap) => {
      latestRawPubs = snap.docs
        .map((d) => mapPublicationDoc(d.id, d.data()))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      writeStorageJson(PUBS_CACHE_KEY, latestRawPubs);
      emit();
    },
    () => {}
  );

  return () => {
    unsubProfiles();
    unsubPubs();
  };
}

export async function listPublications(max = 50): Promise<PublicationDoc[]> {
  const snap = await getDocs(query(collection(db, 'publications'), limit(max)));
  const profilesById = getCachedProfilesMap();
  const list = snap.docs
    .map((d) =>
      hydratePubWithProfiles(mapPublicationDoc(d.id, d.data()), profilesById)
    )
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
  writeStorageJson(PUBS_CACHE_KEY, list);
  return list;
}

export async function listPublicationsByAuthor(
  authorId: string,
  max = 40
): Promise<PublicationDoc[]> {
  const snap = await getDocs(
    query(
      collection(db, 'publications'),
      where('authorId', '==', authorId),
      limit(max)
    )
  );
  const profilesById = getCachedProfilesMap();
  return snap.docs
    .map((d) =>
      hydratePubWithProfiles(mapPublicationDoc(d.id, d.data()), profilesById)
    )
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

function mapPublicationDoc(
  id: string,
  d: Record<string, unknown>
): PublicationDoc {
  const fmt = d.format;
  const format: PublicationFormat =
    fmt === 'manhwa_texto' || fmt === 'manhwa_imagen' || fmt === 'cronologia'
      ? fmt
      : 'novela';
  return {
    id,
    authorId: String(d.authorId || ''),
    authorName: String(d.authorName || 'Escritor'),
    authorHandle: String(d.authorHandle || ''),
    authorAvatar:
      typeof d.authorAvatar === 'string' && d.authorAvatar
        ? d.authorAvatar
        : undefined,
    title: String(d.title || 'Sin título'),
    chapterTitle:
      typeof d.chapterTitle === 'string' && d.chapterTitle
        ? d.chapterTitle
        : undefined,
    category:
      typeof d.category === 'string' && d.category ? d.category : undefined,
    format,
    synopsis:
      typeof d.synopsis === 'string' && d.synopsis ? d.synopsis : undefined,
    cover: typeof d.cover === 'string' && d.cover ? d.cover : undefined,
    tags: typeof d.tags === 'string' && d.tags ? d.tags : undefined,
    contentText:
      typeof d.contentText === 'string' ? d.contentText : undefined,
    blocks: Array.isArray(d.blocks) ? (d.blocks as ChapterBlock[]) : undefined,
    timelineEvents: Array.isArray(d.timelineEvents)
      ? (d.timelineEvents as TimelineEventSnapshot[])
      : undefined,
    wordCount: Number(d.wordCount || 0),
    createdAtMs: tsMs(d.createdAt),
    updatedAtMs: tsMs(d.updatedAt),
  };
}

async function sanitizeBlocksForPub(
  rawBlocks: ChapterBlock[],
  includeImages: boolean
): Promise<ChapterBlock[]> {
  const sliced = rawBlocks.slice(0, 120);
  const imageCount = includeImages
    ? sliced.filter((b) => Boolean(b.img)).length
    : 0;

  let imgBudget = 820000;
  const perImageCap =
    imageCount > 0
      ? Math.max(35000, Math.min(220000, Math.floor(imgBudget / imageCount)))
      : 0;

  const out: ChapterBlock[] = [];
  for (const b of sliced) {
    let safeImg: string | undefined;
    if (includeImages && b.img) {
      const targetMax = Math.min(perImageCap, imgBudget);
      if (targetMax > 15000) {
        const compressed = await compressDataUrlForCloud(b.img, targetMax);
        if (compressed.length <= imgBudget) {
          safeImg = compressed;
          imgBudget -= compressed.length;
        }
      }
    }

    out.push(
      cleanObj({
        t: b.t !== undefined ? clamp(b.t, 12000) : undefined,
        w: b.w ? clamp(b.w, 80) : undefined,
        img: safeImg,
        al: b.al,
        ind: b.ind,
        caption: b.caption ? clamp(b.caption, 400) : undefined,
        sfx: b.sfx ? clamp(b.sfx, 100) : undefined,
        panelGap: b.panelGap,
        panelWidth: b.panelWidth,
        bubbles:
          Array.isArray(b.bubbles) && b.bubbles.length > 0
            ? b.bubbles.slice(0, 25).map((bub) =>
                cleanObj({
                  id: clamp(bub.id, 64),
                  text: clamp(bub.text, 400),
                  speaker: bub.speaker ? clamp(bub.speaker, 60) : undefined,
                  x: Math.max(0, Math.min(100, Number(bub.x) || 50)),
                  y: Math.max(0, Math.min(100, Number(bub.y) || 20)),
                  style: bub.style,
                })
              )
            : undefined,
      })
    );
  }
  return out;
}

export async function syncPublicProjectChapters(params: {
  author: AuthorIdentity;
  project: Project;
  chapterIndex: number;
}): Promise<void> {
  const { author, project, chapterIndex } = params;
  if (!author.uid || project.visibility !== 'public') return;

  const chap = project.c[chapterIndex];
  if (!chap) return;

  const snap = await getDocs(
    query(
      collection(db, 'publications'),
      where('authorId', '==', author.uid),
      limit(60)
    )
  );

  const matchingDocs = snap.docs.filter((d) => {
    const data = d.data();
    return String(data.title || '').trim() === String(project.t || '').trim();
  });

  if (matchingDocs.length === 0) return;

  const contentText = clamp(chap.x || '', 110000);
  const wc = countWords(contentText);
  const authorAvatar =
    author.avatar && author.avatar.length <= 115000 ? author.avatar : undefined;

  await Promise.all(
    matchingDocs.map(async (pubSnap) => {
      const existing = pubSnap.data();
      const fmt = existing.format;
      const includeImages = fmt === 'manhwa_imagen';
      const rawBlocks = chap.b?.length ? chap.b : [{ t: chap.x || '' }];
      const safeBlocks = await sanitizeBlocksForPub(rawBlocks, includeImages);

      const shouldUpdateChapter =
        !existing.chapterTitle ||
        String(existing.chapterTitle).trim() === String(chap.t || '').trim() ||
        matchingDocs.length === 1;

      const patch = cleanObj({
        authorName: clamp(author.name || 'Escritor en NANTO', 60) || 'Escritor',
        authorHandle: clamp(author.handle.replace(/^@+/, ''), 32),
        authorAvatar,
        title: clamp(project.t || 'Sin título', 140) || 'Sin título',
        synopsis: clamp((project.s ?? '').trim(), 1200),
        tags: clamp(project.tags || '', 200),
        ...(shouldUpdateChapter
          ? {
              chapterTitle: clamp(chap.t || `Capítulo ${chapterIndex + 1}`, 160),
              contentText,
              blocks: safeBlocks,
              wordCount: wc,
            }
          : {}),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'publications', pubSnap.id), patch);
    })
  );
}

export async function publishChapterToCommunity(params: {
  author: AuthorIdentity;
  project: Project;
  chapterIndex: number;
  format: 'novela' | 'manhwa_texto' | 'manhwa_imagen';
  customSynopsis?: string;
}): Promise<PublicationDoc> {
  const { author, project, chapterIndex, format, customSynopsis } = params;
  const chap = project.c[chapterIndex];
  if (!chap) throw new Error('Capítulo no encontrado.');

  const pubId = makeDocId('pub');
  const rawBlocks = chap.b?.length ? chap.b : [{ t: chap.x || '' }];
  const safeBlocks = await sanitizeBlocksForPub(
    rawBlocks,
    format === 'manhwa_imagen'
  );

  const contentText = clamp(chap.x || '', 110000);
  const wc = countWords(contentText);
  const cover =
    project.cover && project.cover.length <= 190000 ? project.cover : undefined;
  const authorAvatar =
    author.avatar && author.avatar.length <= 115000 ? author.avatar : undefined;

  const payload = cleanObj({
    authorId: author.uid,
    authorName: clamp(author.name || 'Escritor en NANTO', 60) || 'Escritor',
    authorHandle: clamp(author.handle.replace(/^@+/, ''), 32),
    authorAvatar,
    title: clamp(project.t || 'Sin título', 140) || 'Sin título',
    chapterTitle: clamp(chap.t || `Capítulo ${chapterIndex + 1}`, 160),
    category: clamp(project.k || 'Novela', 40),
    format,
    synopsis: clamp((customSynopsis ?? project.s ?? '').trim(), 1200),
    cover,
    tags: clamp(project.tags || '', 200),
    contentText,
    blocks: safeBlocks,
    wordCount: wc,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'publications', pubId), payload);
  return mapPublicationDoc(pubId, {
    ...payload,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
}

export async function publishTimelineToCommunity(params: {
  author: AuthorIdentity;
  title: string;
  synopsis: string;
  events: PlanTuple[];
  workFilter?: string;
}): Promise<PublicationDoc> {
  const { author, title, synopsis, events, workFilter } = params;
  const pubId = makeDocId('pub');
  const filtered = workFilter
    ? events.filter((e) => (e[3] || '').trim() === workFilter.trim())
    : events;
  const snapshot: TimelineEventSnapshot[] = filtered.slice(0, 100).map((e) =>
    cleanObj({
      title: clamp(e[0] || 'Evento', 140),
      moment: clamp(e[1] || '', 80),
      details: clamp(e[2] || '', 800),
      work: e[3] ? clamp(e[3], 100) : undefined,
    })
  );
  const textCombined = snapshot
    .map((e) => `${e.moment ? `[${e.moment}] ` : ''}${e.title}: ${e.details}`)
    .join('\n');
  const authorAvatar =
    author.avatar && author.avatar.length <= 115000 ? author.avatar : undefined;

  const payload = cleanObj({
    authorId: author.uid,
    authorName: clamp(author.name || 'Escritor en NANTO', 60) || 'Escritor',
    authorHandle: clamp(author.handle.replace(/^@+/, ''), 32),
    authorAvatar,
    title: clamp(title.trim() || 'Cronología compartida', 140),
    category: 'Cronología',
    format: 'cronologia' as const,
    synopsis: clamp(synopsis.trim(), 1200),
    contentText: clamp(textCombined, 80000),
    timelineEvents: snapshot,
    wordCount: countWords(textCombined),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'publications', pubId), payload);
  return mapPublicationDoc(pubId, {
    ...payload,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
}

export async function deletePublication(pubId: string): Promise<void> {
  await deleteDoc(doc(db, 'publications', pubId));
  const cached = getCachedPublications().filter((p) => p.id !== pubId);
  writeStorageJson(PUBS_CACHE_KEY, cached);
}

export async function getPublicationLikes(
  pubId: string,
  viewerUid?: string
): Promise<{ count: number; liked: boolean }> {
  const snap = await getDocs(
    query(collection(db, `publications/${pubId}/likes`), limit(300))
  );
  return {
    count: snap.size,
    liked: Boolean(viewerUid && snap.docs.some((d) => d.id === viewerUid)),
  };
}

export async function toggleLikePublication(
  pubId: string,
  uid: string,
  currentlyLiked: boolean
): Promise<boolean> {
  const ref = doc(db, `publications/${pubId}/likes`, uid);
  if (currentlyLiked) {
    await deleteDoc(ref);
    return false;
  }
  await setDoc(ref, { uid, createdAt: serverTimestamp() });
  return true;
}

export async function listComments(
  pubId: string
): Promise<PublicationComment[]> {
  const snap = await getDocs(
    query(collection(db, `publications/${pubId}/comments`), limit(100))
  );
  return snap.docs
    .map((d) => {
      const cd = d.data();
      return {
        id: d.id,
        authorId: String(cd.authorId || ''),
        authorName: String(cd.authorName || 'Escritor'),
        authorHandle:
          typeof cd.authorHandle === 'string' ? cd.authorHandle : undefined,
        authorAvatar:
          typeof cd.authorAvatar === 'string' && cd.authorAvatar
            ? cd.authorAvatar
            : undefined,
        text: String(cd.text || ''),
        createdAtMs: tsMs(cd.createdAt),
        updatedAtMs: cd.updatedAt ? tsMs(cd.updatedAt) : undefined,
      };
    })
    .sort((a, b) => a.createdAtMs - b.createdAtMs);
}

export async function addComment(
  pubId: string,
  author: AuthorIdentity,
  text: string
): Promise<PublicationComment> {
  const commentId = makeDocId('cmt');
  const trimmed = clamp(text.trim(), 1000);
  const authorAvatar =
    author.avatar && author.avatar.length <= 115000 ? author.avatar : undefined;
  const payload = cleanObj({
    authorId: author.uid,
    authorName: clamp(author.name || 'Escritor', 60) || 'Escritor',
    authorHandle: clamp(author.handle.replace(/^@+/, ''), 32),
    authorAvatar,
    text: trimmed,
    createdAt: serverTimestamp(),
  });
  await setDoc(doc(db, `publications/${pubId}/comments`, commentId), payload);
  return {
    id: commentId,
    authorId: author.uid,
    authorName: String(payload.authorName),
    authorHandle: payload.authorHandle ? String(payload.authorHandle) : undefined,
    authorAvatar,
    text: trimmed,
    createdAtMs: Date.now(),
  };
}

export async function updateComment(
  pubId: string,
  commentId: string,
  newText: string
): Promise<PublicationComment> {
  const trimmed = clamp(newText.trim(), 1000);
  if (!trimmed) {
    throw new Error('El comentario no puede estar vacío.');
  }
  const now = Date.now();
  await updateDoc(doc(db, `publications/${pubId}/comments`, commentId), {
    text: trimmed,
    updatedAt: serverTimestamp(),
  });
  return {
    id: commentId,
    authorId: '',
    authorName: '',
    text: trimmed,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function deleteComment(
  pubId: string,
  commentId: string
): Promise<void> {
  await deleteDoc(doc(db, `publications/${pubId}/comments`, commentId));
}

/* ==================== GUARDADOS ==================== */

export async function listSavedPublications(
  uid: string
): Promise<SavedPublicationDoc[]> {
  const snap = await getDocs(
    query(
      collection(db, `users/${uid}/saved`),
      where('ownerId', '==', uid),
      limit(100)
    )
  );
  return snap.docs
    .map((d) => {
      const sd = d.data();
      const fmt = sd.format;
      return {
        pubId: String(sd.pubId || d.id),
        title: String(sd.title || 'Sin título'),
        authorId: typeof sd.authorId === 'string' ? sd.authorId : undefined,
        authorName: typeof sd.authorName === 'string' ? sd.authorName : undefined,
        format: (fmt === 'manhwa_texto' ||
        fmt === 'manhwa_imagen' ||
        fmt === 'cronologia'
          ? fmt
          : 'novela') as PublicationFormat,
        cover: typeof sd.cover === 'string' && sd.cover ? sd.cover : undefined,
        savedAtMs: tsMs(sd.savedAt),
      };
    })
    .sort((a, b) => b.savedAtMs - a.savedAtMs);
}

export async function toggleSavePublication(
  uid: string,
  pub: PublicationDoc,
  currentlySaved: boolean
): Promise<boolean> {
  const ref = doc(db, `users/${uid}/saved`, pub.id);
  if (currentlySaved) {
    await deleteDoc(ref);
    return false;
  }
  await setDoc(
    ref,
    cleanObj({
      ownerId: uid,
      pubId: pub.id,
      title: clamp(pub.title, 140),
      authorId: clamp(pub.authorId, 128),
      authorName: clamp(pub.authorName, 60),
      format: pub.format,
      cover: pub.cover && pub.cover.length <= 190000 ? pub.cover : undefined,
      savedAt: serverTimestamp(),
    })
  );
  return true;
}

/* ==================== RETO DIARIO Y VOTACIÓN ==================== */

export async function listChallengeEntries(
  dateKey: string
): Promise<ChallengeEntry[]> {
  const snap = await getDocs(
    query(collection(db, `challenges/${dateKey}/entries`), limit(100))
  );
  return snap.docs
    .map((d) => {
      const ed = d.data();
      return {
        id: d.id,
        dateKey: String(ed.dateKey || dateKey),
        authorId: String(ed.authorId || ''),
        authorName: String(ed.authorName || 'Escritor'),
        authorHandle:
          typeof ed.authorHandle === 'string' ? ed.authorHandle : undefined,
        authorAvatar:
          typeof ed.authorAvatar === 'string' && ed.authorAvatar
            ? ed.authorAvatar
            : undefined,
        title: String(ed.title || 'Sin título'),
        text: String(ed.text || ''),
        wordCount: Number(ed.wordCount || 0),
        createdAtMs: tsMs(ed.createdAt),
      };
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function listChallengeVotes(
  dateKey: string
): Promise<ChallengeVote[]> {
  const snap = await getDocs(
    query(collection(db, `challenges/${dateKey}/votes`), limit(300))
  );
  return snap.docs.map((d) => {
    const vd = d.data();
    return {
      voterId: String(vd.voterId || d.id),
      entryId: String(vd.entryId || ''),
      dateKey: String(vd.dateKey || dateKey),
    };
  });
}

export async function submitChallengeEntry(params: {
  dateKey: string;
  author: AuthorIdentity;
  title: string;
  text: string;
}): Promise<ChallengeEntry> {
  const { dateKey, author, title, text } = params;
  const trimmedTitle = clamp(title.trim(), 100);
  const trimmedText = clamp(text.trim(), 8000);
  if (trimmedTitle.length < 1 || trimmedText.length < 10) {
    throw new Error('Escribe un título y al menos 10 caracteres de historia.');
  }
  const entryId = makeDocId('ent');
  const wc = Math.max(1, countWords(trimmedText));
  const authorAvatar =
    author.avatar && author.avatar.length <= 115000 ? author.avatar : undefined;

  const payload = cleanObj({
    dateKey,
    authorId: author.uid,
    authorName: clamp(author.name || 'Escritor', 60) || 'Escritor',
    authorHandle: clamp(author.handle.replace(/^@+/, ''), 32),
    authorAvatar,
    title: trimmedTitle,
    text: trimmedText,
    wordCount: wc,
    createdAt: serverTimestamp(),
  });
  await setDoc(doc(db, `challenges/${dateKey}/entries`, entryId), payload);
  return {
    id: entryId,
    dateKey,
    authorId: author.uid,
    authorName: String(payload.authorName),
    authorHandle: payload.authorHandle ? String(payload.authorHandle) : undefined,
    authorAvatar,
    title: trimmedTitle,
    text: trimmedText,
    wordCount: wc,
    createdAtMs: Date.now(),
  };
}

export async function deleteChallengeEntry(
  dateKey: string,
  entryId: string
): Promise<void> {
  await deleteDoc(doc(db, `challenges/${dateKey}/entries`, entryId));
}

export async function castChallengeVote(
  dateKey: string,
  voterId: string,
  entryId: string
): Promise<void> {
  await setDoc(doc(db, `challenges/${dateKey}/votes`, voterId), {
    voterId,
    entryId,
    dateKey,
    createdAt: serverTimestamp(),
  });
}

export async function removeChallengeVote(
  dateKey: string,
  voterId: string
): Promise<void> {
  await deleteDoc(doc(db, `challenges/${dateKey}/votes`, voterId));
}

/* ==================== SALAS (MÁX. 100 PARTICIPANTES) ==================== */

export async function listRooms(max = 40): Promise<RoomDoc[]> {
  const snap = await getDocs(query(collection(db, 'rooms'), limit(max)));
  return snap.docs
    .map((d) => {
      const rd = d.data();
      return {
        id: d.id,
        hostId: String(rd.hostId || ''),
        hostName: String(rd.hostName || 'Anfitrión'),
        name: String(rd.name || 'Sala'),
        topic: typeof rd.topic === 'string' ? rd.topic : undefined,
        description:
          typeof rd.description === 'string' ? rd.description : undefined,
        maxMembers: Math.min(100, Math.max(2, Number(rd.maxMembers || 100))),
        readingTitle:
          typeof rd.readingTitle === 'string' ? rd.readingTitle : undefined,
        readingChapter:
          typeof rd.readingChapter === 'string' ? rd.readingChapter : undefined,
        readingExcerpt:
          typeof rd.readingExcerpt === 'string' ? rd.readingExcerpt : undefined,
        createdAtMs: tsMs(rd.createdAt),
        updatedAtMs: tsMs(rd.updatedAt),
      };
    })
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export async function createRoom(params: {
  host: AuthorIdentity;
  name: string;
  topic?: string;
  description?: string;
  maxMembers?: number;
}): Promise<RoomDoc> {
  const { host, name, topic, description, maxMembers = 100 } = params;
  const trimmedName = clamp(name.trim(), 80);
  if (trimmedName.length < 2) {
    throw new Error('El nombre de la sala debe tener al menos 2 caracteres.');
  }
  const safeMax = Math.min(100, Math.max(2, Math.floor(maxMembers)));
  const roomId = makeDocId('room');
  const payload = cleanObj({
    hostId: host.uid,
    hostName: clamp(host.name || 'Escritor', 60) || 'Escritor',
    name: trimmedName,
    topic: topic?.trim() ? clamp(topic.trim(), 60) : undefined,
    description: description?.trim() ? clamp(description.trim(), 300) : undefined,
    maxMembers: safeMax,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'rooms', roomId), payload);

  const hostAvatar =
    host.avatar && host.avatar.length <= 115000 ? host.avatar : undefined;
  await setDoc(
    doc(db, `rooms/${roomId}/members`, host.uid),
    cleanObj({
      uid: host.uid,
      name: clamp(host.name || 'Escritor', 60) || 'Escritor',
      handle: clamp(host.handle.replace(/^@+/, ''), 32),
      avatar: hostAvatar,
      joinedAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
    })
  );

  const now = Date.now();
  return {
    id: roomId,
    hostId: host.uid,
    hostName: String(payload.hostName),
    name: trimmedName,
    topic: payload.topic ? String(payload.topic) : undefined,
    description: payload.description ? String(payload.description) : undefined,
    maxMembers: safeMax,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function deleteRoom(roomId: string): Promise<void> {
  await deleteDoc(doc(db, 'rooms', roomId));
}

export async function updateRoomReading(
  roomId: string,
  reading: { title: string; chapter: string; excerpt: string }
): Promise<void> {
  await updateDoc(doc(db, 'rooms', roomId), {
    readingTitle: clamp(reading.title, 140),
    readingChapter: clamp(reading.chapter, 140),
    readingExcerpt: clamp(reading.excerpt, 25000),
    updatedAt: serverTimestamp(),
  });
}

export async function joinRoomWithCapacityCheck(
  room: RoomDoc,
  user: AuthorIdentity
): Promise<void> {
  const membersCol = collection(db, `rooms/${room.id}/members`);
  const snap = await getDocs(query(membersCol, limit(101)));
  const alreadyMember = snap.docs.some((d) => d.id === user.uid);
  const cap = Math.min(100, Math.max(2, room.maxMembers || 100));
  if (!alreadyMember && snap.size >= cap) {
    throw new Error(`La sala alcanzó su aforo máximo (${cap} participantes).`);
  }
  const avatar =
    user.avatar && user.avatar.length <= 115000 ? user.avatar : undefined;
  const memberRef = doc(db, `rooms/${room.id}/members`, user.uid);
  if (alreadyMember) {
    await updateDoc(
      memberRef,
      cleanObj({
        name: clamp(user.name || 'Escritor', 60) || 'Escritor',
        handle: clamp(user.handle.replace(/^@+/, ''), 32),
        avatar,
        lastSeenAt: serverTimestamp(),
      })
    );
  } else {
    await setDoc(
      memberRef,
      cleanObj({
        uid: user.uid,
        name: clamp(user.name || 'Escritor', 60) || 'Escritor',
        handle: clamp(user.handle.replace(/^@+/, ''), 32),
        avatar,
        joinedAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
      })
    );
  }
}

export async function leaveRoom(roomId: string, uid: string): Promise<void> {
  await deleteDoc(doc(db, `rooms/${roomId}/members`, uid));
}

export function subscribeRoomMembers(
  roomId: string,
  cb: (members: RoomMember[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, `rooms/${roomId}/members`), limit(100)),
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const md = d.data();
          return {
            uid: String(md.uid || d.id),
            name: String(md.name || 'Escritor'),
            handle: typeof md.handle === 'string' ? md.handle : undefined,
            avatar:
              typeof md.avatar === 'string' && md.avatar ? md.avatar : undefined,
            joinedAtMs: tsMs(md.joinedAt),
            lastSeenAtMs: tsMs(md.lastSeenAt),
          };
        })
        .sort((a, b) => a.joinedAtMs - b.joinedAtMs);
      cb(list);
    },
    () => {}
  );
}

export function subscribeRoomMessages(
  roomId: string,
  cb: (messages: RoomMessage[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, `rooms/${roomId}/messages`), limit(120)),
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const md = d.data();
          const kind: RoomMessage['kind'] =
            md.kind === 'quote' || md.kind === 'system' ? md.kind : 'chat';
          return {
            id: d.id,
            senderId: String(md.senderId || ''),
            senderName: String(md.senderName || 'Escritor'),
            senderHandle:
              typeof md.senderHandle === 'string' ? md.senderHandle : undefined,
            senderAvatar:
              typeof md.senderAvatar === 'string' && md.senderAvatar
                ? md.senderAvatar
                : undefined,
            text: String(md.text || ''),
            kind,
            createdAtMs: tsMs(md.createdAt),
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      cb(list);
    },
    () => {}
  );
}

export async function saveRoomMessage(params: {
  roomId: string;
  msgId?: string;
  sender: AuthorIdentity;
  text: string;
  kind?: 'chat' | 'quote' | 'system';
}): Promise<RoomMessage> {
  const { roomId, sender, text, kind = 'chat' } = params;
  const id = params.msgId || makeDocId('msg');
  const trimmed = clamp(text.trim(), 1500);
  const avatar =
    sender.avatar && sender.avatar.length <= 115000 ? sender.avatar : undefined;
  const payload = cleanObj({
    senderId: sender.uid,
    senderName: clamp(sender.name || 'Escritor', 60) || 'Escritor',
    senderHandle: clamp(sender.handle.replace(/^@+/, ''), 32),
    senderAvatar: avatar,
    text: trimmed,
    kind,
    createdAt: serverTimestamp(),
  });
  await setDoc(doc(db, `rooms/${roomId}/messages`, id), payload);
  return {
    id,
    senderId: sender.uid,
    senderName: String(payload.senderName),
    senderHandle: payload.senderHandle ? String(payload.senderHandle) : undefined,
    senderAvatar: avatar,
    text: trimmed,
    kind,
    createdAtMs: Date.now(),
  };
}

export async function deleteRoomMessage(
  roomId: string,
  msgId: string
): Promise<void> {
  await deleteDoc(doc(db, `rooms/${roomId}/messages`, msgId));
}

/* ============================================================================
 * Listas de seguidores / siguiendo (perfiles reales)
 * ========================================================================== */

export async function listMyFollowingIds(myUid: string): Promise<Set<string>> {
  const snap = await getDocs(
    query(
      collection(db, 'follows'),
      where('followerId', '==', myUid),
      limit(300)
    )
  );
  const ids = new Set<string>();
  snap.docs.forEach((d) => {
    const tid = d.data().targetId;
    if (typeof tid === 'string' && tid) ids.add(tid);
  });
  return ids;
}

export async function listFollowProfiles(
  targetUid: string,
  kind: 'followers' | 'following'
): Promise<PublicProfileDoc[]> {
  const field = kind === 'followers' ? 'targetId' : 'followerId';
  const pickField = kind === 'followers' ? 'followerId' : 'targetId';
  const snap = await getDocs(
    query(collection(db, 'follows'), where(field, '==', targetUid), limit(120))
  );
  const uids = Array.from(
    new Set(
      snap.docs
        .map((d) => String(d.data()[pickField] || ''))
        .filter((id) => id.length > 0)
    )
  ).slice(0, 80);

  if (uids.length === 0) return [];
  const loaded = await Promise.all(
    uids.map(async (uid) => {
      const prof = await getPublicProfile(uid);
      if (prof) return prof;
      return {
        uid,
        name: 'Escritor en NANTO',
        handle: '',
        bio: '',
        accountStatus: 'active' as const,
        worksCount: 0,
        totalWords: 0,
        lastActiveAtMs: 0,
      };
    })
  );
  return loaded;
}

/* ============================================================================
 * Mensajes directos 1 a 1 (Firestore en tiempo real)
 * ========================================================================== */

export interface DirectParticipantMeta {
  name: string;
  handle?: string;
  avatar?: string;
  avatarFrame?: string;
  accentColor?: string;
}

export interface DirectChatDoc {
  id: string;
  participants: string[];
  participantMeta: Record<string, DirectParticipantMeta>;
  lastMessage?: string;
  lastSenderId?: string;
  lastMessageAtMs: number;
  updatedAtMs: number;
}

export interface DirectMessageDoc {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  createdAtMs: number;
}

export function makeDirectChatId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

function cleanParticipantMeta(
  info: DirectParticipantMeta
): Record<string, string> {
  const out: Record<string, string> = {
    name: clamp(info.name || 'Escritor en NANTO', 60) || 'Escritor en NANTO',
  };
  if (info.handle) out.handle = clamp(info.handle.replace(/^@+/, ''), 32);
  if (info.avatar && info.avatar.length <= 115000) out.avatar = info.avatar;
  if (info.avatarFrame) out.avatarFrame = clamp(info.avatarFrame, 30);
  if (info.accentColor) out.accentColor = clamp(info.accentColor, 20);
  return out;
}

export async function ensureDirectChat(
  me: AuthorIdentity & { avatarFrame?: string; accentColor?: string },
  other: {
    uid: string;
    name: string;
    handle?: string;
    avatar?: string;
    avatarFrame?: string;
    accentColor?: string;
  }
): Promise<string> {
  const chatId = makeDirectChatId(me.uid, other.uid);
  const ref = doc(db, 'directChats', chatId);
  const participants = [me.uid, other.uid].sort();
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      participants,
      participantMeta: {
        [me.uid]: cleanParticipantMeta(me),
        [other.uid]: cleanParticipantMeta(other),
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return chatId;
}

export function subscribeMyDirectChats(
  myUid: string,
  onChange: (chats: DirectChatDoc[]) => void
): () => void {
  const q = query(
    collection(db, 'directChats'),
    where('participants', 'array-contains', myUid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: DirectChatDoc[] = snap.docs
        .map((d) => {
          const data = d.data();
          const rawMeta =
            data.participantMeta && typeof data.participantMeta === 'object'
              ? (data.participantMeta as Record<string, Record<string, unknown>>)
              : {};
          const participantMeta: Record<string, DirectParticipantMeta> = {};
          for (const [k, v] of Object.entries(rawMeta)) {
            if (!v || typeof v !== 'object') continue;
            participantMeta[k] = {
              name: String(v.name || 'Escritor en NANTO'),
              handle:
                typeof v.handle === 'string' && v.handle ? v.handle : undefined,
              avatar:
                typeof v.avatar === 'string' && v.avatar ? v.avatar : undefined,
              avatarFrame:
                typeof v.avatarFrame === 'string' && v.avatarFrame
                  ? v.avatarFrame
                  : undefined,
              accentColor:
                typeof v.accentColor === 'string' && v.accentColor
                  ? v.accentColor
                  : undefined,
            };
          }
          const updatedAtMs = tsMs(data.updatedAt || data.createdAt);
          const lastMessageAtMs = tsMs(data.lastMessageAt) || updatedAtMs;
          return {
            id: d.id,
            participants: Array.isArray(data.participants)
              ? data.participants.map(String)
              : [],
            participantMeta,
            lastMessage:
              typeof data.lastMessage === 'string' && data.lastMessage
                ? data.lastMessage
                : undefined,
            lastSenderId:
              typeof data.lastSenderId === 'string' && data.lastSenderId
                ? data.lastSenderId
                : undefined,
            lastMessageAtMs,
            updatedAtMs,
          };
        })
        .sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
      onChange(list);
    },
    () => {}
  );
}

export function subscribeDirectMessages(
  chatId: string,
  onChange: (msgs: DirectMessageDoc[]) => void
): () => void {
  const q = query(collection(db, `directChats/${chatId}/messages`), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: DirectMessageDoc[] = snap.docs
        .map((d) => {
          const m = d.data();
          return {
            id: d.id,
            senderId: String(m.senderId || ''),
            senderName: String(m.senderName || 'Escritor'),
            senderAvatar:
              typeof m.senderAvatar === 'string' && m.senderAvatar
                ? m.senderAvatar
                : undefined,
            text: String(m.text || ''),
            createdAtMs: tsMs(m.createdAt) || Date.now(),
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onChange(list);
    },
    () => {}
  );
}

export async function sendDirectMessage(
  me: AuthorIdentity & { avatarFrame?: string; accentColor?: string },
  other: {
    uid: string;
    name: string;
    handle?: string;
    avatar?: string;
    avatarFrame?: string;
    accentColor?: string;
  },
  text: string
): Promise<string> {
  const trimmed = clamp(text.trim(), 2000);
  if (!trimmed) return makeDirectChatId(me.uid, other.uid);
  const chatId = await ensureDirectChat(me, other);
  const msgId = `dm_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
  const avatar =
    me.avatar && me.avatar.length <= 115000 ? me.avatar : undefined;

  await setDoc(
    doc(db, `directChats/${chatId}/messages`, msgId),
    cleanObj({
      senderId: me.uid,
      senderName: clamp(me.name || 'Escritor', 60) || 'Escritor',
      senderAvatar: avatar,
      text: trimmed,
      createdAt: serverTimestamp(),
    })
  );

  await updateDoc(doc(db, 'directChats', chatId), {
    participantMeta: {
      [me.uid]: cleanParticipantMeta(me),
      [other.uid]: cleanParticipantMeta(other),
    },
    lastMessage: clamp(trimmed, 500),
    lastSenderId: me.uid,
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return chatId;
}

export async function deleteDirectMessage(
  chatId: string,
  msgId: string
): Promise<void> {
  await deleteDoc(doc(db, `directChats/${chatId}/messages`, msgId));
}
