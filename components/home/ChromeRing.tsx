"use client";

/**
 * ChromeRing: a black chrome ring (or torus knot) for the hero box.
 * three.js + React Three Fiber + drei.
 *
 *   npm i three @react-three/fiber @react-three/drei
 *   npm i -D @types/three
 *
 * The parent needs `position: relative; overflow: hidden; background: #000`.
 * The ring scales to the parent's size every frame, so it grows with a box that
 * expands on scroll (GSAP scrub) while the canvas itself never resizes:
 *
 *   <div style={{ position: "relative", width: 360, height: 160, background: "#000" }}>
 *     <ChromeRing />
 *   </div>
 *
 * Lighting is built from drei <Lightformer> softboxes, so nothing has to be
 * downloaded. To use a real HDRI instead (e.g. from polyhaven.com), pass
 * `hdri="/studio.hdr"` and put the file in your public folder.
 */

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";

// ---- tweak these -----------------------------------------------------------
const RING_RADIUS = 1; // size of the ring
const TUBE_RADIUS = 0.32; // thickness of the ring (0.2 thin, 0.4 chunky)
const TILT = 0.55; // how far the ring leans toward the viewer (radians)
const SPIN_SPEED = 0.18; // (unused: a ring turning flat looks identical)
const IDLE_SPEED = 0.2; // constant slow turn, radians per second (0.2 = one turn every ~31 s)
const MOUSE_LEAN = 0.35; // how far it leans toward the mouse (radians)
const LEAN_EASE = 4; // how quickly it follows the mouse (higher = snappier)
const ROUGHNESS = 0.02; // 0 = perfect mirror, 0.2 = brushed
const REFLECTIONS = 1.0; // strength of the reflections
const SCROLL_TURNS = 1; // full turns while the box opens (1 = one 360, 2 = two...)
const FADE_AFTER_OPEN = 0.99; // the ring fades out once the box is this open (1 = fully)
const FADE_SPEED = 3; // how fast it fades (higher = quicker)
const END_FILL = 0.5; // ring size when the box is fully open (1 = fills it, 0.5 = half)
const BODY_COLOR = "#ffffff"; // base colour of the metal (white = bright polished silver)
// ---------------------------------------------------------------------------

type Variant = "ring" | "knot";

type ChromeRingProps = {
  /** "ring" = smooth torus, "knot" = twisted torus knot */
  variant?: Variant;
  /** Path to an .hdr file. Leave empty to use the built-in softbox lighting */
  hdri?: string;
  /** Pointer lean + spin. Turned off automatically for "reduce motion" */
  interactive?: boolean;
  /**
   * true (default): the canvas stays a fixed full-viewport size, centred in the
   * parent and clipped by it. The ring scales with the parent's size, so a box
   * that grows on scroll (GSAP scrub) never resizes the WebGL canvas.
   * false: the canvas simply fills the parent (fine for a box that never resizes).
   */
  fixedCanvas?: boolean;
  /**
   * Drive the ring yourself (e.g. from a GSAP timeline). Tween the numbers on
   * this object; the ring reads them every frame, so React never re-renders.
   *   spin    full turns around the vertical axis (1 = one 360)
   *   x, y    offset from the middle of the visible window, -1..1 (1 = half a screen)
   *   scale   size multiplier on top of the automatic fit (1 = normal)
   *   opacity 0..1
   * When given, it replaces the built-in spin-on-open and fade-after-open.
   */
  controls?: React.MutableRefObject<RingControls>;
  /** Transparent canvas (no black behind the ring). Use it when the ring floats over page content */
  transparent?: boolean;
};

export type RingControls = { spin: number; x: number; y: number; scale: number; opacity: number };

/** The part of `el` that is actually visible: its clip-path inset(...) window, limited to the screen */
function visibleRect(el: HTMLElement, r: DOMRect) {
  let left = r.left, top = r.top, right = r.right, bottom = r.bottom;
  const m = /inset\(([^)]*)\)/.exec(getComputedStyle(el).clipPath || "");
  if (m) {
    const parts = m[1].split("round")[0].trim().split(/\s+/);
    if (parts[0]) {
      const num = (v: string, of: number) => (v.endsWith("%") ? (parseFloat(v) / 100) * of : parseFloat(v) || 0);
      const [t, rt = t, b = t, l = rt] = parts;
      top += num(t, r.height);
      right -= num(rt, r.width);
      bottom -= num(b, r.height);
      left += num(l, r.width);
    }
  }
  // Never fit to more than one screen (e.g. a hero taller than the window), but keep
  // the rect where it really is. Do NOT clip it to the screen: when the hero
  // scrolls away the ring must keep its size and spin, not shrink or reverse.
  const w = Math.min(right - left, window.innerWidth);
  const h = Math.min(bottom - top, window.innerHeight);
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  return new DOMRect(cx - w / 2, cy - h / 2, Math.max(1, w), Math.max(1, h));
}

function Ring({
  variant,
  interactive,
  boxRef,
  wrapRef,
  fixed,
  controls,
}: {
  controls?: React.MutableRefObject<RingControls>;
  variant: Variant;
  fixed: boolean;
  interactive: boolean;
  boxRef: React.RefObject<HTMLElement | null>;
  wrapRef: React.RefObject<HTMLElement | null>;
}) {
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.Mesh>(null);
  const mouse = useRef({ x: 0, y: 0 });
  const fade = useRef(1);
  const scrollAngle = useRef(0); // the scroll-driven spin
  const idleAngle = useRef(0); // the constant slow spin

  // mouse position across the whole window (the canvas itself is small)
  useEffect(() => {
    if (!interactive) return;
    const onMove = (e: PointerEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [interactive]);

  useFrame(({ viewport }, delta) => {
    const g = group.current;
    const m = mesh.current;
    if (!g || !m) return;
    const dt = Math.min(delta, 0.1);

    // Place and size the ring from the *on-screen rectangles* of the box and the
    // canvas, read every frame. That keeps it locked to the middle of the box
    // wherever the box is (scrolling, pinned, scaled, clip-path scrubbed...).
    let open = 0; // 0 = small box ... 1 = fully open
    const box = boxRef.current;
    const wrap = wrapRef.current;
    if (box && wrap) {
      // If the box is zoomed with a CSS transform (GSAP scaleX/scaleY), undo that
      // scale on the canvas so the WebGL view is never stretched or blurred. The
      // ring is then sized from the box's on-screen rectangle instead.
      const br0 = box.getBoundingClientRect();
      const sx = box.offsetWidth ? br0.width / box.offsetWidth : 1;
      const sy = box.offsetHeight ? br0.height / box.offsetHeight : 1;
      const br = visibleRect(box, br0);
      if (fixed) {
        // centre the canvas on the visible part of the box (not the box itself),
        // so a box that is taller/wider than the screen can never crop the ring
        const ox = (br.left + br.width / 2 - (br0.left + br0.width / 2)) / (sx || 1);
        const oy = (br.top + br.height / 2 - (br0.top + br0.height / 2)) / (sy || 1);
        wrap.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px)) scale(${1 / (sx || 1)}, ${1 / (sy || 1)})`;
      }

      const wr = wrap.getBoundingClientRect();
      const wx = viewport.width / wr.width; // world units per screen px
      const wy = viewport.height / wr.height;
      const dx = br.left + br.width / 2 - (wr.left + wr.width / 2);
      const dy = br.top + br.height / 2 - (wr.top + wr.height / 2);
      const c = controls?.current;
      g.position.set(dx * wx + (c ? c.x * viewport.width * 0.5 : 0), -dy * wy + (c ? c.y * viewport.height * 0.5 : 0), 0);
      // 1 in the small box, easing down to END_FILL as the box opens to full screen
      open = Math.min(1, (br.width * br.height) / (window.innerWidth * window.innerHeight));
      const fill = 1 + (END_FILL - 1) * open;
      g.scale.setScalar(Math.max(0.0001, Math.min((br.height * wy) / 2.95, (br.width * wx) / 3.2) * fill * (c ? c.scale : 1)));
    } else {
      g.scale.setScalar(Math.min(viewport.height / 2.95, viewport.width / 3.2));
    }

    // lean toward the mouse (damped)
    const tx = TILT + mouse.current.y * MOUSE_LEAN;
    const ty = mouse.current.x * MOUSE_LEAN;
    const k = 1 - Math.exp(-LEAN_EASE * dt);
    g.rotation.x += (tx - g.rotation.x) * k;
    g.rotation.y += (ty - g.rotation.y) * k;

    const c = controls?.current;
    if (c) {
      // you are in charge: spin / opacity come from your timeline
      scrollAngle.current += (c.spin * Math.PI * 2 - scrollAngle.current) * (1 - Math.exp(-12 * dt));
      if (wrap) wrap.style.opacity = String(c.opacity < 0.003 ? 0 : c.opacity);
    } else {
      // built-in: fade out once the box is fully open
      const fadeTarget = open >= FADE_AFTER_OPEN ? 0 : 1;
      fade.current += (fadeTarget - fade.current) * (1 - Math.exp(-FADE_SPEED * dt));
      if (wrap) wrap.style.opacity = String(fade.current < 0.003 ? 0 : fade.current);

      // built-in: one 360 as the box opens
      const target = open * SCROLL_TURNS * Math.PI * 2;
      scrollAngle.current += (target - scrollAngle.current) * (1 - Math.exp(-12 * dt));
    }

    // constant slow turn around the ring's vertical axis, on top of the scroll spin.
    // (Spinning a ring flat on its own centre axis would look like nothing, so it turns
    // like a coin: you see the metal reflections sweep across it.)
    if (interactive) idleAngle.current += IDLE_SPEED * dt;
    m.rotation.y = scrollAngle.current + idleAngle.current;
  });

  return (
    <group ref={group} rotation={[TILT, 0, 0]}>
      <mesh ref={mesh}>
        {variant === "ring" ? (
          <torusGeometry args={[RING_RADIUS, TUBE_RADIUS, 128, 256]} />
        ) : (
          <torusKnotGeometry args={[0.8, 0.24, 360, 72, 2, 3]} />
        )}
        <meshPhysicalMaterial
          color={BODY_COLOR}
          metalness={1}
          roughness={ROUGHNESS}
          envMapIntensity={REFLECTIONS}
          clearcoat={1}
          clearcoatRoughness={0.03}
        />
      </mesh>
    </group>
  );
}

/**
 * Polished-silver studio: a bright white room with a few black cards in it.
 * Chrome only shows what it reflects, so big white areas give the bright metal
 * and the black cards give the deep dark bands you see on real chrome.
 */
function Studio() {
  const black = <meshBasicMaterial color="#000" side={THREE.DoubleSide} toneMapped={false} />;
  return (
    <Environment resolution={1024} frames={1}>
      <color attach="background" args={["#303030"]} />
      {/* bright white softboxes: overhead + both sides + front */}
      <Lightformer form="rect" intensity={5} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[14, 8, 1]} />
      <Lightformer form="rect" intensity={4} position={[-6, 1, 1]} rotation-y={Math.PI / 2} scale={[10, 6, 1]} />
      <Lightformer form="rect" intensity={4} position={[6, 1, 1]} rotation-y={-Math.PI / 2} scale={[10, 6, 1]} />
      <Lightformer form="rect" intensity={3} position={[0, 1.5, 7]} rotation-y={Math.PI} scale={[9, 1.4, 1]} />
      {/* black cards: they become the dark bands in the metal */}
      {/* soft grey floor so the underside isn't dead black */}
      <Lightformer form="rect" intensity={2} position={[0, -4, 1]} rotation-x={-Math.PI / 2} scale={[14, 5, 1]} />
      <mesh position={[-3.2, 1.5, -4]} rotation-y={0.5} scale={[1.1, 9, 1]}>
        <planeGeometry />
        {black}
      </mesh>
      <mesh position={[3.4, 0.5, -4]} rotation-y={-0.5} scale={[0.8, 9, 1]}>
        <planeGeometry />
        {black}
      </mesh>
      <mesh position={[0, 2.6, -6]} scale={[16, 1.1, 1]}>
        <planeGeometry />
        {black}
      </mesh>
    </Environment>
  );
}

export default function ChromeRing({
  variant = "ring",
  hdri,
  interactive = true,
  fixedCanvas = true,
  controls,
  transparent = false,
}: ChromeRingProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(true);
  const [motion, setMotion] = useState(true);

  // pause rendering when scrolled out of view (saves battery and GPU)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const parent = el.parentElement;
    box.current = parent;
    // the wrapper is positioned against the parent, so make sure it can be
    if (parent && getComputedStyle(parent).position === "static") parent.style.position = "relative";
    if (parent) parent.style.overflow = "hidden";
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // respect "reduce motion"
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotion(!mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <div
      ref={wrap}
      style={
        fixedCanvas
          ? { position: "absolute", left: "50%", top: "50%", width: "100vw", height: "100vh", transform: "translate(-50%, -50%)" }
          : { position: "absolute", inset: 0 }
      }
    >
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, fixedCanvas ? 1.5 : 1.75]}
        camera={{ position: [0, 0, 4.2], fov: 35 }}
        gl={{ antialias: true, alpha: transparent, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.setClearColor("#000000", transparent ? 0 : 1);
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.1;
        }}
        style={{ pointerEvents: "none" }}
      >
        <Suspense fallback={null}>
          {hdri ? <Environment files={hdri} /> : <Studio />}
          <Ring variant={variant} interactive={interactive && motion} boxRef={box} wrapRef={wrap} fixed={fixedCanvas} controls={controls} />
        </Suspense>
      </Canvas>
    </div>
  );
}