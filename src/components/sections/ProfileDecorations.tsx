import React from 'react';
import {
  ProfileAccent,
  ProfileAvatarFrame,
  ProfileBannerPreset,
  ProfileOrnament,
} from '../../types/nanto';

export const PROFILE_ACCENTS: Record<
  ProfileAccent,
  {
    label: string;
    hex: string;
    swatchClass: string;
    textClass: string;
    borderClass: string;
  }
> = {
  gold: {
    label: 'Dorado NANTO',
    hex: '#D8C56A',
    swatchClass: 'bg-[#D8C56A]',
    textClass: 'text-[#6C5E0A] dark:text-[#F5E183]',
    borderClass: 'border-[#D8C56A]',
  },
  violet: {
    label: 'Lavanda',
    hex: '#9C8FD6',
    swatchClass: 'bg-[#9C8FD6]',
    textClass: 'text-[#52468A] dark:text-[#C8BFFA]',
    borderClass: 'border-[#9C8FD6]',
  },
  sage: {
    label: 'Salvia',
    hex: '#7FB8A4',
    swatchClass: 'bg-[#7FB8A4]',
    textClass: 'text-[#2D6351] dark:text-[#A4D9C6]',
    borderClass: 'border-[#7FB8A4]',
  },
  rose: {
    label: 'Rosa tinta',
    hex: '#D98C8C',
    swatchClass: 'bg-[#D98C8C]',
    textClass: 'text-[#823838] dark:text-[#F0B4B4]',
    borderClass: 'border-[#D98C8C]',
  },
  sky: {
    label: 'Cielo',
    hex: '#8AAFD9',
    swatchClass: 'bg-[#8AAFD9]',
    textClass: 'text-[#31557D] dark:text-[#B5D3F5]',
    borderClass: 'border-[#8AAFD9]',
  },
};

export const BANNER_PRESETS: Array<{
  id: ProfileBannerPreset;
  label: string;
  bgClass: string;
}> = [
  { id: 'obsidian_gold', label: 'Noche dorada', bgClass: 'bg-[#17161B]' },
  { id: 'parchment_ink', label: 'Pergamino y tinta', bgClass: 'bg-[#EFE8D5]' },
  { id: 'constellation', label: 'Carta estelar', bgClass: 'bg-[#101829]' },
  { id: 'botanical', label: 'Herbario', bgClass: 'bg-[#182621]' },
  { id: 'crimson_velvet', label: 'Terciopelo', bgClass: 'bg-[#291519]' },
  { id: 'manhwa_noir', label: 'Tinta y trama', bgClass: 'bg-[#1B1C22]' },
  { id: 'sunset_amber', label: 'Atardecer ámbar', bgClass: 'bg-[#2C1E14]' },
  { id: 'minimal_ruled', label: 'Cuaderno', bgClass: 'bg-[#F3F0E8] dark:bg-[#1C1D22]' },
];

export const AVATAR_FRAMES: Array<{
  id: ProfileAvatarFrame;
  label: string;
}> = [
  { id: 'classic', label: 'Clásico' },
  { id: 'double_folio', label: 'Filigrana' },
  { id: 'laurel', label: 'Laurel' },
  { id: 'celestial', label: 'Astrolabio' },
  { id: 'ink_corner', label: 'Sello' },
  { id: 'minimal', label: 'Simple' },
];

export const PROFILE_ORNAMENTS: Array<{
  id: ProfileOrnament;
  label: string;
  preview: string;
}> = [
  { id: 'none', label: 'Ninguno', preview: '—' },
  { id: 'diamond', label: 'Rombo', preview: '◇' },
  { id: 'stars', label: 'Estelar', preview: '✦ · ✧' },
  { id: 'fleuron', label: 'Fleurón', preview: '❦' },
  { id: 'quill', label: 'Pluma', preview: '✒' },
  { id: 'wave', label: 'Caligráfico', preview: '〰' },
];

export function resolveBannerPreset(raw?: string): ProfileBannerPreset {
  const found = BANNER_PRESETS.find((b) => b.id === raw);
  return found ? found.id : 'obsidian_gold';
}

export function resolveAvatarFrame(raw?: string): ProfileAvatarFrame {
  const found = AVATAR_FRAMES.find((f) => f.id === raw);
  return found ? found.id : 'classic';
}

export function resolveOrnament(raw?: string): ProfileOrnament {
  const found = PROFILE_ORNAMENTS.find((o) => o.id === raw);
  return found ? found.id : 'none';
}

export function resolveAccent(raw?: string): ProfileAccent {
  if (raw && raw in PROFILE_ACCENTS) return raw as ProfileAccent;
  return 'gold';
}

interface ProfileBannerProps {
  banner?: string;
  preset?: string;
  accent?: string;
  archived?: boolean;
  className?: string;
}

export const ProfileBanner: React.FC<ProfileBannerProps> = ({
  banner,
  preset,
  accent,
  archived = false,
  className = 'h-36 sm:h-44',
}) => {
  const presetId = resolveBannerPreset(preset);
  const accentHex = PROFILE_ACCENTS[resolveAccent(accent)].hex;

  if (banner) {
    return (
      <div
        className={`relative w-full overflow-hidden bg-dark-surface-container ${className}`}
      >
        <img
          src={banner}
          alt="Banner del perfil"
          className={`w-full h-full object-cover ${
            archived ? 'sepia-[0.45] contrast-90' : ''
          }`}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10 pointer-events-none"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${
        archived ? 'sepia-[0.4]' : ''
      } ${className}`}
      aria-hidden="true"
    >
      {presetId === 'obsidian_gold' && (
        <svg
          viewBox="0 0 900 240"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="nantoObsBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#121318" />
              <stop offset="55%" stopColor="#1E1C1A" />
              <stop offset="100%" stopColor="#262115" />
            </linearGradient>
          </defs>
          <rect width="900" height="240" fill="url(#nantoObsBg)" />
          <rect
            x="22"
            y="18"
            width="856"
            height="204"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.28"
            strokeWidth="1"
          />
          <circle
            cx="740"
            cy="120"
            r="140"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <circle
            cx="740"
            cy="120"
            r="96"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.22"
            strokeWidth="0.75"
            strokeDasharray="4 6"
          />
          <circle
            cx="155"
            cy="55"
            r="80"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.1"
            strokeWidth="1"
          />
          <path
            d="M450 28 L458 40 L450 52 L442 40 Z"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.48"
            strokeWidth="1"
          />
          <line
            x1="280"
            y1="40"
            x2="432"
            y2="40"
            stroke={accentHex}
            strokeOpacity="0.22"
          />
          <line
            x1="468"
            y1="40"
            x2="620"
            y2="40"
            stroke={accentHex}
            strokeOpacity="0.22"
          />
        </svg>
      )}

      {presetId === 'parchment_ink' && (
        <svg
          viewBox="0 0 900 240"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="nantoParchBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5EFE0" />
              <stop offset="50%" stopColor="#EDE4CE" />
              <stop offset="100%" stopColor="#E1D4B7" />
            </linearGradient>
          </defs>
          <rect width="900" height="240" fill="url(#nantoParchBg)" />
          <rect
            x="20"
            y="16"
            width="860"
            height="208"
            fill="none"
            stroke="#5A4B2B"
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />
          <rect
            x="27"
            y="23"
            width="846"
            height="194"
            fill="none"
            stroke="#5A4B2B"
            strokeOpacity="0.14"
            strokeWidth="0.75"
          />
          <path
            d="M110 170 Q 290 80 450 130 T 790 78"
            fill="none"
            stroke="#5A4B2B"
            strokeOpacity="0.16"
            strokeWidth="1.5"
          />
          <path
            d="M40 40 L60 40 M40 40 L40 60 M860 40 L840 40 M860 40 L860 60 M40 200 L60 200 M40 200 L40 180 M860 200 L840 200 M860 200 L860 180"
            stroke="#5A4B2B"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
          <circle
            cx="450"
            cy="72"
            r="26"
            fill="none"
            stroke="#6C5E0A"
            strokeOpacity="0.22"
          />
        </svg>
      )}

      {presetId === 'constellation' && (
        <svg
          viewBox="0 0 900 240"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="nantoStarBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0A1020" />
              <stop offset="60%" stopColor="#121C36" />
              <stop offset="100%" stopColor="#1B1933" />
            </linearGradient>
          </defs>
          <rect width="900" height="240" fill="url(#nantoStarBg)" />
          <g stroke={accentHex} strokeOpacity="0.34" strokeWidth="0.9">
            <line x1="92" y1="74" x2="176" y2="52" />
            <line x1="176" y1="52" x2="232" y2="118" />
            <line x1="232" y1="118" x2="318" y2="86" />
            <line x1="590" y1="62" x2="668" y2="96" />
            <line x1="668" y1="96" x2="735" y2="54" />
            <line x1="668" y1="96" x2="712" y2="162" />
            <line x1="712" y1="162" x2="812" y2="132" />
          </g>
          <g fill={accentHex}>
            <circle cx="92" cy="74" r="2.6" />
            <circle cx="176" cy="52" r="3.2" />
            <circle cx="232" cy="118" r="2.2" />
            <circle cx="318" cy="86" r="2.8" />
            <circle cx="590" cy="62" r="2.5" />
            <circle cx="668" cy="96" r="3.4" />
            <circle cx="735" cy="54" r="2.2" />
            <circle cx="712" cy="162" r="2.5" />
            <circle cx="812" cy="132" r="2.8" />
          </g>
          <g fill="#E4DDFF" fillOpacity="0.55">
            <circle cx="48" cy="142" r="1.2" />
            <circle cx="140" cy="175" r="1.4" />
            <circle cx="285" cy="40" r="1.1" />
            <circle cx="388" cy="64" r="1.6" />
            <circle cx="445" cy="36" r="1.2" />
            <circle cx="518" cy="92" r="1.4" />
            <circle cx="628" cy="164" r="1.1" />
            <circle cx="792" cy="42" r="1.5" />
            <circle cx="852" cy="86" r="1.2" />
          </g>
          <circle
            cx="450"
            cy="240"
            r="165"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.14"
            strokeDasharray="3 6"
          />
        </svg>
      )}

      {presetId === 'botanical' && (
        <svg
          viewBox="0 0 900 240"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="nantoBotBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#121F1B" />
              <stop offset="55%" stopColor="#1B2E27" />
              <stop offset="100%" stopColor="#22372E" />
            </linearGradient>
          </defs>
          <rect width="900" height="240" fill="url(#nantoBotBg)" />
          <g
            fill="none"
            stroke="#9BD1BE"
            strokeOpacity="0.3"
            strokeWidth="1.2"
          >
            <path d="M-10 210 Q 120 120 260 155" />
            <path d="M60 165 Q 50 125 88 118 Q 92 150 60 165 Z" />
            <path d="M128 148 Q 134 106 172 110 Q 162 144 128 148 Z" />
            <path d="M190 150 Q 208 116 242 128 Q 222 158 190 150 Z" />
            <path d="M910 35 Q 765 110 645 78" />
            <path d="M832 68 Q 814 104 776 92 Q 798 62 832 68 Z" />
            <path d="M758 84 Q 730 118 696 100 Q 724 72 758 84 Z" />
            <path d="M695 82 Q 664 108 638 88 Q 668 68 695 82 Z" />
          </g>
          <rect
            x="24"
            y="18"
            width="852"
            height="204"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.22"
          />
        </svg>
      )}

      {presetId === 'crimson_velvet' && (
        <svg
          viewBox="0 0 900 240"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="nantoCrimBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#231015" />
              <stop offset="50%" stopColor="#381821" />
              <stop offset="100%" stopColor="#1D0E13" />
            </linearGradient>
          </defs>
          <rect width="900" height="240" fill="url(#nantoCrimBg)" />
          <path
            d="M0 120 Q 225 40 450 120 T 900 120"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <path
            d="M0 136 Q 225 56 450 136 T 900 136"
            fill="none"
            stroke="#E8B4B8"
            strokeOpacity="0.14"
            strokeWidth="0.9"
          />
          <rect
            x="24"
            y="18"
            width="852"
            height="204"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.3"
            strokeWidth="1"
          />
        </svg>
      )}

      {presetId === 'manhwa_noir' && (
        <svg
          viewBox="0 0 900 240"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            <pattern
              id="nantoHatch"
              width="14"
              height="14"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(35)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="14"
                stroke="#E3E2E9"
                strokeOpacity="0.09"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="900" height="240" fill="#14151A" />
          <rect width="900" height="240" fill="url(#nantoHatch)" />
          <polygon points="0,0 270,0 180,240 0,240" fill="#0B0C10" fillOpacity="0.7" />
          <polygon
            points="690,0 900,0 900,240 600,240"
            fill={accentHex}
            fillOpacity="0.11"
          />
          <line
            x1="270"
            y1="0"
            x2="180"
            y2="240"
            stroke={accentHex}
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <line
            x1="690"
            y1="0"
            x2="600"
            y2="240"
            stroke="#E3E2E9"
            strokeOpacity="0.22"
            strokeWidth="1"
          />
        </svg>
      )}

      {presetId === 'sunset_amber' && (
        <svg
          viewBox="0 0 900 240"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="nantoAmbBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#261914" />
              <stop offset="55%" stopColor="#4F2E1E" />
              <stop offset="100%" stopColor="#945B32" />
            </linearGradient>
          </defs>
          <rect width="900" height="240" fill="url(#nantoAmbBg)" />
          <circle cx="450" cy="175" r="78" fill="#F5D98C" fillOpacity="0.28" />
          <circle cx="450" cy="175" r="52" fill="#F5E183" fillOpacity="0.34" />
          <path
            d="M0 198 Q 180 158 340 190 T 680 176 T 900 195 L900 240 L0 240 Z"
            fill="#1D130E"
            fillOpacity="0.65"
          />
        </svg>
      )}

      {presetId === 'minimal_ruled' && (
        <svg
          viewBox="0 0 900 240"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
        >
          <rect
            width="900"
            height="240"
            className="fill-[#F3F0E8] dark:fill-[#1A1B20]"
          />
          {[36, 68, 100, 132, 164, 196].map((y) => (
            <line
              key={y}
              x1="0"
              x2="900"
              y1={y}
              y2={y}
              className="stroke-[#4B4738]/15 dark:stroke-[#CDC6B3]/12"
              strokeWidth="1"
            />
          ))}
          <line
            x1="96"
            x2="96"
            y1="0"
            y2="240"
            stroke={accentHex}
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
        </svg>
      )}
    </div>
  );
};

interface DecoratedAvatarProps {
  src?: string;
  name: string;
  frame?: string;
  accent?: string;
  archived?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const DecoratedAvatar: React.FC<DecoratedAvatarProps> = ({
  src,
  name,
  frame,
  accent,
  archived = false,
  size = 'lg',
}) => {
  const frameId = resolveAvatarFrame(frame);
  const accentHex = PROFILE_ACCENTS[resolveAccent(accent)].hex;
  const initial = (name || 'N').trim().charAt(0).toUpperCase() || 'N';

  const dim =
    size === 'sm'
      ? { box: 'w-12 h-12', img: 'w-10 h-10 text-base' }
      : size === 'md'
        ? { box: 'w-20 h-20', img: 'w-16 h-16 text-2xl' }
        : { box: 'w-28 h-28 sm:w-32 sm:h-32', img: 'w-24 h-24 sm:w-[104px] sm:h-[104px] text-4xl' };

  const borderStyle =
    frameId === 'minimal'
      ? 'border-2 border-light-surface-container-low dark:border-dark-surface-container-low'
      : 'border-[3px] border-light-surface-container-low dark:border-dark-surface-container-low';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${dim.box}`}
    >
      {/* Avatar interior */}
      {src ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          className={`${dim.img} rounded-full object-cover shadow-sm ${borderStyle} ${
            archived ? 'sepia-[0.4]' : ''
          }`}
        />
      ) : (
        <div
          className={`${dim.img} rounded-full bg-accent-gold text-light-on-primary-container font-headline font-semibold flex items-center justify-center shadow-sm ${borderStyle}`}
        >
          {initial}
        </div>
      )}

      {/* Marco SVG decorativo */}
      {frameId === 'classic' && (
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={accentHex}
            strokeWidth="2.5"
            strokeOpacity={archived ? 0.45 : 0.95}
          />
        </svg>
      )}

      {frameId === 'double_folio' && (
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="51"
            fill="none"
            stroke={accentHex}
            strokeWidth="1.6"
          />
          <circle
            cx="60"
            cy="60"
            r="56"
            fill="none"
            stroke={accentHex}
            strokeWidth="1"
            strokeDasharray="3 3"
            strokeOpacity="0.85"
          />
          <polygon points="60,1 63,5 60,9 57,5" fill={accentHex} />
          <polygon points="60,111 63,115 60,119 57,115" fill={accentHex} />
        </svg>
      )}

      {frameId === 'laurel' && (
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="51"
            fill="none"
            stroke={accentHex}
            strokeWidth="1.5"
            strokeOpacity="0.65"
          />
          <g fill={accentHex} fillOpacity="0.92">
            {/* Rama izquierda */}
            <ellipse cx="14" cy="76" rx="5.5" ry="2.6" transform="rotate(42 14 76)" />
            <ellipse cx="10" cy="61" rx="5.5" ry="2.6" transform="rotate(14 10 61)" />
            <ellipse cx="12" cy="46" rx="5.5" ry="2.6" transform="rotate(-14 12 46)" />
            <ellipse cx="20" cy="32" rx="5.2" ry="2.4" transform="rotate(-38 20 32)" />
            <ellipse cx="25" cy="90" rx="5.2" ry="2.4" transform="rotate(62 25 90)" />
            {/* Rama derecha */}
            <ellipse cx="106" cy="76" rx="5.5" ry="2.6" transform="rotate(-42 106 76)" />
            <ellipse cx="110" cy="61" rx="5.5" ry="2.6" transform="rotate(-14 110 61)" />
            <ellipse cx="108" cy="46" rx="5.5" ry="2.6" transform="rotate(14 108 46)" />
            <ellipse cx="100" cy="32" rx="5.2" ry="2.4" transform="rotate(38 100 32)" />
            <ellipse cx="95" cy="90" rx="5.2" ry="2.4" transform="rotate(-62 95 90)" />
          </g>
          <polygon points="60,108 64,113 60,118 56,113" fill={accentHex} />
        </svg>
      )}

      {frameId === 'celestial' && (
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={accentHex}
            strokeWidth="1.5"
          />
          <ellipse
            cx="60"
            cy="60"
            rx="56"
            ry="49"
            fill="none"
            stroke={accentHex}
            strokeWidth="0.9"
            strokeOpacity="0.6"
            transform="rotate(-18 60 60)"
          />
          {/* Estrellas cardinales */}
          <path
            d="M60 1 L61.8 6.2 L67 8 L61.8 9.8 L60 15 L58.2 9.8 L53 8 L58.2 6.2 Z"
            fill={accentHex}
          />
          <circle cx="108" cy="38" r="2.6" fill={accentHex} />
          <circle cx="13" cy="82" r="2.3" fill={accentHex} />
          <circle cx="60" cy="113" r="2.2" fill={accentHex} />
        </svg>
      )}

      {frameId === 'ink_corner' && (
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="53"
            fill="none"
            stroke={accentHex}
            strokeWidth="2.2"
            strokeDasharray="24 9"
            strokeLinecap="round"
          />
          <circle
            cx="60"
            cy="60"
            r="48.5"
            fill="none"
            stroke={accentHex}
            strokeWidth="0.8"
            strokeOpacity="0.6"
          />
        </svg>
      )}
    </div>
  );
};

interface ProfileDividerProps {
  ornament?: string;
  accent?: string;
}

export const ProfileDivider: React.FC<ProfileDividerProps> = ({
  ornament,
  accent,
}) => {
  const id = resolveOrnament(ornament);
  if (id === 'none') return null;
  const accentHex = PROFILE_ACCENTS[resolveAccent(accent)].hex;

  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center gap-3 w-44 my-0.5 select-none"
    >
      <span className="flex-1 h-px bg-light-outline-variant/65 dark:bg-dark-outline-variant/65" />
      {id === 'wave' ? (
        <svg viewBox="0 0 64 14" className="w-12 h-3 shrink-0">
          <path
            d="M2 7 Q 10 1 18 7 T 34 7 T 50 7 T 62 7"
            fill="none"
            stroke={accentHex}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <span
          className={`text-xs leading-none tracking-widest ${
            PROFILE_ACCENTS[resolveAccent(accent)].textClass
          }`}
        >
          {id === 'diamond' && '◇'}
          {id === 'stars' && '✦ · ✧'}
          {id === 'fleuron' && '❦'}
          {id === 'quill' && '✒'}
        </span>
      )}
      <span className="flex-1 h-px bg-light-outline-variant/65 dark:bg-dark-outline-variant/65" />
    </div>
  );
};
