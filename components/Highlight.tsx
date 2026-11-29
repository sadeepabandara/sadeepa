import type { ReactNode } from 'react';

/* A hand-drawn highlighter swipe behind a word or phrase (use it on a few special headings).
   Colour comes from the site accent. Three slightly different shapes so repeats do not look
   copy-pasted: pass variant={0 | 1 | 2}. */

const SHAPES = [
    'M 5 21 C 44 15, 112 19, 190 12 C 242 8, 280 11, 297 7 L 295 14 C 299 30, 292 44, 295 55 C 232 51, 122 58, 44 55 C 26 57, 11 57, 4 53 C 8 42, 0 31, 5 21 Z',
    'M 3 16 C 52 20, 120 11, 196 15 C 246 18, 284 9, 298 12 C 296 26, 299 40, 296 54 C 240 58, 130 52, 52 57 C 30 54, 12 58, 5 55 C 1 44, 6 28, 3 16 Z',
    'M 6 24 C 60 12, 130 20, 205 10 C 252 5, 285 14, 296 9 C 298 24, 293 46, 297 53 C 236 59, 118 53, 48 56 C 28 52, 9 57, 3 51 C 9 40, 2 33, 6 24 Z',
];

export default function Highlight({ children, variant = 0 }: { children: ReactNode; variant?: number }) {
    return (
        <span className="relative inline-block isolate whitespace-nowrap text-fg">
            <svg
                className="highlight-swipe pointer-events-none absolute"
                viewBox="0 0 300 60"
                preserveAspectRatio="none"
                aria-hidden
                style={{ left: '-6%', width: '112%', top: '40%', height: '60%', zIndex: -1 }}
            >
                <path d={SHAPES[variant % SHAPES.length]} fill="var(--or)" fillOpacity={0.5} />
            </svg>
            {children}
        </span>
    );
}
