'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

/* Sticky "reveal" footer.
   The footer is fixed to the bottom of the screen *behind* the page. The page has a bottom
   margin equal to the footer's height, so as you reach the end it slides up and uncovers the
   footer. While it is being uncovered, everything follows how much of the footer is actually visible
   (not a timed transition): the two lines drop in from above, the pixel counter counts up to the
   real length of this page, and each letter of the giant name falls into place.

   The footer uses a negative z-index (and <body> is `isolate`) instead of wrapping the page in a
   layer, so fixed items inside the page (nav, game overlay, cursor trail) keep their stacking.
   If the footer is ever taller than the screen (very short windows) it simply sits at the end of
   the page in normal flow, without the reveal. */

const NAME = 'sadeepa';
const YEAR = new Date().getFullYear();

export default function FooterReveal({ children }: { children: React.ReactNode }) {
    const contentRef = useRef<HTMLDivElement>(null);
    const footerRef = useRef<HTMLElement>(null);
    const fitRef = useRef<HTMLDivElement>(null);
    const rowRef = useRef<HTMLDivElement>(null);
    const numRef = useRef<HTMLSpanElement>(null);
    const pixelsRef = useRef(0);
    const [footerH, setFooterH] = useState(0);
    const [flow, setFlow] = useState(false); // true = footer taller than the screen -> plain footer at the end

    // 1) make the name exactly as wide as the footer, whatever the screen size
    useEffect(() => {
        const fit = () => {
            const wrap = fitRef.current;
            const row = rowRef.current;
            if (!wrap || !row) return;
            row.style.fontSize = '100px';
            const w = row.getBoundingClientRect().width;
            if (w > 0) row.style.fontSize = `${(100 * wrap.clientWidth) / w}px`;
        };
        fit();
        const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
        fonts?.ready.then(fit);
        fonts?.addEventListener?.('loadingdone', fit);
        window.addEventListener('resize', fit);
        return () => {
            fonts?.removeEventListener?.('loadingdone', fit);
            window.removeEventListener('resize', fit);
        };
    }, []);

    // 2) keep the page's bottom margin equal to the footer's height, and the real page length up to date
    useEffect(() => {
        const el = footerRef.current;
        if (!el) return;
        let raf = 0;
        const measure = () => {
            setFooterH(el.offsetHeight);
            setFlow(el.offsetHeight > window.innerHeight);
            pixelsRef.current = Math.max(0, Math.round(document.documentElement.scrollHeight - window.innerHeight));
        };
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        ro.observe(document.body);
        window.addEventListener('resize', measure);
        measure();
        return () => {
            ro.disconnect();
            window.removeEventListener('resize', measure);
            cancelAnimationFrame(raf);
        };
    }, []);

    // 3) scroll-linked animation while the footer is being uncovered
    useEffect(() => {
        const content = contentRef.current;
        if (!content) return;
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const setNum = (n: number) => {
            if (numRef.current) numRef.current.textContent = String(Math.round(n));
        };
        if (reduce) {
            setNum(pixelsRef.current);
            const id = setInterval(() => setNum(pixelsRef.current), 1000); // keep it correct after layout settles
            return () => clearInterval(id);
        }
        const ctx = gsap.context(() => {
            // One paused timeline holds every footer animation; all parts finish together at progress 1.
            const tl = gsap.timeline({ paused: true });
            const END = 1.7;
            tl.fromTo('.fr-line', { yPercent: -115, opacity: 1 }, { yPercent: 0, opacity: 1, ease: 'power2.out', stagger: 0.25, duration: END - 0.25 }, 0);
            const counter = { n: 0 };
            tl.fromTo(counter, { n: 0 }, { n: () => pixelsRef.current, ease: 'none', duration: END, onUpdate: () => setNum(counter.n) }, 0);
            tl.fromTo('.fr-letter', { yPercent: -140, opacity: 1 }, { yPercent: 0, opacity: 1, ease: 'power2.out', stagger: 0.1, duration: END - 0.7 }, 0);
            tl.fromTo('.fr-fade', { y: 24, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', stagger: 0.15, duration: END - 0.3 }, 0);

            // How much of the footer is uncovered right now, measured live every frame. Reading the real
            // position (instead of a scroll range calculated earlier) means it is always correct, even when
            // the page above changes height while loading, so the animation can never run early or replay.
            const uncovered = () => {
                const fh = footerRef.current?.offsetHeight || 1;
                const covered = content.getBoundingClientRect().bottom;
                return Math.min(1, Math.max(0, (window.innerHeight - covered) / fh));
            };
            let target = uncovered();
            tl.progress(target); // correct from the first frame (also when the page is reloaded at the bottom)
            const tick = () => {
                const p = uncovered();
                if (Math.abs(p - target) < 0.0005) return;
                target = p;
                gsap.to(tl, { progress: p, duration: 0.45, ease: 'power2.out', overwrite: true });
            };
            gsap.ticker.add(tick);
            return () => gsap.ticker.remove(tick);
        }, footerRef);
        return () => ctx.revert();
    }, []);

    const toTop = () => {
        import('gsap/ScrollToPlugin')
            .then(({ ScrollToPlugin }) => {
                gsap.registerPlugin(ScrollToPlugin);
                gsap.to(window, { scrollTo: 0, duration: 1.4, ease: 'power3.inOut' });
            })
            .catch(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    };

    return (
        <>
            <div ref={contentRef} className="relative" style={{ background: 'var(--bg)', marginBottom: flow ? 0 : footerH }}>
                {children}
            </div>

            <footer
                ref={footerRef}
                className={`${flow ? 'relative' : 'fixed bottom-0 left-0 right-0'} px-6 md:px-14 pt-[5vh] pb-5 md:pb-7 flex flex-col justify-between gap-[3.5vh] min-h-[64svh] sm:min-h-[min(92svh,860px)]`}
                style={{ zIndex: flow ? 'auto' : -1, background: 'var(--bg)' }}
            >
                {/* heading */}
                <style>{`
                    /* hidden from the very first paint (before hydration / before GSAP sets its start state),
                       so the name can never flash in fully formed and then animate. GSAP sets opacity:1 inline. */
                    @media (prefers-reduced-motion: no-preference) {
                        .fr-line, .fr-letter, .fr-fade { opacity: 0; }
                    }
                    .fr-h2 { font-size: clamp(26px, calc((100vw - 48px) / 11.6), 40px); }
                    @media (min-width: 640px) {
                        .fr-h2 { font-size: clamp(28px, min(calc((100vw - 112px) / 21.4), 8.4vh), 104px); }
                        .fr-h2 .fr-nowrap { white-space: nowrap; }
                    }
                `}</style>
                <h2 className="fr-h2 font-syne font-extrabold uppercase m-0" style={{ lineHeight: 1, letterSpacing: '-0.03em' }}>
                    <span className="block overflow-hidden" style={{ paddingBottom: '0.12em', marginBottom: '-0.12em' }}>
                        <span className="fr-line fr-nowrap block" style={{ color: 'var(--fg)' }}>
                            Thanks for scrolling
                        </span>
                    </span>
                    <span className="block overflow-hidden" style={{ paddingBottom: '0.12em', marginBottom: '-0.12em' }}>
                        <span className="fr-line block" style={{ color: 'var(--or)' }}>
                            <span ref={numRef} className="tabular-nums">
                                0
                            </span>{' '}
                            pixels!
                        </span>
                    </span>
                </h2>

                <div>
                    {/* the giant name */}
                    <div className="fr-fade border-t mb-[3vh]" style={{ borderColor: 'var(--line)' }} />
                    <div ref={fitRef} className="w-full select-none" aria-label="Sadeepa">
                        <div
                            ref={rowRef}
                            aria-hidden
                            className="flex items-end w-max whitespace-nowrap font-syne"
                            style={{
                                fontWeight: 600,
                                lineHeight: 1,
                                letterSpacing: '-0.04em',
                                color: 'var(--fg)',
                            }}
                        >
                            {NAME.split('').map((ch, i) => (
                                <span
                                    key={i}
                                    className="inline-block overflow-hidden"
                                    style={{ padding: '0.14em 0.08em 0.26em', margin: '-0.14em -0.08em -0.26em' }}
                                >
                                    <span className="fr-letter inline-block" style={{ lineHeight: 1 }}>
                                        {ch}
                                    </span>
                                </span>
                            ))}
                            {/* the orange square "." (small, like a full stop). It sits inside a 1em-tall .fr-letter, so it falls exactly like the letters. */}
                            <span
                                className="inline-block overflow-hidden"
                                style={{ padding: '0.14em 0.08em 0.26em', margin: '-0.14em -0.08em -0.26em' }}
                            >
                                <span className="fr-letter inline-block" style={{ lineHeight: 1 }}>
                                    <span
                                        aria-hidden
                                        style={{
                                            display: 'inline-block',
                                            width: '0.17em',
                                            height: '0.17em',
                                            marginLeft: '0.05em',
                                            background: 'var(--or)',
                                            borderRadius: '0.03em',
                                            verticalAlign: 'baseline',
                                        }}
                                    />
                                </span>
                            </span>
                        </div>
                    </div>

                    {/* bottom row: copyright, back to top, credit */}
                    <div
                        className="fr-fade mt-[3vh] grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-6 font-syne font-medium text-[9px] sm:text-[10px] md:text-[11px] tracking-[0.18em] uppercase leading-[1.8]"
                        style={{ color: 'var(--fg2)' }}
                    >
                        <span>© {YEAR} Sadeepa Bandara</span>
                        <button
                            onClick={toTop}
                            aria-label="Back to top"
                            className="group w-11 h-11 md:w-14 md:h-14 rounded-full grid place-items-center bg-transparent text-fg/70 hover:text-or transition-colors duration-300 border"
                            style={{ borderColor: 'var(--line)' }}
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="transition-transform duration-300 group-hover:-translate-y-0.5"
                                aria-hidden
                            >
                                <path d="M12 19V5M5 12l7-7 7 7" />
                            </svg>
                        </button>
                        <span className="text-right">Designed &amp; developed by Sadeepa</span>
                    </div>
                </div>
            </footer>
        </>
    );
}
