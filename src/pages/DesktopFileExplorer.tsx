import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, FileText, Folder, FolderOpen, Presentation, Search, ShieldCheck } from 'lucide-react'
import { listCommunityLibraryFolders, listCommunityLibraryItems, type CommunityLibraryFolder, type CommunityLibraryItem } from '../lib/supabase'

function formatOf(item: CommunityLibraryItem) {
  const source = (item.published_url || '').toLowerCase()
  if (source.includes('/presentation/') || source.includes('slides.google.com') || source.endsWith('.pptx') || /slide|presentation/i.test(item.title)) return 'slides'
  if (source.endsWith('.docx') || source.includes('/document/') || /document|policy|guidance|handbook/i.test(item.title)) return 'docx'
  return 'docx'
}
export default function DesktopFileExplorer() {
  const [folders,setFolders]=useState<CommunityLibraryFolder[]>([])
  const [items,setItems]=useState<CommunityLibraryItem[]>([])
  const [folderId,setFolderId]=useState<string|null>(null)
  const [search,setSearch]=useState('')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{let live=true;Promise.all([listCommunityLibraryFolders(),listCommunityLibraryItems()]).then(([f,i])=>{if(live){setFolders(f);setItems(i)}}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Could not load the library.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[])
  const current=folders.find(f=>f.id===folderId)
  const visible=useMemo(()=>items.filter(i=>i.folder_id===folderId&&(!search.trim()||(i.title+' '+i.description).toLowerCase().includes(search.toLowerCase()))),[items,folderId,search])
  function openItem(item:CommunityLibraryItem){if(item.item_type==='form'){window.dispatchEvent(new CustomEvent('wyrpc-open-desktop-app',{detail:'forms'}));return}if(item.published_url)window.open(item.published_url,'_blank','noopener,noreferrer')}
  return <div className="wy-file-explorer">
    <div className="wy-fe-toolbar"><button onClick={()=>setFolderId(null)} title="Back to library"><ArrowLeft size={16}/></button><div className="wy-fe-address"><FolderOpen size={16}/><span>This PC</span><span>›</span><strong>{current?.name??'Community documents'}</strong></div><label className="wy-fe-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search this folder"/></label></div>
    <div className="wy-fe-body"><aside className="wy-fe-nav"><div className="wy-fe-nav-label">Quick access</div><button className={!folderId?'active':''} onClick={()=>setFolderId(null)}><Folder size={16}/> All resources</button><div className="wy-fe-nav-label">Categories</div>{folders.map(f=><button key={f.id} className={folderId===f.id?'active':''} onClick={()=>setFolderId(f.id)}><Folder size={16}/><span>{f.name}</span>{f.visibility==='restricted'&&<ShieldCheck size={13}/>}</button>)}</aside>
      <section className="wy-fe-content"><div className="wy-fe-heading"><div><span>COMMUNITY LIBRARY</span><h2>{current?.name??'All resources'}</h2><p>{visible.length} resource{visible.length===1?'':'s'} available</p></div></div>
        {loading?<p className="wy-fe-empty">Loading your documents…</p>:error?<p className="wy-fe-empty" role="alert">{error}</p>:!visible.length?<p className="wy-fe-empty">This category is empty. Documents and forms added by the library team will appear here.</p>:<div className="wy-fe-grid">{visible.map(item=>{const slides=item.item_type==='document'&&formatOf(item)==='slides';return <button key={item.id} className="wy-fe-file" onDoubleClick={()=>openItem(item)} onClick={()=>openItem(item)}><span className={'wy-fe-file-icon '+(item.item_type==='form'?'is-form':slides?'is-slides':'is-docx')}>{item.item_type==='form'?<FileText/>:slides?<Presentation/>:<FileText/>}<small>{item.item_type==='form'?'FORM':slides?'PPT':'DOCX'}</small></span><strong>{item.title}</strong><span>{item.item_type==='form'?'Community form':slides?'Presentation':'Word document'}</span></button>})}</div>}
      </section></div><div className="wy-fe-status">WYRPC Community Library <span>{visible.length} item(s)</span></div>
  </div>
}
