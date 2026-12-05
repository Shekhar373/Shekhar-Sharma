import React from "react";

const AboutText = () => {
  return (
    <div className="h-[140vh] flex items-center">
      <div className="h-screen w-full p-10">
      <div className="h-1/2 w-full flex">
        <div className="h-full w-1/4">
          <h1 className="font-mono text-lg text-zinc-500">About</h1>
        </div>
        <div className="h-full w-3/4 pl-5">
          <h1 className="text-5xl font-medium">
            I'm a creative developer working between design and engineering,
            turning bold ideas into fast, tactile websites. <span className="text-zinc-400">I care about motion,
            craft and the small details that make people lean in.</span>
          </h1>
        </div>
      </div>
      <div className="h-1/2 w-full flex">
        <div className="h-full w-1/4">
          <img
            className="h-full w-full object-cover rounded-lg"
            src="https://i.pinimg.com/736x/43/51/8b/43518b6600e1c72b007a0e56e6562403.jpg"
            alt=""
          />
        </div>
        <div className="h-full w-3/4 flex items-end justify-between px-5">
          <div className="border-t border-black/70 pt-5">
            <h1 className="text-7xl font-bold">00+</h1>
            <h1 className="text-zinc-500 text-sm">Years of experience</h1>
          </div>
          <div className="border-t border-black/70 pt-5">
            <h1 className="text-7xl font-bold">00+</h1>
            <h1 className="text-zinc-500 text-sm">Projects shipped</h1>
          </div>
          <div className="border-t border-black/70 pt-5">
            <h1 className="text-7xl font-bold">00+</h1>
            <h1 className="text-zinc-500 text-sm">Happy costumers</h1>
          </div>
          <div className="border-t border-black/70 pt-5">
            <h1 className="text-7xl font-bold">00+</h1>
            <h1 className="text-zinc-500 text-sm">Awards & Mentions</h1>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};

export default AboutText;
