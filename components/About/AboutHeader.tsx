"use client"

import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import React, { useRef } from 'react'

const AboutHeader = () => {

    // const containerRef = useRef(null)

    // useGSAP(() => {
    //     gsap.to(containerRef.current, {
    //       backgroundColor: "#ffffff",
    //       ease: "none",
    //       scrollTrigger: {
    //         trigger: containerRef.current,
    //         start: "top top",
    //         end: "+=50%",   
    //         scrub: true,
    //         markers: true,
    //       },
    //     });
    //   }, { scope: containerRef });

  return (
    <div className='h-screen w-full flex justify-center items-center gap-20'>
        <img className='h-[30vh] w-[22vw] rounded-lg mb-[20vh] object-cover' src="https://i.pinimg.com/1200x/35/bb/02/35bb0285570667b4b3d925f1cf75599e.jpg" alt="" />
        <img className='h-[80vh] w-[35vw] rounded-lg object-cover' src="https://i.pinimg.com/1200x/e1/0c/12/e10c12533fbe86d423ed0aa67f9d9b21.jpg" alt="" />
        <img className='h-[30vh] w-[20vw] rounded-lg object-cover mt-[20vh]' src="https://i.pinimg.com/736x/95/a4/c8/95a4c8c127a398eb3c2aaed4fb0a3929.jpg" alt="" />
    </div>
  )
}

export default AboutHeader