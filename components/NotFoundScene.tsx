'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Float, Lightformer, MeshTransmissionMaterial, useFBO } from '@react-three/drei';

/* Creative 404: a pane of cracked glass floating in front of a giant "404".

   Based on olivierlarose/creative-404, with three changes so it fits this project:
   - the shards are generated in code (a Voronoi crack pattern) instead of loading shards.glb
   - the "404" is drawn with the site's own Syne font into a texture (no extra font file needed)
   - every shard shares ONE render of the background (the `buffer` prop) instead of each shard
     re-rendering the whole scene, so it stays smooth with 15 pieces of glass
   Move the pointer and the shards are pushed away from it. */

const BG = '#0d0d0d';
const FG = '#b7ab98';
const OR = '#eb5939';

const STAGE_W = 5.2; // world units, in "stage" space (scaled to fit the screen below)
const STAGE_H = 3.0;
const ZOOM = 100;
const BACKDROP_LAYER = 1; // objects on this layer are what the glass refracts

/* ---------- shards ---------- */

function mulberry32(seed: number) {
    let a = seed;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

type Pt = [number, number];

// keep the part of a convex polygon where f(p) <= 0
function clip(poly: Pt[], f: (p: Pt) => number): Pt[] {
    const out: Pt[] = [];
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const fa = f(a);
        const fb = f(b);
        if (fa <= 0) out.push(a);
        if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) {
            const t = fa / (fa - fb);
            out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
    }
    return out;
}

interface ShardData {
    geometry: THREE.BufferGeometry;
    center: Pt;
    rest: [number, number, number]; // resting rotation
    z: number;
    from: [number, number, number]; // where it flies in from
    delay: number;
}

function buildShards(): ShardData[] {
    const rand = mulberry32(404);
    const cols = 5;
    const rows = 3;
    const cw = STAGE_W / cols;
    const ch = STAGE_H / rows;
    const seeds: Pt[] = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            seeds.push([
                -STAGE_W / 2 + (c + 0.5 + (rand() - 0.5) * 0.85) * cw,
                -STAGE_H / 2 + (r + 0.5 + (rand() - 0.5) * 0.85) * ch,
            ]);
        }
    }

    return seeds.map((s, i) => {
        // Voronoi cell = the rectangle cut by the bisector between this seed and every other seed
        let poly: Pt[] = [
            [-STAGE_W / 2, -STAGE_H / 2],
            [STAGE_W / 2, -STAGE_H / 2],
            [STAGE_W / 2, STAGE_H / 2],
            [-STAGE_W / 2, STAGE_H / 2],
        ];
        seeds.forEach((o, j) => {
            if (i === j) return;
            const nx = o[0] - s[0];
            const ny = o[1] - s[1];
            const c = nx * ((s[0] + o[0]) / 2) + ny * ((s[1] + o[1]) / 2);
            poly = clip(poly, (p) => nx * p[0] + ny * p[1] - c);
        });

        const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
        const cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
        const GAP = 0.965; // tiny gap so you can see the cracks
        const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2((p[0] - cx) * GAP, (p[1] - cy) * GAP)));
        const depth = 0.07;
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth,
            bevelEnabled: true,
            bevelSize: 0.012,
            bevelThickness: 0.012,
            bevelSegments: 2,
        });
        geometry.translate(0, 0, -depth / 2);

        const a = rand() * Math.PI * 2;
        return {
            geometry,
            center: [cx, cy] as Pt,
            rest: [(rand() - 0.5) * 0.28, (rand() - 0.5) * 0.28, (rand() - 0.5) * 0.1] as [number, number, number],
            z: (rand() - 0.5) * 0.12,
            from: [Math.cos(a) * (2 + rand() * 2), Math.sin(a) * (1.5 + rand() * 1.5), 2.5 + rand() * 2] as [number, number, number],
            delay: 0.15 + rand() * 0.55,
        };
    });
}

/* ---------- the thing behind the glass ---------- */

function drawBackdrop(family: string): HTMLCanvasElement {
    const W = 2080;
    const H = Math.round((W * STAGE_H) / STAGE_W);
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // hairlines, so the glass has something to bend even where there is no text
    ctx.strokeStyle = 'rgba(235,89,57,0.28)';
    ctx.lineWidth = 2;
    [0.18, 0.82].forEach((y) => {
        ctx.beginPath();
        ctx.moveTo(0, H * y);
        ctx.lineTo(W, H * y);
        ctx.stroke();
    });
    [0.1, 0.9].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(W * x, 0);
        ctx.lineTo(W * x, H);
        ctx.stroke();
    });

    // "404" + the orange square full stop (same as the footer name)
    ctx.textBaseline = 'alphabetic';
    let size = H * 0.7;
    ctx.font = `800 ${size}px ${family}`;
    const sq = () => size * 0.17;
    const total = () => ctx.measureText('404').width + size * 0.06 + sq();
    const maxW = W * 0.74;
    if (total() > maxW) {
        size *= maxW / total();
        ctx.font = `800 ${size}px ${family}`;
    }
    const x0 = (W - total()) / 2;
    const base = H * 0.62;
    ctx.fillStyle = FG;
    ctx.fillText('404', x0, base);
    ctx.fillStyle = OR;
    const s = sq();
    const sx = x0 + ctx.measureText('404').width + size * 0.06;
    ctx.beginPath();
    ctx.roundRect?.(sx, base - s, s, s, s * 0.18);
    if (!ctx.roundRect) ctx.rect(sx, base - s, s, s);
    ctx.fill();

    // tagline, letter-spaced by hand (ctx.letterSpacing is not in every browser)
    const tag = 'THE LINK IS BROKEN';
    const tsize = H * 0.045;
    ctx.font = `600 ${tsize}px ${family}`;
    const track = tsize * 0.55;
    const chars = tag.split('');
    const tw = chars.reduce((a, c) => a + ctx.measureText(c).width + track, -track);
    let tx = (W - tw) / 2;
    ctx.fillStyle = OR;
    for (const c of chars) {
        ctx.fillText(c, tx, H * 0.77);
        tx += ctx.measureText(c).width + track;
    }
    return cv;
}

function Backdrop() {
    const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);

    useEffect(() => {
        let alive = true;
        let made: THREE.CanvasTexture | null = null;
        // the computed font-family is the real (hashed) name next/font registered for Syne
        const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
        const make = () => {
            if (!alive) return;
            made = new THREE.CanvasTexture(drawBackdrop(family));
            made.colorSpace = THREE.SRGBColorSpace;
            made.anisotropy = 8;
            made.needsUpdate = true;
            setTex(made);
        };
        const fonts = document.fonts;
        if (fonts?.load) {
            Promise.all([fonts.load(`800 100px ${family}`), fonts.load(`600 40px ${family}`)])
                .catch(() => undefined)
                .then(make);
        } else make();
        return () => {
            alive = false;
            made?.dispose();
        };
    }, []);

    if (!tex) return null;
    return (
        <mesh position={[0, 0, -0.25]} ref={(m) => m?.layers.enable(BACKDROP_LAYER)}>
            <planeGeometry args={[STAGE_W, STAGE_H]} />
            <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
    );
}

/* ---------- glass ---------- */

function Shard({
    data,
    buffer,
    scale,
    still,
}: {
    data: ShardData;
    buffer: THREE.Texture;
    scale: number;
    still: boolean;
}) {
    const group = useRef<THREE.Group>(null);
    const st = useRef({ ox: 0, oy: 0, oz: 0, rx: 0, ry: 0, intro: still ? 0 : 1 });

    useFrame((state, delta) => {
        const g = group.current;
        if (!g) return;
        const s = st.current;
        const dt = Math.min(delta, 0.05);

        // pointer in stage units
        const px = (state.pointer.x * state.viewport.width) / 2 / scale;
        const py = (state.pointer.y * state.viewport.height) / 2 / scale;
        const dx = data.center[0] - px;
        const dy = data.center[1] - py;
        const d = Math.hypot(dx, dy) || 0.0001;
        const R = 1.35;
        const k = still || (state.pointer.x === 0 && state.pointer.y === 0) ? 0 : Math.pow(Math.max(0, 1 - d / R), 2);

        s.ox = THREE.MathUtils.damp(s.ox, (dx / d) * k * 0.45, 4, dt);
        s.oy = THREE.MathUtils.damp(s.oy, (dy / d) * k * 0.45, 4, dt);
        s.oz = THREE.MathUtils.damp(s.oz, k * 0.6, 4, dt);
        s.rx = THREE.MathUtils.damp(s.rx, (dy / d) * k * 0.7, 4, dt);
        s.ry = THREE.MathUtils.damp(s.ry, -(dx / d) * k * 0.7, 4, dt);

        if (state.clock.elapsedTime > data.delay) s.intro = THREE.MathUtils.damp(s.intro, 0, 2.6, dt);

        g.position.set(
            data.center[0] + s.ox + data.from[0] * s.intro,
            data.center[1] + s.oy + data.from[1] * s.intro,
            data.z + s.oz + data.from[2] * s.intro,
        );
        g.rotation.set(
            data.rest[0] + s.rx + s.intro * 1.6,
            data.rest[1] + s.ry - s.intro * 1.2,
            data.rest[2] + s.intro * 0.9,
        );
    });

    return (
        <group ref={group}>
            <Float speed={still ? 0 : 1.3} rotationIntensity={0.3} floatIntensity={0.35} floatingRange={[-0.03, 0.03]}>
                <mesh geometry={data.geometry}>
                    <MeshTransmissionMaterial
                        buffer={buffer}
                        resolution={16}
                        samples={6}
                        thickness={0.3}
                        ior={1.6}
                        chromaticAberration={0.7}
                        anisotropicBlur={0.05}
                        roughness={0}
                        distortion={0.08}
                        distortionScale={0.4}
                        temporalDistortion={0}
                        color="#f4ece0"
                    />
                </mesh>
            </Float>
        </group>
    );
}

function Glass({ still }: { still: boolean }) {
    const { size, gl } = useThree();
    const shards = useMemo(buildShards, []);
    const scale = Math.min(size.width / ZOOM / (STAGE_W + 0.4), size.height / ZOOM / (STAGE_H + 1.2));

    // ONE render of the backdrop (layer 1) that every piece of glass refracts
    const dpr = gl.getPixelRatio();
    const fbo = useFBO(Math.max(2, Math.round(size.width * dpr)), Math.max(2, Math.round(size.height * dpr)), {
        samples: 4,
    });
    useFrame(({ gl: r, scene, camera }) => {
        const prev = r.getRenderTarget();
        camera.layers.set(BACKDROP_LAYER);
        r.setRenderTarget(fbo);
        r.clear();
        r.render(scene, camera);
        r.setRenderTarget(prev);
        camera.layers.set(0);
    }, -1);

    useEffect(() => () => shards.forEach((s) => s.geometry.dispose()), [shards]);

    return (
        <group scale={scale}>
            <Backdrop />
            {shards.map((s, i) => (
                <Shard key={i} data={s} buffer={fbo.texture} scale={scale} still={still} />
            ))}
        </group>
    );
}

function webglOk() {
    try {
        const c = document.createElement('canvas');
        return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
        return false;
    }
}

export default function NotFoundScene({ eventSource }: { eventSource?: React.RefObject<HTMLElement> }) {
    const [ok, setOk] = useState<boolean | null>(null);
    const [still, setStill] = useState(false);

    useEffect(() => {
        setOk(webglOk());
        setStill(!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    }, []);

    if (ok === null) return null;
    if (!ok) {
        // no WebGL: plain big type instead
        return (
            <div className="w-full h-full grid place-items-center select-none" aria-hidden>
                <div className="font-syne font-extrabold leading-none tracking-[-0.04em] text-fg" style={{ fontSize: 'min(34vw, 55vh)' }}>
                    404<span className="inline-block align-baseline bg-or" style={{ width: '0.17em', height: '0.17em', marginLeft: '0.05em', borderRadius: '0.03em' }} />
                </div>
            </div>
        );
    }

    return (
        <Canvas
            orthographic
            flat
            dpr={[1, 2]}
            camera={{ position: [0, 0, 5], zoom: ZOOM, near: 0.1, far: 20 }}
            style={{ background: BG }}
            eventSource={eventSource?.current ?? undefined}
            eventPrefix="client"
        >
            <color attach="background" args={[BG]} />
            <Glass still={still} />
            <directionalLight intensity={2} position={[0, 0.2, 2]} />
            {/* procedural lighting (no network fetch): white strips plus one orange accent */}
            <Environment resolution={128} frames={1}>
                <Lightformer form="rect" intensity={3} position={[0, 3, 3]} scale={[10, 1.2, 1]} color="#ffffff" />
                <Lightformer form="rect" intensity={1.6} position={[-4, 0, 2]} scale={[1.2, 6, 1]} color="#ffffff" />
                <Lightformer form="rect" intensity={4} position={[4, -1, 2]} scale={[1.5, 6, 1]} color={OR} />
            </Environment>
        </Canvas>
    );
}
