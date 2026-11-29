'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { fallbackProjects, withProjectDefaults, projectSlug } from '@/lib/projectContent';
import type { Project } from '@/lib/projectContent';
import Highlight from '@/components/Highlight';

gsap.registerPlugin(ScrollTrigger);

export type { Project };

interface ProjectsProps {
    projects?: Project[];
}

// ── Hover Popup ────────────────────────────────────────────────────────────
function ProjectPopup({
    project, prevProject, visible, mouseX, mouseY, direction,
}: {
    project: Project | null;
    prevProject: Project | null;
    visible: boolean;
    mouseX: number;
    mouseY: number;
    direction: 'up' | 'down';
}) {
    const popupRef = useRef<HTMLDivElement>(null);
    const currentRef = useRef<HTMLDivElement>(null);
    const prevRef = useRef<HTMLDivElement>(null);
    const quickX = useRef<((v: number) => void) | null>(null);
    const quickY = useRef<((v: number) => void) | null>(null);

    useEffect(() => {
        const popup = popupRef.current;
        if (!popup) return;
        quickX.current = gsap.quickTo(popup, 'x', { duration: 0.35, ease: 'power3.out' });
        quickY.current = gsap.quickTo(popup, 'y', { duration: 0.35, ease: 'power3.out' });
    }, []);

    useEffect(() => {
        const el = popupRef.current;
        const w = el?.offsetWidth ?? 480;
        const h = el?.offsetHeight ?? 270;
        // sit to the right of the pointer; flip to the left near the screen edge; stay inside the screen
        let x = mouseX + 28;
        if (x + w > window.innerWidth - 16) x = mouseX - 28 - w;
        const y = Math.min(Math.max(mouseY - h / 2, 16), window.innerHeight - h - 16);
        if (quickX.current) quickX.current(x);
        if (quickY.current) quickY.current(y);
    }, [mouseX, mouseY]);

    useEffect(() => {
        const popup = popupRef.current;
        if (!popup) return;
        gsap.to(popup, visible
            ? { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out' }
            : { opacity: 0, scale: 0.94, duration: 0.22, ease: 'power2.in' });
    }, [visible]);

    useEffect(() => {
        if (!project || !prevProject || project.id === prevProject.id) return;
        const cur = currentRef.current;
        const prev = prevRef.current;
        if (!cur || !prev) return;
        const yOut = direction === 'down' ? -40 : 40;
        const yIn = direction === 'down' ? 40 : -40;
        gsap.fromTo(prev, { y: 0, opacity: 1 }, { y: yOut, opacity: 0, duration: 0.32, ease: 'power2.in' });
        gsap.fromTo(cur, { y: yIn, opacity: 0 }, { y: 0, opacity: 1, duration: 0.38, ease: 'power2.out', delay: 0.06 });
    }, [project, prevProject, direction]);

    const imgPlaceholder = (title: string) => (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg, rgba(255,94,26,0.08) 0%, rgba(20,19,16,0.6) 100%)' }}>
            <span className="font-syne text-[9px] tracking-[0.2em] uppercase" style={{ color: 'rgba(255,94,26,0.4)' }}>Preview</span>
            <span className="text-[13px] font-extrabold tracking-[-0.02em] text-center px-4 leading-tight" style={{ color: 'rgba(245,240,232,0.6)' }}>{title}</span>
        </div>
    );

    return (
        <div ref={popupRef} className="fixed top-0 left-0 pointer-events-none z-[8000]"
            style={{ opacity: 0, transform: 'scale(0.94)', transformOrigin: 'top left', willChange: 'transform, opacity' }}>
            <div className="relative overflow-hidden"
                style={{ width: 480, height: 270, background: 'var(--bg3)', border: '1px solid rgba(255,94,26,0.18)', boxShadow: '0 20px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,94,26,0.06)' }}>
                {prevProject && (
                    <div ref={prevRef} className="absolute inset-0">
                        {prevProject.image ? <img src={prevProject.image} alt={prevProject.title} className="w-full h-full object-cover" /> : imgPlaceholder(prevProject.title)}
                    </div>
                )}
                {project && (
                    <div ref={currentRef} className="absolute inset-0">
                        {project.image ? <img src={project.image} alt={project.title} className="w-full h-full object-cover" /> : imgPlaceholder(project.title)}
                    </div>
                )}
                <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-4 py-3"
                    style={{ background: 'linear-gradient(to top, rgba(10,10,8,0.95) 0%, rgba(10,10,8,0.0) 100%)', paddingTop: 28 }}>
                    <span className="font-syne text-[9px] tracking-[0.15em] uppercase" style={{ color: 'rgba(245,240,232,0.4)' }}>{project?.year}</span>
                    <span className="font-syne text-[9px] tracking-[0.18em] uppercase" style={{ color: 'rgba(255,94,26,0.6)' }}>Open project →</span>
                </div>
                <div className="absolute top-0 right-0 w-6 h-6 overflow-hidden">
                    <div className="absolute top-0 right-0 w-0 h-0" style={{ borderLeft: '24px solid transparent', borderTop: '24px solid rgba(255,94,26,0.5)' }} />
                </div>
            </div>
        </div>
    );
}

// ── Main Component ─────────────────────────────────────────────────────────
export default function Projects({ projects = fallbackProjects }: ProjectsProps) {
    const list = projects.map(withProjectDefaults);
    const sectionRef = useRef<HTMLElement>(null);
    const [hoveredProject, setHoveredProject] = useState<Project | null>(null);
    const [prevProject, setPrevProject] = useState<Project | null>(null);
    const [popupVisible, setPopupVisible] = useState(false);
    const [mousePos, setMousePos] = useState({ x: -9999, y: -9999 });
    const [direction, setDirection] = useState<'up' | 'down'>('down');
    const [activeProject] = useState<Project | null>(null);
    const projectIndexRef = useRef<number>(-1);
    const pointerRef = useRef({ x: -9999, y: -9999 });
    const fastScrollRef = useRef(false); // true while the page is being scrolled quickly

    useEffect(() => {
        sectionRef.current?.querySelectorAll('.fu').forEach((el) => {
            gsap.fromTo(el, { opacity: 0, y: 52 }, {
                opacity: 1, y: 0, duration: 1.05, ease: 'power3.out',
                scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none' },
            });
        });

        const section = sectionRef.current;
        if (!section) return;
        const ctx = gsap.context(() => {
            section.querySelectorAll<HTMLElement>('.proj-title-fill').forEach((fill) => {
                const row = fill.closest<HTMLElement>('.proj-item');
                if (!row) return;
                gsap.fromTo(fill, { clipPath: 'inset(0 100% 0 0)' }, {
                    clipPath: 'inset(0 0% 0 0)', ease: 'none',
                    scrollTrigger: { trigger: row, start: 'top 100%', end: 'top 5%', scrub: 1.1 },
                });
            });
        }, section);
        return () => ctx.revert();
    }, []);

    const handleMouseEnter = useCallback((p: Project, index: number, x: number, y: number) => {
        // ignore stale "mouse entered" events (a row that scrolled past under a still mouse):
        // only show the popup if the pointer really is over a project row right now
        const under = document.elementFromPoint(x, y);
        if (!under?.closest('.proj-item')) return;
        if (fastScrollRef.current) return; // scrolling fast: rows are only passing under the mouse
        const dir = index > projectIndexRef.current ? 'down' : 'up';
        setDirection(dir);
        setPrevProject(hoveredProject);
        setHoveredProject(p);
        setPopupVisible(true);
        projectIndexRef.current = index;
    }, [hoveredProject]);

    const handleMouseLeave = useCallback(() => setPopupVisible(false), []);

    useEffect(() => {
        const pointer = pointerRef.current;
        let raf = 0;

        // is the pointer still over a project row? if not, hide the popup
        const check = () => {
            raf = 0;
            const el = document.elementFromPoint(pointer.x, pointer.y);
            if (!el?.closest('.proj-item')) setPopupVisible(false);
        };
        const onPointerMove = (e: PointerEvent) => {
            pointer.x = e.clientX;
            pointer.y = e.clientY;
            setMousePos({ x: e.clientX, y: e.clientY });
            check();
        };
        // The page can scroll away under a still mouse (for example "Back to top"), and the browser
        // does not always send a "mouse left" event then, so check again whenever the page scrolls.
        const FAST = 1.1; // px per millisecond (about 1100 px per second)
        let lastY = window.scrollY;
        let lastT = performance.now();
        let calm = 0;
        const onScroll = () => {
            const now = performance.now();
            const y = window.scrollY;
            const speed = Math.abs(y - lastY) / Math.max(now - lastT, 1);
            lastY = y;
            lastT = now;
            if (speed > FAST) {
                fastScrollRef.current = true;
                setPopupVisible(false);
                window.clearTimeout(calm);
                calm = window.setTimeout(() => {
                    fastScrollRef.current = false;
                }, 180);
            }
            if (!raf) raf = requestAnimationFrame(check);
        };
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('scroll', onScroll, { passive: true });

        // and hide it whenever the whole section is off screen
        const section = sectionRef.current;
        const io = section
            ? new IntersectionObserver(([entry]) => {
                  if (!entry.isIntersecting) setPopupVisible(false);
              })
            : null;
        if (section && io) io.observe(section);

        return () => {
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('scroll', onScroll);
            io?.disconnect();
            window.clearTimeout(calm);
            if (raf) cancelAnimationFrame(raf);
        };
    }, []);

    return (
        <>
            <ProjectPopup
                project={hoveredProject}
                prevProject={prevProject}
                visible={popupVisible && !activeProject}
                mouseX={mousePos.x}
                mouseY={mousePos.y}
                direction={direction}
            />

            <section
                id="projects"
                ref={sectionRef}
                className="px-6 md:px-14 py-16 md:py-[110px] bg-bg2 border-t"
                style={{ borderColor: 'var(--line)' }}
                onMouseLeave={handleMouseLeave}
            >
                <div className="fu text-[10px] tracking-[0.38em] uppercase text-or mb-8 flex items-center gap-3">
                    <span className="w-[18px] h-px bg-or" />
                    Selected Work
                </div>
                <h2 className="fu text-[clamp(32px,4.5vw,64px)] font-extrabold leading-[.95] tracking-[-0.03em] mb-10 md:mb-14">
                    Things I&apos;ve<br />
                    <em className="not-italic font-normal text-fg/50"><Highlight variant={1}>shipped.</Highlight></em>
                </h2>
                <div>
                    {list.map((p, i) => (
                        <Link
                            key={p.id}
                            href={`/projects/${projectSlug(p)}`}
                            className="proj-item fu grid items-center gap-4 md:gap-10 py-5 md:py-7 border-b no-underline transition-[padding,background] duration-[400ms] ease-[cubic-bezier(.23,1,.32,1)] hover:md:pl-[18px] hover:bg-or/[0.02] group cursor-none"
                            style={{ gridTemplateColumns: '40px 1fr auto', borderColor: 'var(--line)' }}
                            onMouseEnter={(e) => handleMouseEnter(p, i, e.clientX, e.clientY)}
                            onMouseMove={(e) => {
                                if (!popupVisible) handleMouseEnter(p, i, e.clientX, e.clientY);
                            }}
                            onMouseLeave={handleMouseLeave}
                        >
                            <span className="font-syne text-[10px] md:text-[11px] text-or/35 tracking-[0.12em]">
                                {p.number}
                            </span>
                            <div>
                                <h3 className="relative text-[clamp(18px,3vw,38px)] font-extrabold tracking-[-0.025em] leading-none mb-2 transition-colors duration-300 group-hover:text-or">
                                    <span className="sr-only">{p.title}</span>
                                    <span aria-hidden="true" className="block" style={{ color: 'rgba(245,240,232,0.2)' }}>{p.title}</span>
                                    <span aria-hidden="true" className="proj-title-fill absolute inset-0 block"
                                        style={{ color: 'var(--fg)', clipPath: 'inset(0 100% 0 0)', willChange: 'clip-path' }}>
                                        {p.title}
                                    </span>
                                </h3>
                                <div className="flex gap-2 flex-wrap">
                                    {p.tags.map((t) => (
                                        <span key={t} className="text-[9px] md:text-[10px] tracking-[0.1em] uppercase border border-fg/[0.07] px-2 py-[3px]" style={{ color: 'var(--fg-muted)' }}>
                                            {t}
                                        </span>
                                    ))}
                                    <span className="text-[9px] md:text-[10px] tracking-[0.1em] uppercase border border-fg/[0.07] px-2 py-[3px]" style={{ color: 'var(--fg-muted)' }}>
                                        {p.year}
                                    </span>
                                </div>
                            </div>
                            <span className="text-[18px] md:text-[20px] text-or/35 transition-[transform,color] duration-[400ms] ease-[cubic-bezier(.23,1,.32,1)] group-hover:translate-x-1.5 group-hover:-rotate-45 group-hover:text-or">
                                →
                            </span>
                        </Link>
                    ))}
                </div>

                {/* Explore all projects button */}
                <div className="fu mt-10 md:mt-14 flex justify-center">
                    <Link
                        href="/projects"
                        className="group inline-flex items-center gap-3 font-syne font-bold text-[11px] tracking-[0.22em] uppercase px-8 py-4 border transition-colors duration-300 no-underline"
                        style={{
                            borderColor: 'rgba(235,89,57,0.3)',
                            color: 'var(--fg)',
                            background: 'transparent',
                        }}
                        onMouseEnter={e => {
                            (e.currentTarget as HTMLElement).style.background = 'var(--or)';
                            (e.currentTarget as HTMLElement).style.borderColor = 'var(--or)';
                            (e.currentTarget as HTMLElement).style.color = '#0d0d0d';
                        }}
                        onMouseLeave={e => {
                            (e.currentTarget as HTMLElement).style.background = 'transparent';
                            (e.currentTarget as HTMLElement).style.borderColor = 'rgba(235,89,57,0.3)';
                            (e.currentTarget as HTMLElement).style.color = 'var(--fg)';
                        }}
                    >
                        Explore all projects
                        <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                    </Link>
                </div>
            </section>
        </>
    );
}
