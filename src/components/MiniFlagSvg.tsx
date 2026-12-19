import type { FlagDescriptor } from '../sim/factionThemes';

interface MiniFlagSvgProps {
  flag?: FlagDescriptor;
  fallbackPrimary: string;
  fallbackAccent?: string;
  className?: string;
}

/** Lightweight inline SVG flag thumbnail for selectors & scoreboard (zero image fetches). */
export function MiniFlagSvg({
  flag,
  fallbackPrimary,
  fallbackAccent,
  className = 'h-4 w-6 shrink-0 rounded-[2px] ring-1 ring-white/25',
}: MiniFlagSvgProps) {
  if (!flag) {
    return (
      <svg viewBox="0 0 30 20" className={className} aria-hidden="true">
        <rect width="30" height="20" fill={fallbackPrimary} />
        <polygon points="0,0 13,10 0,20" fill={fallbackAccent ?? '#0f172a'} />
      </svg>
    );
  }

  const [c1, c2, c3] = flag.colors;
  return (
    <svg viewBox="0 0 30 20" className={className} aria-hidden="true">
      {flag.pattern === 'h3' && (
        <>
          <rect x="0" y="0" width="30" height="6.8" fill={c1} />
          <rect x="0" y="6.6" width="30" height="6.8" fill={c2} />
          <rect x="0" y="13.3" width="30" height="6.8" fill={c3 ?? c1} />
        </>
      )}
      {flag.pattern === 'v3' && (
        <>
          <rect x="0" y="0" width="10.2" height="20" fill={c1} />
          <rect x="10" y="0" width="10.2" height="20" fill={c2} />
          <rect x="20" y="0" width="10.2" height="20" fill={c3 ?? c1} />
        </>
      )}
      {flag.pattern === 'h2' && (
        <>
          <rect x="0" y="0" width="30" height="10.2" fill={c1} />
          <rect x="0" y="10" width="30" height="10.2" fill={c2} />
        </>
      )}
      {flag.pattern === 'v2' && (
        <>
          <rect x="0" y="0" width="10.5" height="20" fill={c1} />
          <rect x="10.5" y="0" width="19.5" height={c3 ? '10.2' : '20'} fill={c2} />
          {c3 && <rect x="10.5" y="10" width="19.5" height="10.2" fill={c3} />}
        </>
      )}
      {flag.pattern === 'canton' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          {(flag.stripes ?? 7) > 1 && (
            <>
              <rect x="0" y="3" width="30" height="2.6" fill={c2} />
              <rect x="0" y="8.5" width="30" height="2.6" fill={c2} />
              <rect x="0" y="14" width="30" height="2.6" fill={c2} />
            </>
          )}
          <rect x="0" y="0" width="13.5" height="11" fill={flag.cantonColor ?? c1} />
        </>
      )}
      {flag.pattern === 'nordic' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          {c3 && (
            <>
              <rect x="8.5" y="0" width="5.2" height="20" fill={c3} />
              <rect x="0" y="7.4" width="30" height="5.2" fill={c3} />
            </>
          )}
          <rect x="9.5" y="0" width="3.2" height="20" fill={c2} />
          <rect x="0" y="8.4" width="30" height="3.2" fill={c2} />
        </>
      )}
      {flag.pattern === 'cross' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          <rect x="13" y="3" width="4" height="14" fill={c2} />
          <rect x="8" y="8" width="14" height="4" fill={c2} />
        </>
      )}
      {flag.pattern === 'saltire' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          <line x1="0" y1="0" x2="30" y2="20" stroke={c3 ?? '#fff'} strokeWidth="4.2" />
          <line x1="30" y1="0" x2="0" y2="20" stroke={c3 ?? '#fff'} strokeWidth="4.2" />
          <line x1="0" y1="0" x2="30" y2="20" stroke={c2} strokeWidth="2.2" />
          <line x1="30" y1="0" x2="0" y2="20" stroke={c2} strokeWidth="2.2" />
        </>
      )}
      {flag.pattern === 'chevron' && (
        <>
          <rect x="0" y="0" width="30" height="10.2" fill={c1} />
          <rect x="0" y="10" width="30" height="10.2" fill={c2} />
          <polygon points="0,0 13,10 0,20" fill={c3 ?? '#111827'} />
        </>
      )}
      {flag.pattern === 'diagonal' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          <polygon points="30,0 30,20 0,20" fill={c2} />
          {c3 && <line x1="0" y1="20" x2="30" y2="0" stroke={c3} strokeWidth="4" />}
        </>
      )}
      {flag.pattern === 'solid' && <rect x="0" y="0" width="30" height="20" fill={c1} />}
      {flag.emblem === 'nato_compass' ? (
        <g stroke={flag.emblemColor ?? '#ffffff'} fill={flag.emblemColor ?? '#ffffff'}>
          <circle cx="15" cy="10" r="4.6" fill="none" strokeWidth="1" />
          <line x1="8" y1="10" x2="22" y2="10" strokeWidth="0.7" />
          <line x1="15" y1="3" x2="15" y2="17" strokeWidth="0.7" />
          <polygon points="15,3.8 16.4,8.6 21.2,10 16.4,11.4 15,16.2 13.6,11.4 8.8,10 13.6,8.6" stroke="none" />
        </g>
      ) : (
        flag.emblem &&
        flag.emblem !== 'none' && (
          <circle
            cx={flag.pattern === 'canton' ? 6.5 : flag.pattern === 'chevron' ? 4.8 : 15}
            cy={flag.pattern === 'canton' ? 5.5 : 10}
            r={flag.emblem === 'disc' ? 4.4 : 2.6}
            fill={flag.emblemColor ?? '#ffffff'}
          />
        )
      )}
    </svg>
  );
}
