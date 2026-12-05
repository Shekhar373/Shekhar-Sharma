import Hero from '@/components/home/Hero'
import ProjectsCard from '@/components/home/ProjectsCard'
import ProjectHeader from '@/components/home/ProjectHeader'
import About from '@/components/About/About'
import Services from '@/components/home/Services'
import Footer from '@/components/common/Footer'

const page = () => {
  return (
    <div className='min-h-screen w-full bg-black overflow-x-hidden'>
      <Hero />
      <ProjectHeader />
      <ProjectsCard />
      <About />
      <Services />
      <Footer />
    </div>
  )
}

export default page