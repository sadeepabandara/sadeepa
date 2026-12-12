'use client';
import { useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Cursor from '@/components/Cursor';
import SignatureTag from '@/components/SignatureTag';

// three.js only runs in the browser
const NotFoundScene = dynamic(() => import('@/components/NotFoundScene'), { ssr: false });

export default function NotFound404() {
    const wrapRef = useRef<HTMLElement>(null);

    return (
        <main ref={wrapRef} className="relative w-full overflow-hidden bg-bg" style={{ height: '100svh' }}>
            <Cursor />

            <div className="absolute inset-0">
                <NotFoundScene eventSource={wrapRef} />
            </div>

            {/* the text for screen readers / search engines (the big 404 is drawn in WebGL) */}
            <h1 className="sr-only">404 - the link is broken</h1>

            {/* overlay: only the links catch the pointer, everything else lets it through to the glass */}
            <div className="pointer-events-none absolute inset-0 px-6 md:px-14 py-6 md:py-9 flex flex-col justify-between font-syne">
                <div className="flex items-center justify-between">
                    <Link href="/" aria-label="Sadeepa, home" className="pointer-events-auto no-underline">
                        <SignatureTag />
                    </Link>
                    <span className="text-[10px] md:text-[11px] tracking-[0.28em] uppercase" style={{ color: 'var(--or)' }}>
                        Error 404
                    </span>
                </div>

                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <p
                        className="max-w-[300px] text-[10px] md:text-[11px] tracking-[0.18em] uppercase leading-[1.9] m-0"
                        style={{ color: 'var(--fg2)' }}
                    >
                        This page scrolled off the map. Poke the glass, or head back.
                    </p>

                    <div className="pointer-events-auto flex items-center gap-3">
                        <Link
                            href="/projects"
                            className="no-underline px-5 py-3.5 text-[10px] md:text-[11px] font-bold tracking-[0.2em] uppercase text-fg border transition-colors duration-300 hover:text-or"
                            style={{ borderColor: 'var(--line)' }}
                        >
                            See projects
                        </Link>
                        <Link
                            href="/"
                            className="no-underline px-5 py-3.5 text-[10px] md:text-[11px] font-bold tracking-[0.2em] uppercase transition-colors duration-300 hover:bg-or2"
                            style={{ background: 'var(--or)', color: '#0d0d0d' }}
                        >
                            Back home →
                        </Link>
                    </div>
                </div>
            </div>
        </main>
    );
}
