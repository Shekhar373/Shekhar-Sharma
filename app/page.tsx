import Hero from '@/components/home/Hero'
import ProjectsCard from '@/components/home/ProjectsCard'
import Projects from '@/components/home/ProjectText'
import React from 'react'

const page = () => {
  return (
    <div className='min-h-screen w-full bg-black '>
      <Hero />
      <Projects />
      {/* <ProjectsCard /> */}
    </div>
  )
}

export default page