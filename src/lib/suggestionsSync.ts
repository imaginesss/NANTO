import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export type SuggestionCategory =
  | 'mejora'
  | 'funcion'
  | 'error'
  | 'diseno'
  | 'otro';

export type SuggestionStatus =
  | 'nueva'
  | 'en_revision'
  | 'planeada'
  | 'completada'
  | 'descartada';

export interface SuggestionItem {
  id: string;
  authorId?: string;
  authorName?: string;
  authorEmail?: string;
  title?: string;
  message: string;
  category: SuggestionCategory;
  pageContext?: string;
  status: SuggestionStatus;
  adminNote?: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export const OWNER_ADMIN_EMAILS: ReadonlyArray<string> = [
  'coreim389@gmail.com',
  'nantomp4@gmail.com',
];

export const SUGGESTION_CATEGORIES: ReadonlyArray<{
  id: SuggestionCategory;
  label: string;
}> = [
  { id: 'mejora', label: 'Mejora' },
  { id: 'funcion', label: 'Nueva función' },
  { id: 'error', label: 'Error / Bug' },
  { id: 'diseno', label: 'Diseño / UX' },
  { id: 'otro', label: 'Otro' },
];

export const SUGGESTION_STATUSES: ReadonlyArray<{
  id: SuggestionStatus;
  label: string;
}> = [
  { id: 'nueva', label: 'Nueva' },
  { id: 'en_revision', label: 'En revisión' },
  { id: 'planeada', label: 'Planeada' },
  { id: 'completada', label: 'Completada' },
  { id: 'descartada', label: 'Descartada' },
];

export function isSuggestionOwner(email?: string | null): boolean {
  if (!email) return false;
  return OWNER_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

function clampStr(val: string | undefined | null, maxLen: number): string {
  if (!val) return '';
  const trimmed = val.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function toDate(val: unknown): Date | null {
  if (val instanceof Timestamp) return val.toDate();
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: unknown }).toDate === 'function'
  ) {
    try {
      return (val as { toDate: () => Date }).toDate();
    } catch {
      return null;
    }
  }
  return null;
}

export async function submitSuggestion(params: {
  title?: string;
  message: string;
  category: SuggestionCategory;
  pageContext?: string;
  authorId?: string | null;
  authorName?: string | null;
  authorEmail?: string | null;
}): Promise<string> {
  const message = clampStr(params.message, 2000);
  if (message.length < 10) {
    throw new Error('Escribe al menos 10 caracteres en tu sugerencia.');
  }
  const title = clampStr(params.title, 120);
  const pageContext = clampStr(params.pageContext, 60);
  const authorName = clampStr(params.authorName, 60);
  const authorEmail = clampStr(params.authorEmail, 254);
  const id = `sug_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const payload: Record<string, unknown> = {
    message,
    category: params.category,
    status: 'nueva',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (title) payload.title = title;
  if (pageContext) payload.pageContext = pageContext;
  if (authorName) payload.authorName = authorName;
  if (authorEmail) payload.authorEmail = authorEmail;
  if (params.authorId && /^[a-zA-Z0-9_-]{1,128}$/.test(params.authorId)) {
    payload.authorId = params.authorId;
  }

  const docPath = `suggestions/${id}`;
  try {
    await setDoc(doc(db, 'suggestions', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function loadSuggestions(): Promise<SuggestionItem[]> {
  const colPath = 'suggestions';
  try {
    const snap = await getDocs(
      query(
        collection(db, 'suggestions'),
        orderBy('createdAt', 'desc'),
        limit(120)
      )
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: typeof data.authorId === 'string' ? data.authorId : undefined,
        authorName:
          typeof data.authorName === 'string' ? data.authorName : undefined,
        authorEmail:
          typeof data.authorEmail === 'string' ? data.authorEmail : undefined,
        title: typeof data.title === 'string' ? data.title : undefined,
        message: String(data.message ?? ''),
        category: (data.category as SuggestionCategory) || 'otro',
        pageContext:
          typeof data.pageContext === 'string' ? data.pageContext : undefined,
        status: (data.status as SuggestionStatus) || 'nueva',
        adminNote:
          typeof data.adminNote === 'string' ? data.adminNote : undefined,
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function updateSuggestionReview(
  id: string,
  patch: { status: SuggestionStatus; adminNote?: string }
): Promise<void> {
  const docPath = `suggestions/${id}`;
  try {
    await updateDoc(doc(db, 'suggestions', id), {
      status: patch.status,
      adminNote: clampStr(patch.adminNote, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteSuggestionDoc(id: string): Promise<void> {
  const docPath = `suggestions/${id}`;
  try {
    await deleteDoc(doc(db, 'suggestions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
