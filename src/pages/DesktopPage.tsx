import { useEffect, useState } from 'react'
import { AppWindow, Folder, Mail, Power, Search, Settings, Wifi, Volume2 } from 'lucide-react'
import XW365Page from './XW365Page'

type AppId = 'xw365' | 'files' | 'settings'
type DesktopWindow = { id: AppId; title: string; minimized: boolean; maximized: boolean }
const appDetails: Record<AppId,{title:string;description:string}> = {
  xw365: { title:'XW365 Mail', description:'Internal community email' },
  files: { title:'File Explorer', description:'Your WYRPC workspace' },
  settings: { title:'Settings', description:'Desktop preferences' },
}
export default function DesktopPage({ initialApp }: { initialApp?: AppId }) {
  const [windows,setWindows]=useState<DesktopWindow[]>([])
  const [startOpen,setStartOpen]=useState(false)
  const [clock,setClock]=useState(new Date())
  const [selected,setSelected]=useState<AppId|null>(null)
  useEffect(()=>{const timer=window.setInterval(()=>setClock(new Date()),30000);return()=>window.clearInterval(timer)},[])
  useEffect(()=>{if(initialApp)setWindows([{id:initialApp,title:appDetails[initialApp].title,minimized:false,maximized:true}])},[initialApp])
  function launch(id:AppId){setWindows(current=>current.some(w=>w.id===id)?current.map(w=>w.id===id?{...w,minimized:false}:w):[...current,{id,title:appDetails[id].title,minimized:false,maximized:true}]);setStartOpen(false);setSelected(null)}
  function close(id:AppId){setWindows(current=>current.filter(w=>w.id!==id))}
  function minimize(id:AppId){setWindows(current=>current.map(w=>w.id===id?{...w,minimized:true}:w))}
  function toggleMax(id:AppId){setWindows(current=>current.map(w=>w.id===id?{...w,maximized:!w.maximized}:w))}
  const active=windows.filter(w=>!w.minimized)[windows.filter(w=>!w.minimized).length-1]
  return <div className="wy-laptop-stage"><div className="wy-laptop"><div className="wy-laptop-screen"><div className="wy-desktop" onClick={()=>{if(startOpen)setStartOpen(false)}}>
    <div className="wy-desktop-wallpaper" aria-hidden="true"><div className="wy-wallpaper-glow"/><div className="wy-wallpaper-ribbon"/></div>
    <div className="wy-desktop-shortcuts" aria-label="Desktop apps">
      <button className={selected==='xw365'?'wy-desktop-shortcut is-selected':'wy-desktop-shortcut'} onClick={e=>{e.stopPropagation();setSelected('xw365')}} onDoubleClick={e=>{e.stopPropagation();launch('xw365')}}><span className="wy-shortcut-icon wy-shortcut-mail"><Mail/></span><span>XW365 Mail</span></button>
      <button className="wy-desktop-shortcut" onClick={e=>{e.stopPropagation();launch('files')}}><span className="wy-shortcut-icon"><Folder/></span><span>File Explorer</span></button>
      <button className="wy-desktop-shortcut" onClick={e=>{e.stopPropagation();launch('settings')}}><span className="wy-shortcut-icon"><Settings/></span><span>Settings</span></button>
      <button className="wy-desktop-shortcut wy-desktop-shortcut--future" disabled><span className="wy-shortcut-icon"><AppWindow/></span><span>More apps soon</span></button>
    </div>
    <div className="wy-desktop-welcome"><span>WYRPC WORKSPACE</span><h1>Your community desktop</h1><p>One place for the tools and apps that support your work in WYRPC.</p><button onClick={e=>{e.stopPropagation();launch('xw365')}}><Mail size={17}/> Open XW365 Mail</button></div>
    {windows.map(win=>!win.minimized&&<section key={win.id} className={'wy-app-window'+(win.maximized?' is-maximized':'')} aria-label={win.title}>
      <header className="wy-app-titlebar"><div className="wy-app-title"><span className="wy-app-title-icon">{win.id==='xw365'?<Mail size={17}/>:win.id==='files'?<Folder size={17}/>:<Settings size={17}/>}</span><strong>{win.title}</strong></div><div className="wy-window-controls"><button aria-label="Minimise" onClick={()=>minimize(win.id)}>—</button><button aria-label={win.maximized?'Restore':'Maximise'} onClick={()=>toggleMax(win.id)}>{win.maximized?'▢':'□'}</button><button className="wy-window-close" aria-label="Close" onClick={()=>close(win.id)}>×</button></div></header>
      <div className="wy-app-window-content">{win.id==='xw365'?<XW365Page/>:win.id==='files'?<div className="wy-placeholder-app"><Folder size={42}/><h2>File Explorer</h2><p>Your WYRPC file workspace will live here.</p><span>More desktop apps can be added here in future.</span></div>:<div className="wy-placeholder-app"><Settings size={42}/><h2>Desktop Settings</h2><p>Desktop preferences will be added here.</p></div>}</div>
    </section>)}
    {startOpen&&<section className="wy-start-menu" onClick={e=>e.stopPropagation()}><div className="wy-start-search"><Search size={17}/><span>Search apps and settings</span></div><div className="wy-start-heading"><strong>Pinned</strong><span>All apps　›</span></div><div className="wy-start-pins"><button onClick={()=>launch('xw365')}><span className="wy-shortcut-icon wy-shortcut-mail"><Mail/></span>XW365</button><button onClick={()=>launch('files')}><span className="wy-shortcut-icon"><Folder/></span>File Explorer</button><button onClick={()=>launch('settings')}><span className="wy-shortcut-icon"><Settings/></span>Settings</button></div><div className="wy-start-footer"><span>WYRPC Desktop</span><button aria-label="Power options"><Power size={18}/></button></div></section>}
    <footer className="wy-taskbar" onClick={e=>e.stopPropagation()}><button className={'wy-taskbar-start'+(startOpen?' is-active':'')} aria-label="Start" onClick={()=>setStartOpen(v=>!v)}><span className="wy-windows-mark"><i/><i/><i/><i/></span></button><button className="wy-taskbar-search" onClick={()=>setStartOpen(true)}><Search size={16}/><span>Search</span></button><div className="wy-taskbar-apps">{(['xw365','files','settings'] as AppId[]).map(id=><button key={id} className={'wy-taskbar-app'+(active?.id===id?' is-active':'')+(windows.some(w=>w.id===id)?' is-running':'')} title={appDetails[id].title} onClick={()=>windows.some(w=>w.id===id&&!w.minimized)?minimize(id):launch(id)}>{id==='xw365'?<Mail/>:id==='files'?<Folder/>:<Settings/>}</button>)}</div><div className="wy-taskbar-tray"><Wifi/><Volume2/><div className="wy-taskbar-clock">{clock.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}<small>{clock.toLocaleDateString([], {day:'2-digit',month:'short'})}</small></div></div></footer>
  </div></div><div className="wy-laptop-base"><span className="wy-laptop-notch"/></div></div></div>
}
