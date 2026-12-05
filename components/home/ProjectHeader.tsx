"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger, SplitText } from "gsap/all";
import React, { useRef } from "react";

const ProjectHeader = () => {
  const textRef = useRef(null);

  gsap.registerPlugin(ScrollTrigger, SplitText);

  
useGSAP(() => {
  const split = new SplitText(".text-reveal h1", {
    type: "lines",
    mask: "lines",
  });

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: textRef.current,
      start: "top top",
      end: "+=150%",
      pin: true,
      scrub: true,
      // markers: true,
    },
  });

  // Phase 1: Reveal
  tl.from(split.lines, {
    y: 40,
    opacity: 0,
    rotateX: 90,
    stagger: 0.08,
    ease: "power3.out",
  });

  // Phase 2: Disappear
  tl.to(split.lines, {
    y: -40,
    opacity: 0,
    rotateX: -90,
    stagger: 0.05,
    ease: "power3.in",
  });

  return () => {
    tl.scrollTrigger?.kill();
    tl.kill();
    split.revert();
  };
}, []);


  return (
    <div
      ref={textRef}
      className="text-reveal h-screen w-full bg-black text-white p-10 flex justify-center items-center gap-[40vw]"
    >
      <div className="h-[20vh] w-[25vw] text-right">
        <h1 className="">Featured Works</h1>
      </div>
      <div className="h-[20vh] w-[25vw]">
        <h1 className="text-xl">
          Handcrafted Experiences <br /> for Brands of All Sizes, <br />{" "}
          Worldwide
        </h1>
      </div>{" "}
    </div>
  );
};

export default ProjectHeader;
