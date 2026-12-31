import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'

export default function BackToTop() {
  const [visible,setVisible] = useState(false)
  const [progress,setProgress] = useState(0)
  useEffect(()=>{
    const update=()=>{
      const max=document.documentElement.scrollHeight-window.innerHeight
      setVisible(window.scrollY>320)
      setProgress(max>0?Math.min(100,Math.max(0,window.scrollY/max*100)):0)
    }
    update()
    window.addEventListener('scroll',update,{passive:true})
    window.addEventListener('resize',update)
    return ()=>{window.removeEventListener('scroll',update);window.removeEventListener('resize',update)}
  },[])
  if(!visible)return null
  return <button type="button" className="back-to-top" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})} aria-label={`Back to top. Page scroll progress ${Math.round(progress)} percent.`}>
    <span className="back-to-top-progress" style={{width:`${progress}%`}} aria-hidden="true"/><ArrowUp size={18}/><span>Back to top</span>
  </button>
}
