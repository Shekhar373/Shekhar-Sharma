import Hero from '@/components/home/Hero'
import ProjectsCard from '@/components/home/ProjectsCard'
import ProjectHeader from '@/components/home/ProjectHeader'
import About from '@/components/About/About'

const page = () => {
  return (
    <div className='min-h-screen w-full bg-black '>
      <Hero />
      <ProjectHeader />
      <ProjectsCard />
      <About />
    </div>
  )
}

export default page