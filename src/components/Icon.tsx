import type { SVGProps } from 'react';

type Name = 'ear' | 'chord' | 'history' | 'play' | 'replay' | 'arrow' | 'volume' | 'check' | 'x' | 'download' | 'lock' | 'music' | 'settings' | 'fretboard' | 'metronome' | 'pause';

const paths: Record<Name, React.ReactNode> = {
  fretboard: <><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M9 5v14M15 5v14M4 10h16M4 14h16"/><circle cx="7" cy="10" r="2" fill="currentColor"/><circle cx="12" cy="14" r="2" fill="currentColor"/><circle cx="17" cy="10" r="2" fill="currentColor"/></>,
  metronome: <><path d="M9 3h6l5 18H4L9 3ZM7 17h10M12 16l5-11"/><circle cx="15" cy="9" r="1.5" fill="currentColor"/></>,
  pause: <><path d="M9 5v14M15 5v14" strokeWidth="3"/></>,
  ear: <><path d="M6 9a6 6 0 0 1 12 0c0 4-4 5-4 8a3 3 0 0 1-6 0"/><path d="M10 9a2 2 0 1 1 4 0c0 2-2 2-2 4"/></>,
  chord: <><path d="M5 4v16M12 4v16M19 4v16M3 8h18M3 16h18"/><circle cx="5" cy="8" r="2" fill="currentColor"/><circle cx="12" cy="16" r="2" fill="currentColor"/><circle cx="19" cy="8" r="2" fill="currentColor"/></>,
  history: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5"/><path d="M12 7v5l3 2"/></>,
  play: <path d="m9 5 11 7-11 7V5Z" fill="currentColor" stroke="none"/>,
  replay: <><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></>,
  arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
  volume: <><path d="M4 9v6h4l5 4V5L8 9H4Zm12 0a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  x: <path d="m6 6 12 12M18 6 6 18"/>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  music: <><path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2" fill="currentColor"/><ellipse cx="17" cy="16" rx="3" ry="2" fill="currentColor"/></>,
  settings: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="2" fill="currentColor" stroke="none"/></>,
};

/** Small consistent decorative icons; button text provides accessible names. */
export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: Name }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
