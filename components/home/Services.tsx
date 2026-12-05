"use client";

/**
 * Services section: light list with a white bar that slides to the hovered row
 * (the row's text flips to black through it), and an accordion (+ / –) that opens one row at a time.
 *
 * Needs: gsap, @gsap/react, Tailwind, and the Archivo (variable, with the width
 * axis) + JetBrains Mono fonts from the design. Pass your own services in
 * `items` or keep the defaults.
 */

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

type Service = { title: string; text: string; tags: string[] };

const DEFAULT_ITEMS: Service[] = [
    {
      title: "Front-end engineering",
      text: "Fast, accessible React and Next.js builds that stay maintainable.",
      tags: ["React", "Next.js", "TypeScript", "Accessibility"],
    },
    {
      title: "Creative direction",
      text: "Concept, art direction and prototyping, from first sketch to launch.",
      tags: ["Concept", "Art direction", "Prototyping", "Motion design"],
    },
    {
      title: "Motion & GSAP",
      text: "Scroll storytelling, page transitions and microinteractions with real weight.",
      tags: ["GSAP", "ScrollTrigger", "Lenis", "Page transitions"],
    },
  {
    title: "WebGL & Three.js",
    text: "Shaders, particles, 3D product views and fluid simulations that run at 60fps.",
    tags: ["Three.js", "React Three Fiber", "GLSL", "Post-processing"],
  },
];

// ---- tweak these ----
const SLIDE_DURATION = 0.7; // how long the bar takes to glide to another row
const SLIDE_EASE = "expo.out"; // try "expo.out", or "back.out(1.2)" for a little overshoot
const OPEN_ON_START = 0; // index of the row open at first, or -1 for none

const display: React.CSSProperties = {
  fontFamily: "'Archivo', sans-serif",
  fontWeight: 900,
  fontStretch: "112%",
  textTransform: "uppercase",
  letterSpacing: "-0.045em",
};
const mono: React.CSSProperties = {
  fontFamily: "'JetBrains Mono', monospace",
  fontWeight: 500,
  textTransform: "uppercase",
};

export default function Services({ items = DEFAULT_ITEMS }: { items?: Service[] }) {
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const panels = useRef<(HTMLDivElement | null)[]>([]);
  const vLines = useRef<(HTMLSpanElement | null)[]>([]);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const openIndex = useRef(OPEN_ON_START);
  const current = useRef<HTMLElement | null>(null); // the row the bar is on
  const api = useRef<{ y: (v: number) => void; h: (v: number) => void } | null>(null);

  const syncBar = () => {
    const row = current.current;
    if (row && api.current) {
      api.current.y(row.offsetTop);
      api.current.h(row.offsetHeight);
    }
  };

  const { contextSafe } = useGSAP(
    () => {
      if (!matchMedia("(hover: hover)").matches) return; // mouse only
      const ul = list.current!;
      const b = bar.current!;

      const y = gsap.quickTo(b, "y", { duration: SLIDE_DURATION, ease: SLIDE_EASE });
      const h = gsap.quickTo(b, "height", { duration: SLIDE_DURATION, ease: SLIDE_EASE });
      api.current = { y, h };

      const onEnter = () => {
        gsap.to(b, { opacity: 1, duration: 0.2, overwrite: "auto" });
      };
      const onMove = (e: PointerEvent) => {
        const row = (e.target as HTMLElement).closest<HTMLElement>("[data-row]");
        if (!row || row === current.current) return;
        if (!current.current) gsap.set(b, { y: row.offsetTop, height: row.offsetHeight }); // first entry: no slide-in from the top
        else {
          y(row.offsetTop);
          h(row.offsetHeight);
        }
        current.current = row;
      };
      const onLeave = () => {
        current.current = null;
        gsap.to(b, { opacity: 0, duration: 0.25, overwrite: "auto" });
      };

      ul.addEventListener("pointerenter", onEnter);
      ul.addEventListener("pointermove", onMove);
      ul.addEventListener("pointerleave", onLeave);
      return () => {
        ul.removeEventListener("pointerenter", onEnter);
        ul.removeEventListener("pointermove", onMove);
        ul.removeEventListener("pointerleave", onLeave);
      };
    },
    { scope: root }
  );

  // open / close one row (accordion); the bar keeps up while rows move
  const toggle = contextSafe((i: number) => {
    const opening = openIndex.current !== i;
    const prev = openIndex.current;
    openIndex.current = opening ? i : -1;

    const run = (idx: number, open: boolean) => {
      const panel = panels.current[idx];
      if (!panel) return;
      gsap.to(panel, {
        height: open ? "auto" : 0,
        duration: 0.6,
        ease: "power3.inOut",
        onUpdate: syncBar,
        onComplete: syncBar,
      });
      gsap.to(vLines.current[idx], { scaleY: open ? 0 : 1, duration: 0.4, ease: "power3.inOut" }); // + becomes –
      buttons.current[idx]?.setAttribute("aria-expanded", String(open));
    };

    if (prev >= 0 && prev !== i) run(prev, false);
    run(i, opening);
  });

  return (
    <section ref={root} id="services" className="bg-[#FCFCFC] pb-10 pt-[120px] text-[#0A0A0A]">
      <div className="mb-11 px-10">
        <span style={mono} className="text-xs tracking-[0.06em] text-[#5c5c5c]">
          (03) — What I do
        </span>
      </div>

      <ul ref={list} className="relative isolate m-0 list-none bg-[#FCFCFC] p-0">
        {/* the sliding bar: white, blended with "difference" so the text under it turns black */}
        <div
          ref={bar}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 z-10 h-0 w-full bg-white opacity-0 mix-blend-difference"
        />

        {items.map((s, i) => (
          <li key={s.title} data-row className="border-t border-[#C9C9C9] last:border-b">
            <button
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              aria-expanded={i === OPEN_ON_START}
              onClick={() => toggle(i)}
              className="flex w-full cursor-pointer flex-wrap items-center gap-x-6 gap-y-3 bg-transparent px-10 py-[34px] text-left text-inherit"
            >
              <span style={mono} className="w-[70px] text-xs text-[#5c5c5c]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span style={display} className="min-w-[320px] flex-[1_1_360px] text-[clamp(34px,3vw,70px)] leading-[0.95]">
                {s.title}
              </span>
              <span style={mono} className="max-w-[340px] flex-[0_1_340px] text-xs leading-[1.6] text-[#5c5c5c]">
                {s.text}
              </span>
              {/* + / – icon */}
              <span className="relative flex h-[46px] w-[46px] flex-none items-center justify-center rounded-full border border-[#8a8a8a]">
                <span className="absolute h-px w-[14px] bg-current" />
                <span
                  ref={(el) => {
                    vLines.current[i] = el;
                  }}
                  className="absolute h-[14px] w-px bg-current"
                  style={{ transform: i === OPEN_ON_START ? "scaleY(0)" : undefined }}
                />
              </span>
            </button>

            {/* the part that opens */}
            <div
              ref={(el) => {
                panels.current[i] = el;
              }}
              className="overflow-hidden"
              style={{ height: i === OPEN_ON_START ? "auto" : 0 }}
            >
              <div className="flex flex-wrap gap-2.5 px-10 pb-10 pl-[134px]">
                {s.tags.map((t) => (
                  <span
                    key={t}
                    style={mono}
                    className="rounded-full border border-[#8a8a8a] px-4 py-[9px] text-[11px] tracking-[0.06em]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="h-[30vh] w-full bg-white"></div>
    </section>
  );
}