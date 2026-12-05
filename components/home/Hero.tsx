import React from "react";
import ZoomBox from "./ZoomBox";
import FluidCursor from "../r3f/FuildCursor";

const Hero = () => {
  return (
    <div className="hero h-screen w-full flex flex-col  bg-white text-black pt-10">
      <FluidCursor blend="difference" />
      <div className="text-[10vw] leading-[8vw] tracking-tighter font-black pt-[6vh] p-5 lg:p-10">
        <h1>CREATIVE</h1>
        <h1 className="pl-[23.5vw]">DEVELOPER</h1>
        <div className="flex gap-5 items-center">
          <h1 className="pl-[17vw]">FOR </h1>
          {/* <div className="h-20 w-45 bg-black"> */}
            <ZoomBox />
          {/* </div> */}
          <h1 className="pl-[15vw]"> WEB</h1>
        </div>
      </div>
      <div className="w-[40vw] px-10">
        <h1>
          <span className="pl-15">An</span> independent creative developer
          building immersive, interactive experiences for brands, studios and
          curious people. Based in INDIA, working worldwide since 2025.
        </h1>
      </div>
      <div className="flex flex-col gap-3 pt-10">
        <div className="h-0.5 w-full bg-black"></div>
        <div className="h-2 w-full bg-black"></div>
        <div className="h-4 w-full bg-black"></div>
        <div className="h-6 w-full bg-black"></div>
      </div>
      
    </div>
  );
};

export default Hero;
