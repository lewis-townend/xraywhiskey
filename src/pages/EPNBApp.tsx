import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { BookOpen, FilePlus2, Pin, PinOff, Search, Trash2, NotebookText, CalendarDays, StickyNote } from 'lucide-react'
import { deleteEPNBNote, listEPNBNotes, saveEPNBNote, type EPNBNote } from '../lib/supabase'

const categories=['General','Reminders','Meetings','Training','Operations','Personal']
export default function EPNBApp(){
 const [notes,setNotes]=useState<EPNBNote[]>([]),[selected,setSelected]=useState<string|null>(null)
 const [title,setTitle]=useState(''),[content,setContent]=useState(''),[category,setCategory]=useState('General'),[pinned,setPinned]=useState(false)
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('All notes'),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function load(){const rows=await listEPNBNotes();setNotes(rows);return rows}
 useEffect(()=>{let live=true;listEPNBNotes().then(rows=>{if(live){setNotes(rows);if(rows[0])choose(rows[0])}}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Could not load your notebook.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[])
 function choose(note:EPNBNote){setSelected(note.id);setTitle(note.title);setContent(note.content);setCategory(note.category);setPinned(note.is_pinned);setNotice('');setError('')}
 function fresh(){setSelected(null);setTitle('');setContent('');setCategory('General');setPinned(false);setNotice('');setError('')}
 const visible=useMemo(()=>notes.filter(n=>(filter==='All notes'||(filter==='Pinned'?n.is_pinned:n.category===filter))&&(n.title+' '+n.content+' '+n.category).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>Number(b.is_pinned)-Number(a.is_pinned)||b.updated_at.localeCompare(a.updated_at)),[notes,search,filter])
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');try{const row=await saveEPNBNote({id:selected??undefined,title:title.trim()||'Untitled note',content,category,is_pinned:pinned});const rows=await load();const saved=rows.find(n=>n.id===row)||rows[0];if(saved)choose(saved);setNotice('Saved to your notebook')}catch(e){setError(e instanceof Error?e.message:'Could not save this note.')}finally{setBusy(false)}}
 async function remove(){if(!selected||!window.confirm('Delete this notebook entry?'))return;setBusy(true);try{await deleteEPNBNote(selected);const rows=await load();if(rows[0])choose(rows[0]);else fresh();setNotice('Entry deleted')}catch(e){setError(e instanceof Error?e.message:'Could not delete this note.')}finally{setBusy(false)}}
 const activeCount=notes.filter(n=>n.category===category).length
 return <div className="wy-epnb">
  <header className="wy-epnb-head"><div className="wy-epnb-brand"><span><BookOpen/></span><div><strong>ePNB</strong><small>Electronic Pocket Notebook</small></div></div><div className="wy-epnb-head-actions"><div className="wy-epnb-private"><span className="wy-epnb-private-dot"/>PRIVATE WORKSPACE</div><button onClick={fresh}><FilePlus2 size={16}/> New note</button></div></header>
  <div className="wy-epnb-layout">
   <aside className="wy-epnb-sidebar">
    <div className="wy-epnb-sidebar-top"><span>YOUR NOTEBOOK</span><strong>{notes.length.toString().padStart(2,'0')} <small>entries</small></strong></div>
    <label className="wy-epnb-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search your notes"/></label>
    <nav className="wy-epnb-filters" aria-label="Notebook filters">
     <button className={filter==='All notes'?'active':''} onClick={()=>setFilter('All notes')}><NotebookText size={15}/> All notes <span>{notes.length}</span></button>
     <button className={filter==='Pinned'?'active':''} onClick={()=>setFilter('Pinned')}><Pin size={15}/> Pinned <span>{notes.filter(n=>n.is_pinned).length}</span></button>
     <div className="wy-epnb-section-label">SECTIONS</div>
     {categories.map(c=><button key={c} className={filter===c?'active':''} onClick={()=>setFilter(c)}><span className={'wy-epnb-category-dot cat-'+c.toLowerCase()}/>{c}<span>{notes.filter(n=>n.category===c).length}</span></button>)}
    </nav>
    <div className="wy-epnb-list-heading">RECENT ENTRIES <span>{visible.length}</span></div>
    <div className="wy-epnb-note-list">{loading?<p className="wy-epnb-muted">Opening notebook…</p>:visible.map(n=><button key={n.id} className={'wy-epnb-note-link'+(selected===n.id?' active':'')} onClick={()=>choose(n)}><span className="wy-epnb-note-title">{n.is_pinned&&<Pin size={12}/>}<strong>{n.title||'Untitled note'}</strong></span><small>{n.category} · {new Date(n.updated_at).toLocaleDateString()}</small><p>{n.content.slice(0,90)||'No additional text'}</p></button>)}{!loading&&!visible.length&&<p className="wy-epnb-muted">No entries here yet.</p>}</div>
   </aside>
   <main className="wy-epnb-main">
    <div className="wy-epnb-mainbar"><div><span>PERSONAL RECORDS</span><strong>{selected?'Edit entry':'New entry'}</strong></div><div className="wy-epnb-main-actions"><span><CalendarDays size={14}/> {new Date().toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}</span>{selected&&<button type="button" className="wy-epnb-delete" onClick={remove} disabled={busy}><Trash2 size={15}/> Delete</button>}</div></div>
    <form className="wy-epnb-editor" onSubmit={save}>
     <div className="wy-epnb-editor-top"><div className="wy-epnb-document-icon"><StickyNote size={19}/></div><div><span>NOTE {selected?'· SAVED ENTRY':'· DRAFT'}</span><small>{selected?'Your existing notebook entry':'A new page in your notebook'}</small></div><button type="button" className={'wy-epnb-pin'+(pinned?' is-pinned':'')} onClick={()=>setPinned(v=>!v)} title={pinned?'Unpin note':'Pin note'}>{pinned?<PinOff size={16}/>:<Pin size={16}/>} {pinned?'Pinned':'Pin note'}</button></div>
     {error&&<p className="wy-epnb-error" role="alert">{error}</p>}{notice&&<p className="wy-epnb-notice" role="status">{notice}</p>}
     <input className="wy-epnb-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Give your note a title…" maxLength={160}/>
     <div className="wy-epnb-meta"><label>NOTE SECTION<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><span>{activeCount} in this section</span></div>
     <textarea className="wy-epnb-content" value={content} onChange={e=>setContent(e.target.value)} placeholder="Start writing… Capture a reminder, meeting notes, useful information or thoughts to return to."/>
     <footer className="wy-epnb-savebar"><div><span className="wy-epnb-save-dot"/><span>Private to your account · Save when ready</span></div><button disabled={busy||(!title.trim()&&!content.trim())}>{busy?'Saving…':'Save note'}</button></footer>
    </form>
   </main>
  </div>
 </div>
}
