import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { BookOpen, FilePlus2, Pin, PinOff, Search, Trash2 } from 'lucide-react'
import { deleteEPNBNote, listEPNBNotes, saveEPNBNote, type EPNBNote } from '../lib/supabase'

const categories=['General','Reminders','Meetings','Training','Operations','Personal']
export default function EPNBApp(){
 const [notes,setNotes]=useState<EPNBNote[]>([]),[selected,setSelected]=useState<string|null>(null)
 const [title,setTitle]=useState(''),[content,setContent]=useState(''),[category,setCategory]=useState('General'),[pinned,setPinned]=useState(false)
 const [search,setSearch]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function load(){const rows=await listEPNBNotes();setNotes(rows);return rows}
 useEffect(()=>{let live=true;listEPNBNotes().then(rows=>{if(live){setNotes(rows);if(rows[0])choose(rows[0])}}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Could not load your notebook.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[])
 function choose(note:EPNBNote){setSelected(note.id);setTitle(note.title);setContent(note.content);setCategory(note.category);setPinned(note.is_pinned);setNotice('')}
 function fresh(){setSelected(null);setTitle('');setContent('');setCategory('General');setPinned(false);setNotice('')}
 const visible=useMemo(()=>notes.filter(n=>(n.title+' '+n.content+' '+n.category).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>Number(b.is_pinned)-Number(a.is_pinned)||b.updated_at.localeCompare(a.updated_at)),[notes,search])
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');try{const row=await saveEPNBNote({id:selected??undefined,title:title.trim()||'Untitled note',content,category,is_pinned:pinned});const rows=await load();const saved=rows.find(n=>n.id===row)||rows[0];if(saved)choose(saved);setNotice('Note saved.')}catch(e){setError(e instanceof Error?e.message:'Could not save this note.')}finally{setBusy(false)}}
 async function remove(){if(!selected||!window.confirm('Delete this notebook entry?'))return;setBusy(true);try{await deleteEPNBNote(selected);const rows=await load();if(rows[0])choose(rows[0]);else fresh();setNotice('Note deleted.')}catch(e){setError(e instanceof Error?e.message:'Could not delete this note.')}finally{setBusy(false)}}
 async function togglePin(){setPinned(v=>!v)}
 return <div className="wy-epnb"><header className="wy-epnb-head"><div className="wy-epnb-brand"><span><BookOpen/></span><div><strong>ePNB</strong><small>Electronic Pocket Notebook</small></div></div><div className="wy-epnb-head-actions"><span>PRIVATE MEMBER NOTES</span><button onClick={fresh}><FilePlus2 size={16}/> New entry</button></div></header>
 <div className="wy-epnb-layout"><aside className="wy-epnb-sidebar"><label className="wy-epnb-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a note"/></label><div className="wy-epnb-list-heading">YOUR NOTEBOOK <span>{visible.length}</span></div>{loading?<p className="wy-epnb-muted">Opening notebook…</p>:visible.map(n=><button key={n.id} className={'wy-epnb-note-link'+(selected===n.id?' active':'')} onClick={()=>choose(n)}><span>{n.is_pinned&&<Pin size={12}/>}<strong>{n.title||'Untitled note'}</strong></span><small>{n.category} · {new Date(n.updated_at).toLocaleDateString()}</small><p>{n.content.slice(0,82)||'No additional text'}</p></button>)}{!loading&&!visible.length&&<p className="wy-epnb-muted">No notes found. Create a new entry to get started.</p>}</aside>
 <form className="wy-epnb-editor" onSubmit={save}><div className="wy-epnb-paper-top"><span>WYRPC · MEMBER NOTEBOOK</span><div><button type="button" title={pinned?'Unpin note':'Pin note'} onClick={togglePin}>{pinned?<PinOff size={16}/>:<Pin size={16}/>} {pinned?'Unpin':'Pin'}</button>{selected&&<button type="button" className="danger" onClick={remove}><Trash2 size={16}/> Delete</button>}</div></div>
 {error&&<p className="wy-epnb-error" role="alert">{error}</p>}{notice&&<p className="wy-epnb-notice" role="status">{notice}</p>}
 <input className="wy-epnb-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Give this entry a title" maxLength={160}/>
 <div className="wy-epnb-meta"><label>SECTION<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><span>{selected?'Existing entry':'New entry'}</span></div>
 <textarea className="wy-epnb-content" value={content} onChange={e=>setContent(e.target.value)} placeholder="Write a note, reminder, meeting summary, or anything you need to keep handy…" />
 <footer className="wy-epnb-savebar"><span>Only you can view and edit your notebook entries.</span><button disabled={busy||(!title.trim()&&!content.trim())}>{busy?'Saving…':'Save entry'}</button></footer></form></div></div>
}
