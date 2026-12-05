import Hero from '@/components/home/Hero'
import ProjectsCard from '@/components/home/ProjectsCard'
import ProjectHeader from '@/components/home/ProjectHeader'

const page = () => {
  return (
    <div className='min-h-screen w-full bg-black '>
      <Hero />
      <ProjectHeader />
      <ProjectsCard />
    </div>
  )
}

export default page