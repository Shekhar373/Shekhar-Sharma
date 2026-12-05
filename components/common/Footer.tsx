"use client";

/**
 * Contact + footer: huge headline, a round "Say hello" button that leans toward
 * the pointer (magnetic), email, social links and the bottom bar.
 *
 * Needs gsap + @gsap/react, Tailwind, and the Archivo (variable, width axis) +
 * JetBrains Mono fonts from the design.
 */

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import FluidCursor from "../r3f/FuildCursor";

gsap.registerPlugin(useGSAP);

type Social = { label: string; href: string };

type FooterProps = {
  email?: string;
  name?: string;
  accent?: string; // colour of the round button
  socials?: Social[];
};

const DEFAULT_SOCIALS: Social[] = [
  { label: "GitHub", href: "#" },
  { label: "LinkedIn", href: "#" },
  { label: "X", href: "#" },
  { label: "Instagram", href: "#" },
  { label: "Awwwards", href: "#" },
];

const MAGNET = 0.35; // how far the button leans toward the pointer (0 = off)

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

export default function Footer({
  email = "hello@yourname.com",
  name = "Your Name",
  accent = "#FF4A1C",
  socials = DEFAULT_SOCIALS,
}: FooterProps) {
  const root = useRef<HTMLElement>(null);
  const btn = useRef<HTMLAnchorElement>(null);

  // magnetic "Say hello" button
  useGSAP(
    () => {
      if (!matchMedia("(hover: hover)").matches || !btn.current) return;
      const el = btn.current;
      const x = gsap.quickTo(el, "x", { duration: 0.6, ease: "elastic.out(1, 0.5)" });
      const y = gsap.quickTo(el, "y", { duration: 0.6, ease: "elastic.out(1, 0.5)" });
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        x((e.clientX - (r.left + r.width / 2)) * MAGNET);
        y((e.clientY - (r.top + r.height / 2)) * MAGNET);
      };
      const leave = () => {
        x(0);
        y(0);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      };
    },
    { scope: root }
  );

  return (
    <footer ref={root} id="contact" className="relative bg-[#0A0A0A] px-10 pb-9 pt-[120px] text-[#FCFCFC]">
        <FluidCursor blend="difference" />
      <span style={mono} className="text-xs tracking-[0.06em] text-[#9a9a9a]">
        (04) — Contact
      </span>

      <h2 style={display} className="mt-12 text-[clamp(52px,13vw,262px)] leading-[0.84]">
        <span className="block">Let’s create</span>
        <span className="block pl-[1.1em]">something</span>
        <span className="block">wild</span>
      </h2>

      <a
        ref={btn}
        href={`mailto:${email}`}
        style={{ ...mono, background: accent }}
        className="absolute bottom-[300px] right-[6%] flex h-[clamp(120px,13vw,200px)] w-[clamp(120px,13vw,200px)] items-center justify-center rounded-full text-center text-[13px] leading-normal tracking-[0.08em] text-[#0A0A0A] no-underline"
      >
        Say
        <br />
        hello ↗
      </a>

      <div className="mt-[110px] flex flex-wrap items-end justify-between gap-9">
        <a
          href={`mailto:${email}`}
          style={{ fontFamily: "'Archivo', sans-serif" }}
          className="border-b-2 border-[#FCFCFC] pb-1.5 text-[clamp(24px,3.2vw,48px)] font-semibold tracking-[-0.03em] text-[#FCFCFC] no-underline transition-opacity hover:opacity-60"
        >
          {email}
        </a>
        <ul className="m-0 flex list-none flex-wrap gap-x-10 gap-y-3 p-0">
          {socials.map((s) => (
            <li key={s.label}>
              <a
                href={s.href}
                style={mono}
                className="text-xs tracking-[0.06em] text-[#FCFCFC] no-underline transition-opacity hover:opacity-60"
              >
                {s.label} ↗
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-[90px] flex flex-wrap justify-between gap-3 border-t border-[#2c2c2c] pt-[22px]">
        <span style={mono} className="text-[11px] tracking-[0.06em] text-[#9a9a9a]">
          © {new Date().getFullYear()} {name}. All rights reserved.
        </span>
        <span style={mono} className="text-[11px] tracking-[0.06em] text-[#9a9a9a]">
          Built with Three.js + GSAP
        </span>
        <a
          href="#top"
          style={mono}
          className="text-[11px] tracking-[0.06em] text-[#FCFCFC] no-underline transition-opacity hover:opacity-60"
        >
          Back to top ↑
        </a>
      </div>
    </footer>
  );
}