import React from "react";

const ProjectsCard = () => {

  type project = {
    id:number;
    src:string;
    top:string;
    left:string;
    width:string;
    height:string;
    speed:string;
  }

  const projects:project[] =  [
    {
      id: 1,
      src: "https://i.pinimg.com/1200x/f0/e9/a1/f0e9a10b372f4ba24dad94217636fb26.jpg",
      top: "3%",
      left: "55%",
      width: "clamp(300px, 35vw, 550px)",
      height: "clamp(220px, 90vh, 450px)",
      speed:"1"
    },

    {
      id: 2,
      src: "https://i.pinimg.com/1200x/00/a7/3c/00a73c8dd2d7a878ed52be3d3bb5d4b1.jpg",
      top: "28%",
      left: "12%",
      width: "clamp(280px, 30vw, 480px)",
      height: "clamp(220px, 70vh, 420px)",
      speed:"1.5"
    },

    {
      id: 3,
      src: "https://i.pinimg.com/736x/5c/d1/e3/5cd1e373230665793d3adf3636ddb760.jpg",
      top: "52%",
      left: "55%",
      width: "clamp(300px, 30vw, 520px)",
      height: "clamp(220px, 60vh, 430px)",
       speed:"0.9"
    },

    {
      id: 4,
      src: "https://i.pinimg.com/1200x/f1/be/c9/f1bec96a457a5672965e027601e74fa8.jpg",
      top: "70%",
      left: "10%",
      width: "clamp(300px, 30vw, 580px)",
      height: "clamp(220px, 70vh, 480px)",
      speed:"1.5"
    },
  ];

  return (
    <main>
        <section className="relative h-[300vh] w-full overflow-hidden">
      {projects.map((project) => (
        <div
          key={project.id}
          className={`experiment-${project.id} absolute will-change-transform`}
          style={{
            top: project.top,
            left: project.left,
            width: project.width,
            height: project.height,
          }}
        >
          <div data-speed={project.speed} className="group relative h-full w-full rounded-lg">
            <div data-speed="0" className="h-full w-full">
            <img
              src={project.src}
              alt={`Project ${project.id}`}
              className="h-full w-full object-cover"
            />
            </div>
          </div>
        </div>
      ))}
    </section>
    </main>
  );
};

export default ProjectsCard;