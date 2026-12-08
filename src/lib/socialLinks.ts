import { SocialLinksMap, SocialPlatform } from '../types/nanto';

export interface SocialPlatformMeta {
  id: SocialPlatform;
  label: string;
  placeholder: string;
  baseUrl?: string;
  shortTag: string;
}

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    placeholder: '@usuario o enlace',
    baseUrl: 'https://instagram.com/',
    shortTag: 'IG',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    placeholder: '@usuario o enlace',
    baseUrl: 'https://www.tiktok.com/@',
    shortTag: 'TT',
  },
  {
    id: 'x',
    label: 'X / Twitter',
    placeholder: '@usuario o enlace',
    baseUrl: 'https://x.com/',
    shortTag: 'X',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    placeholder: '@canal o enlace',
    baseUrl: 'https://www.youtube.com/@',
    shortTag: 'YT',
  },
  {
    id: 'wattpad',
    label: 'Wattpad',
    placeholder: '@usuario o enlace',
    baseUrl: 'https://www.wattpad.com/user/',
    shortTag: 'WP',
  },
  {
    id: 'ao3',
    label: 'AO3',
    placeholder: 'usuario o enlace',
    baseUrl: 'https://archiveofourown.org/users/',
    shortTag: 'AO3',
  },
  {
    id: 'discord',
    label: 'Discord',
    placeholder: 'enlace de invitación o usuario',
    shortTag: 'DC',
  },
  {
    id: 'web',
    label: 'Sitio web / Blog',
    placeholder: 'https://tusitio.com',
    shortTag: 'WEB',
  },
];

const VALID_PLATFORMS = new Set<string>(SOCIAL_PLATFORMS.map((p) => p.id));

/**
 * Normaliza un enlace o @usuario a una URL segura https:// o null si no es válida.
 * Bloquea cualquier esquema peligroso (javascript:, data:, vbscript:, etc.).
 */
export function resolveSafeSocialUrl(
  platform: SocialPlatform,
  raw: string
): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 200) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return null;
  }

  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  // Si parece dominio (ej. discord.gg/abc o miweb.com)
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      return parsed.protocol === 'https:' ? parsed.toString() : null;
    } catch {
      return null;
    }
  }

  const meta = SOCIAL_PLATFORMS.find((p) => p.id === platform);
  if (meta?.baseUrl) {
    const cleanHandle = trimmed.replace(/^@+/, '').replace(/\s+/g, '');
    if (!cleanHandle) return null;
    return `${meta.baseUrl}${encodeURIComponent(cleanHandle)}`;
  }

  return null;
}

/**
 * Devuelve una etiqueta legible (ej. @usuario o dominio) para mostrar en el perfil.
 */
export function formatSocialDisplay(
  platform: SocialPlatform,
  raw: string
): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    if (platform === 'discord' || platform === 'web') return trimmed;
    return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
  }
  try {
    const u = new URL(trimmed);
    const segs = u.pathname.split('/').filter(Boolean);
    if (platform === 'web') {
      return u.hostname.replace(/^www\./i, '');
    }
    const last = segs[segs.length - 1];
    if (last) {
      return last.startsWith('@') ? last : `@${last}`;
    }
    return u.hostname.replace(/^www\./i, '');
  } catch {
    return trimmed.slice(0, 32);
  }
}

/**
 * Limpia un objeto de redes sociales para guardarlo en local o Firestore.
 */
export function sanitizeSocialLinks(
  raw: unknown
): SocialLinksMap | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: SocialLinksMap = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_PLATFORMS.has(k)) continue;
    if (typeof v !== 'string') continue;
    const cleaned = v.trim().slice(0, 180);
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('vbscript:')
    ) {
      continue;
    }
    out[k as SocialPlatform] = cleaned;
    count += 1;
  }
  return count > 0 ? out : undefined;
}
