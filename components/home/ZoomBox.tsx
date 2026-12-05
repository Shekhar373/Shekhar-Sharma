"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ChromeRing, { type RingControls } from "../r3f/ChromeRing";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// the small window at the start (same numbers you had)
const BOX_W = 180;
const BOX_H = 100;
// must match END_FILL at the top of ChromeRing.tsx
const END_FILL = 0.5;
// the section right after the hero (100vh). Give it this class.
const NEXT = ".next-section";

const fit = (w: number, h: number) => Math.min(h / 2.95, w / 3.2);

const ZoomBox = () => {
  const boxRef = useRef<HTMLDivElement>(null);
  const ctrl = useRef<RingControls>({
    spin: 0,
    x: 0,
    y: 0,
    scale: 1,
    opacity: 1,
  });
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useGSAP(() => {
    const box = boxRef.current!;

    const inset = () => {
      const x = (window.innerWidth - BOX_W) / 2;
      const y = (window.innerHeight - BOX_H) / 2;
      return `inset(${y}px ${x}px ${y}px ${x}px)`;
    };

    // ring size at the start, as a multiplier of its full-screen size
    const startScale = () =>
      fit(BOX_W, BOX_H) / (fit(innerWidth, innerHeight) * END_FILL);

    // 1) hero: clip-path opens, ring grows from the small box and does its 360
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".hero",
        start: "top top",
        end: "+=150%",
        scrub: true,
        pin: true,
        invalidateOnRefresh: true,
      },
    });
    tl.fromTo(
      box,
      { clipPath: inset },
      { clipPath: "inset(0px 0px 0px 0px)", ease: "expo.inOut", duration: 1 },
      0,
    ).fromTo(
      ctrl.current,
      { scale: startScale, spin: 0, x: 0, y: 0, opacity: 1 },
      { scale: 1, spin: 1, ease: "none", duration: 1 },
      0,
    );

    // 2) next section (100vh): ring stays, then fades to 0 by the end of it
    gsap
      .timeline({
        scrollTrigger: {
          trigger: NEXT,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      })
      .to({}, { duration: 0.01 }) // stays fully visible
      .to(ctrl.current, { opacity: 0, duration: 0.03, ease: "expo.out" }); // then vanishes
  }, []);

  return (
    <>
      {/* the black clipped box: only the background + your text now */}
      <div
        ref={boxRef}
        className="absolute z-[60] inset-0 bg-black text-white"
      ></div>

      {/* the ring floats above everything. In a portal so the pinned hero can't affect it */}
      {mounted &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-30">
            <ChromeRing controls={ctrl} transparent />
          </div>,
          document.body,
        )}
    </>
  );
};

export default ZoomBox;
