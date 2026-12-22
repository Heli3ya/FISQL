import { useId } from 'react';

interface FiSQLLogoProps {
  size?: number;
  className?: string;
  showWordmark?: boolean;
  wordmarkClass?: string;
}

export function FiSQLLogo({
  size = 40,
  className = '',
  showWordmark = false,
  wordmarkClass = 'text-xl',
}: FiSQLLogoProps) {
  const uid = useId().replace(/:/g, '');
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`} dir="ltr">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-sm"
        aria-label="FiSQL Logo"
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0f2544" />
            <stop offset="100%" stopColor="#0c4a5e" />
          </linearGradient>
          <linearGradient id={`${uid}-mid`} x1="15" y1="28" x2="43" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#2dd4bf" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${uid}-bg)`} />
        <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.5" />
        <rect x="15" y="15" width="34" height="9" rx="4.5" fill="#f8fafc" />
        <rect x="15" y="27.5" width="24" height="9" rx="4.5" fill={`url(#${uid}-mid)`} />
        <rect x="15" y="40" width="12" height="9" rx="4.5" fill="#f8fafc" />
        <circle cx="44.5" cy="44.5" r="4.5" fill="#34d399" />
      </svg>
      {showWordmark && (
        <span className={`font-black tracking-tight leading-none ${wordmarkClass}`}>
          <span>Fi</span>
          <span className="brand-sql-text">SQL</span>
        </span>
      )}
    </span>
  );
}