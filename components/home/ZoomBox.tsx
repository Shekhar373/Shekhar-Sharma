"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/all";
import React, { useRef } from "react";
import ChromeRing from "../r3f/ChromeRing";

const ZoomBox = () => {
    const boxRef = useRef<HTMLDivElement>(null);
  
    useGSAP(() => {
      const box = boxRef.current!;
      // the small window: centred, 180x80px (same as your h-20 w-45 box)
      const inset = () => {
        const x = (window.innerWidth - 180) / 2;
        const y = (window.innerHeight - 100) / 2;
        return `inset(${y}px ${x}px ${y}px ${x}px)`;
      };
  
      gsap.fromTo(
        box,
        { clipPath: inset,
            // xPercent:2,
            // yPercent:2
         },
        {
          clipPath: "inset(0px 0px 0px 0px)",
          ease: "expo.inout",
          scrollTrigger: { trigger: ".hero", start: "top top", end: "+=100%", scrub: true, pin: true, invalidateOnRefresh: true },
        }
      );
    }, []);
  
    return (
      <div ref={boxRef} className="absolute inset-0 bg-black">
        <ChromeRing />
      </div>
    );
  };

export default ZoomBox;