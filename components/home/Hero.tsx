import React from "react";
import ZoomBox from "./ZoomBox";
import FluidCursor from "../r3f/FuildCursor";

const Hero = () => {
  return (
    <div className="hero h-screen w-full flex flex-col gap-5 p-5 lg:p-10 bg-white text-black">
      <FluidCursor blend="difference" />
      <div className="text-[10vw] leading-[8vw] tracking-tighter font-black pt-[6vh]">
        <h1>CREATIVE</h1>
        <h1 className="pl-[25vw]">DEVELOPER</h1>
        <div className="flex gap-5 items-center">
          <h1 className="pl-[17vw]">FOR </h1>
          {/* <div className="h-20 w-45 bg-black"> */}
            <ZoomBox />
          {/* </div> */}
          <h1 className="pl-[15vw]"> WEB</h1>
        </div>
      </div>
      <div className="w-[23vw] pt-5">
        <h1>
          <span className="pl-15">An</span> independent creative developer
          building immersive, interactive experiences for brands, studios and
          curious people. Based in INDIA, working worldwide since 2025.
        </h1>
      </div>
      <div className="flex items-center justify-between text-sm font-light font-mono border-t border-black/30 pt-5">
        <h1>(SCROLL)</h1>
        <h1>Available for work, [MONTH YEAR]</h1>
        <h1>[CITY] 00:00 [TZ]</h1>
      </div>
      
    </div>
  );
};

export default Hero;
