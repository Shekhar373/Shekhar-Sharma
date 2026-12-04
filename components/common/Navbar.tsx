import React from 'react'

const Navbar = () => {
  return (
    <div className='h-[10vh] w-full text-zinc-400 flex items-center justify-between fixed top-0 z-50 px-10'>
        <h1 className='text-xl font-black'>SHEKHAR</h1>
       <div className='flex gap-2'>
       <h1 className='text-sm font-light font-mono'>WORK</h1>
        <h1 className='text-sm font-light font-mono'>ABOUT</h1>
        <h1 className='text-sm font-light font-mono'>SERVICES</h1>
        <h1 className='text-sm font-light font-mono'>CONTACT</h1>
       </div>
    </div>
  )
}

export default Navbar