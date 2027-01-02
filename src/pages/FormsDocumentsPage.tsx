import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, BookOpen, FileText, Folder, FolderPlus, LockKeyhole, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import {
  deleteCommunityLibraryFolder, deleteCommunityLibraryItem, getMemberProfileOptions, getMyAssignedCommunityForm, getMyPermissions, getSession, listCommunityLibraryFolders,
  listCommunityLibraryItems, listMyCommunityUserGroupIds, listRanks, saveCommunityLibraryFolder, saveCommunityLibraryItem, submitCommunityLibraryForm,
  type CommunityLibraryField, type CommunityLibraryFolder, type CommunityLibraryItem, type CommunityRank, type MemberProfileOptions,
} from '../lib/supabase'

type Audience = { visibility: 'community' | 'restricted'; allowed_rank_ids: string[]; allowed_user_group_ids: string[]; allowed_training_group_ids: string[]; allowed_service_ids: string[] }
const emptyAudience: Audience = { visibility: 'community', allowed_rank_ids: [], allowed_user_group_ids: [], allowed_training_group_ids: [], allowed_service_ids: [] }
const newField = (): CommunityLibraryField => ({ id: String(Date.now()), label: '', type: 'text', required: false })

function AudienceEditor({ value, onChange, ranks, groups }: { value: Audience; onChange: (value: Audience) => void; ranks: CommunityRank[]; groups: MemberProfileOptions }) {
  const patch = (next: Partial<Audience>) => onChange({ ...value, ...next })
  return <div className="grid gap-4 border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
    <label className="text-sm font-bold">Who can access this?
      <select value={value.visibility} onChange={e => patch({ visibility: e.target.value as Audience['visibility'] })} className="mt-1 block min-h-11 w-full border border-slate-400 bg-white px-3 font-normal">
        <option value="community">Community-wide — all members</option><option value="restricted">Restricted — selected ranks or groups</option>
      </select>
    </label>
    {value.visibility === 'restricted' && <>
      <p className="self-end text-sm text-slate-600">People matching at least one selected rank, group or service can access this item. Leave all lists empty to keep it manager-only.</p>
      <label className="text-sm font-bold">Allowed ranks
        <select multiple value={value.allowed_rank_ids} onChange={e => patch({ allowed_rank_ids: Array.from(e.target.selectedOptions, o => o.value) })} className="mt-1 block min-h-28 w-full border border-slate-400 bg-white p-2 font-normal">{ranks.map(rank => <option key={rank.id} value={rank.id}>{rank.name}</option>)}</select>
        <span className="mt-1 block text-xs font-normal text-slate-500">Use Ctrl (Windows) or Command (Mac) to select more than one.</span>
      </label>
      <label className="text-sm font-bold">Allowed user groups
        <select multiple value={value.allowed_user_group_ids} onChange={e => patch({ allowed_user_group_ids: Array.from(e.target.selectedOptions, o => o.value) })} className="mt-1 block min-h-28 w-full border border-slate-400 bg-white p-2 font-normal">{groups.userGroups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select>
      </label>
      <label className="text-sm font-bold md:col-span-2">Allowed training groups
        <select multiple value={value.allowed_training_group_ids} onChange={e => patch({ allowed_training_group_ids: Array.from(e.target.selectedOptions, o => o.value) })} className="mt-1 block min-h-28 w-full border border-slate-400 bg-white p-2 font-normal">{groups.trainingGroups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select>
      </label>
      <label className="text-sm font-bold md:col-span-2">Allowed services
        <select multiple value={value.allowed_service_ids} onChange={e => patch({ allowed_service_ids: Array.from(e.target.selectedOptions, o => o.value) })} className="mt-1 block min-h-28 w-full border border-slate-400 bg-white p-2 font-normal">{groups.services.map(service => <option key={service.id} value={service.id}>{service.name} ({service.abbreviation})</option>)}</select>
        <span className="mt-1 block text-xs font-normal text-slate-500">Members of any selected service can access this resource.</span>
      </label>
    </>}
  </div>
}

export default function FormsDocumentsPage() {
  const [folders, setFolders] = useState<CommunityLibraryFolder[]>([])
  const [items, setItems] = useState<CommunityLibraryItem[]>([])
  const [ranks, setRanks] = useState<CommunityRank[]>([])
  const [groups, setGroups] = useState<MemberProfileOptions>({ services: [], divisions: [], userGroups: [], trainingGroups: [] })
  const [canManage, setCanManage] = useState(false)
  const [myUserGroupIds, setMyUserGroupIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [folderId, setFolderId] = useState<string | null>(null)
  const [selected, setSelected] = useState<CommunityLibraryItem | null>(null)
  const [folderName, setFolderName] = useState('')
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null)
  const [folderAudience, setFolderAudience] = useState<Audience>(emptyAudience)
  const [folderEditor, setFolderEditor] = useState(false)
  const [itemEditor, setItemEditor] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [itemType, setItemType] = useState<'form' | 'document'>('form')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [publishedUrl, setPublishedUrl] = useState('')
  const [audience, setAudience] = useState<Audience>(emptyAudience)
  const [responseViewerGroupIds, setResponseViewerGroupIds] = useState<string[]>([])
  const [responsibleGroupIds, setResponsibleGroupIds] = useState<string[]>([])
  const [fields, setFields] = useState<CommunityLibraryField[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')

  async function load() {
    const [permissionRows, folderRows, itemRows, rankRows, options] = await Promise.all([
      getMyPermissions(), listCommunityLibraryFolders(), listCommunityLibraryItems(), listRanks(), getMemberProfileOptions(), listMyCommunityUserGroupIds(),
    ])
    setCanManage(permissionRows.includes('forms_documents.manage') || permissionRows.includes('web.dev') || permissionRows.includes('super.admin'))
    setFolders(folderRows); setItems(itemRows); setRanks(rankRows); setGroups(options); setMyUserGroupIds(await listMyCommunityUserGroupIds())
  }
  useEffect(() => {
    if (!getSession()) { window.location.replace('/account'); return }
    load().then(() => {
      const requestedItemId = new URLSearchParams(window.location.search).get('item')
      if (!requestedItemId) return
      return listCommunityLibraryItems().then(async rows => {
        const requestedItem = rows.find(item => item.id === requestedItemId && item.is_published)
          ?? await getMyAssignedCommunityForm(requestedItemId)
        if (!requestedItem) { setError('That form is unavailable or you do not have access to it.'); return }
        setItems(rows.some(item => item.id === requestedItem.id) ? rows : [...rows, requestedItem])
        setFolderId(requestedItem.folder_id)
        setSelected(requestedItem)
        setAnswers({})
        setNotice('')
      })
    }).catch(e => setError(e instanceof Error ? e.message : 'Could not load the library.')).finally(() => setLoading(false))
  }, [])

  const currentItems = useMemo(() => items.filter(item => item.folder_id === folderId && (!search.trim() || (item.title + ' ' + item.description).toLowerCase().includes(search.toLowerCase()))), [items, folderId, search])
  const currentFolder = folders.find(folder => folder.id === folderId) ?? null

  function openNewItem(type: 'form' | 'document') {
    setEditingId(null); setItemType(type); setTitle(''); setDescription(''); setPublishedUrl(''); setAudience(emptyAudience); setResponseViewerGroupIds([]); setResponsibleGroupIds([]); setFields(type === 'form' ? [newField()] : []); setItemEditor(true); setSelected(null)
  }
  function openEditItem(item: CommunityLibraryItem) {
    setEditingId(item.id); setItemType(item.item_type); setTitle(item.title); setDescription(item.description); setPublishedUrl(item.published_url ?? '')
    setAudience({ visibility: item.visibility, allowed_rank_ids: item.allowed_rank_ids ?? [], allowed_user_group_ids: item.allowed_user_group_ids ?? [], allowed_training_group_ids: item.allowed_training_group_ids ?? [], allowed_service_ids: item.allowed_service_ids ?? [] })
    setResponseViewerGroupIds(item.response_viewer_user_group_ids ?? []); setResponsibleGroupIds(item.responsible_user_group_ids ?? []); setFields(item.form_fields ?? []); setItemEditor(true); setSelected(null)
  }
  function openEditFolder(folder: CommunityLibraryFolder) { setEditingFolderId(folder.id); setFolderName(folder.name); setFolderAudience({visibility:folder.visibility,allowed_rank_ids:folder.allowed_rank_ids??[],allowed_user_group_ids:folder.allowed_user_group_ids??[],allowed_training_group_ids:folder.allowed_training_group_ids??[],allowed_service_ids:folder.allowed_service_ids??[]}); setFolderEditor(true) }
  async function saveFolder(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try { await saveCommunityLibraryFolder({ id: editingFolderId ?? undefined, name: folderName, parent_id: null, ...folderAudience }); const wasEditing=Boolean(editingFolderId); setEditingFolderId(null); setFolderName(''); setFolderAudience(emptyAudience); setFolderEditor(false); await load(); setNotice(wasEditing ? 'Folder updated.' : 'Folder created.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save the folder.') } finally { setBusy(false) }
  }
  async function saveItem(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      if (itemType === 'form' && (!fields.length || fields.some(field => !field.label.trim()))) throw new Error('Add at least one question and give every question a label.')
      if (itemType === 'document') {
        const url = new URL(publishedUrl)
        const googleDoc = url.hostname === 'docs.google.com' && /^\/document\/d\/.+\/pub\/?$/.test(url.pathname)
        const googleSlides = (url.hostname === 'docs.google.com' || url.hostname === 'slides.google.com') && /^\/presentation\/d\/.+\/pub\/?$/.test(url.pathname)
        const officeFile = /\.(docx|pptx|pdf)$/i.test(url.pathname)
        if (url.protocol !== 'https:' || (!googleDoc && !googleSlides && !officeFile)) throw new Error('Use a published Google Docs or Slides link, or a direct HTTPS .docx, .pptx or PDF link.')
      }
      await saveCommunityLibraryItem({ id: editingId ?? undefined, folder_id: folderId, item_type: itemType, title, description, published_url: itemType === 'document' ? publishedUrl : null, form_fields: fields, response_viewer_user_group_ids: itemType === 'form' ? responseViewerGroupIds : [], responsible_user_group_ids: itemType === 'form' ? responsibleGroupIds : [], ...audience, is_published: true })
      setItemEditor(false); await load(); setNotice(editingId ? 'Item updated.' : 'Item published.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this item.') } finally { setBusy(false) }
  }
  async function removeItem(item: CommunityLibraryItem) {
    if (!window.confirm('Delete "' + item.title + '" and its form responses?')) return
    setBusy(true); setError('')
    try { await deleteCommunityLibraryItem(item.id); setSelected(null); await load(); setNotice('Item deleted.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete this item.') } finally { setBusy(false) }
  }
  async function removeFolder(folder: CommunityLibraryFolder) {
    if (!window.confirm('Delete folder "' + folder.name + '"? Its items will be moved to the main library.')) return
    setBusy(true); setError('')
    try { await deleteCommunityLibraryFolder(folder.id); if (folderId === folder.id) setFolderId(null); await load(); setNotice('Folder deleted.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete this folder.') } finally { setBusy(false) }
  }
  async function openItem(item: CommunityLibraryItem) { setSelected(item); setAnswers({}); setError(''); setNotice(''); }
  async function submitForm(event: FormEvent) {
    event.preventDefault(); if (!selected) return
    setBusy(true); setError(''); setNotice('')
    try { await submitCommunityLibraryForm(selected.id, answers); setAnswers({}); setNotice('Your response has been submitted.'); setSelected(null) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not submit your response.') } finally { setBusy(false) }
  }

  if (loading) return <main className="wyrp-page page-enter member-workspace"><div className="member-workspace__content">Loading Forms &amp; Documents…</div></main>
  return <main className="wyrp-page page-enter member-workspace">
    <section className="member-workspace__hero"><div><p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY · COMMUNITY RESOURCES</p><h1>Forms &amp; Documents</h1><p className="mt-2 max-w-2xl text-slate-600">Find community forms and read published documents. Restricted folders and items are only shown to people with access.</p></div><div className="flex flex-wrap gap-2"><a href="/xw" className="inline-flex min-h-11 items-center gap-2 border border-slate-400 px-4 font-bold"><ArrowLeft size={16}/> Dashboard</a><a href="/my-forms" className="inline-flex min-h-11 items-center border border-slate-400 px-4 font-bold">My submitted forms</a><a href="/form-responses" className="inline-flex min-h-11 items-center border border-sky-700 px-4 font-bold text-sky-800">Review responses</a>{canManage && <button type="button" onClick={() => { setEditingFolderId(null); setFolderName(''); setFolderAudience(emptyAudience); setFolderEditor(v => !v) }} className="inline-flex min-h-11 items-center gap-2 bg-sky-800 px-4 font-bold text-white"><FolderPlus size={17}/> New folder</button>}</div></section>
    <div className="member-workspace__content space-y-5">
      {error && <div role="alert" className="border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {notice && <div role="status" className="border border-green-300 bg-green-50 p-3 text-sm text-green-800">{notice}</div>}
      {folderEditor && canManage && <form onSubmit={saveFolder} className="space-y-4 border border-slate-300 bg-white p-5">
        <h2 className="text-xl font-bold">{editingFolderId ? 'Edit folder' : 'Create a folder'}</h2><label className="block max-w-xl text-sm font-bold">Folder name<input required maxLength={100} value={folderName} onChange={e => setFolderName(e.target.value)} className="mt-1 block w-full border border-slate-400 px-3"/></label>
        <AudienceEditor value={folderAudience} onChange={setFolderAudience} ranks={ranks} groups={groups}/>
        <div className="flex gap-2"><button disabled={busy} className="min-h-11 bg-sky-800 px-5 font-bold text-white">{editingFolderId ? 'Save folder' : 'Create folder'}</button><button type="button" onClick={() => { setFolderEditor(false); setEditingFolderId(null) }} className="min-h-11 border border-slate-400 px-4 font-bold">Cancel</button></div>
      </form>}
      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="h-fit border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-100 px-4 py-3 font-bold">Browse library</div>
          <button type="button" onClick={() => { setFolderId(null); setSelected(null); setItemEditor(false) }} className={`flex min-h-12 w-full items-center gap-3 px-4 text-left font-semibold ${folderId === null ? 'bg-sky-50 text-sky-900' : 'hover:bg-slate-50'}`}><BookOpen size={17}/> All resources</button>
          {folders.map(folder => <div key={folder.id} className="flex items-center border-t border-slate-100">
            <button type="button" onClick={() => { setFolderId(folder.id); setSelected(null); setItemEditor(false) }} className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 px-4 text-left font-semibold ${folderId === folder.id ? 'bg-sky-50 text-sky-900' : 'hover:bg-slate-50'}`}><Folder size={17}/><span className="truncate">{folder.name}</span>{folder.visibility === 'restricted' && <LockKeyhole size={14} className="ml-auto shrink-0"/>}</button>
            {canManage && <button type="button" title="Edit folder" onClick={() => openEditFolder(folder)} className="px-2 py-3 text-slate-500 hover:text-sky-800"><Pencil size={15}/></button>}{canManage && <button type="button" title="Delete folder" onClick={() => void removeFolder(folder)} className="px-3 py-3 text-slate-500 hover:text-red-700"><Trash2 size={15}/></button>}
          </div>)}
          {!folders.length && <p className="p-4 text-sm text-slate-500">No folders yet.</p>}
        </aside>
        <section className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-sky-800">LIBRARY</p><h2 className="mt-1 text-2xl font-black">{currentFolder?.name ?? 'All resources'}</h2><p className="mt-1 text-sm text-slate-600">{currentItems.length} item{currentItems.length === 1 ? '' : 's'} available to your account.</p></div>
            {canManage && <div className="flex flex-wrap gap-2"><button type="button" onClick={() => openNewItem('form')} className="inline-flex min-h-10 items-center gap-2 bg-sky-800 px-3 text-sm font-bold text-white"><Plus size={16}/> New form</button><button type="button" onClick={() => openNewItem('document')} className="inline-flex min-h-10 items-center gap-2 border border-slate-400 px-3 text-sm font-bold"><Plus size={16}/> New document</button></div>}
          </div>
          <input aria-label="Search resources" placeholder="Search forms and documents" value={search} onChange={e => setSearch(e.target.value)} className="min-h-11 w-full border border-slate-400 px-3"/>
          {itemEditor && canManage && <form onSubmit={saveItem} className="space-y-4 border border-sky-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold">{editingId ? 'Edit' : 'Create'} {itemType === 'form' ? 'form' : 'document'}</h3><button type="button" onClick={() => setItemEditor(false)} aria-label="Close editor"><X size={19}/></button></div>
            {!editingId && <label className="block max-w-sm text-sm font-bold">Resource type<select value={itemType} onChange={e => { const t = e.target.value as 'form'|'document'; setItemType(t); setFields(t === 'form' ? [newField()] : []) }} className="mt-1 block min-h-11 w-full border border-slate-400 bg-white px-3"><option value="form">Form</option><option value="document">Google Docs document</option></select></label>}
            <label className="block text-sm font-bold">Title<input required maxLength={160} value={title} onChange={e => setTitle(e.target.value)} className="mt-1 block w-full border border-slate-400 px-3"/></label>
            <label className="block text-sm font-bold">Description<textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} className="mt-1 block w-full border border-slate-400 p-3 font-normal"/></label>
            {itemType === 'document' ? <label className="block text-sm font-bold">Published document or presentation link<input required type="url" value={publishedUrl} onChange={e => setPublishedUrl(e.target.value)} placeholder="https://docs.google.com/document/d/.../pub, a Google Slides link, or a .docx/.pptx link" className="mt-1 block w-full border border-slate-400 px-3 font-normal"/><span className="mt-1 block text-xs font-normal text-slate-500">Use Google Docs or Slides → File → Share → Publish to web, or paste a direct HTTPS .docx, .pptx or PDF link.</span></label> : <fieldset className="space-y-3"><div className="flex items-center justify-between"><legend className="text-sm font-bold">Form questions</legend><button type="button" onClick={() => setFields(current => [...current, newField()])} className="inline-flex min-h-9 items-center gap-1 border border-slate-400 px-3 text-sm font-bold"><Plus size={15}/> Add question</button></div>
              {fields.map((field,index) => <div key={field.id} className="grid gap-3 border border-slate-200 p-3 md:grid-cols-[minmax(0,1fr)_150px_auto]">
                <label className="text-sm font-bold">Question {index+1}<input required value={field.label} onChange={e => setFields(current => current.map(f => f.id === field.id ? {...f,label:e.target.value} : f))} className="mt-1 block min-h-10 w-full border border-slate-400 px-3 font-normal" placeholder="Enter your question"/></label>
                <label className="text-sm font-bold">Answer type<select value={field.type} onChange={e => setFields(current => current.map(f => f.id === field.id ? {...f,type:e.target.value as CommunityLibraryField['type']} : f))} className="mt-1 block min-h-10 w-full border border-slate-400 bg-white px-2 font-normal"><option value="text">Short answer</option><option value="textarea">Long answer</option><option value="select">Dropdown</option><option value="checkbox">Checkbox (yes/no)</option><option value="checklist">Checklist (choose multiple)</option></select></label>
                <div className="flex items-end gap-3"><label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={field.required} onChange={e => setFields(current => current.map(f => f.id === field.id ? {...f,required:e.target.checked} : f))}/> Required</label><button type="button" disabled={fields.length === 1} onClick={() => setFields(current => current.filter(f => f.id !== field.id))} className="min-h-10 px-2 text-red-700 disabled:opacity-30" aria-label="Remove question"><Trash2 size={17}/></button></div>
                {(field.type === 'select' || field.type === 'checklist') && <label className="text-sm font-bold md:col-span-3">{field.type === 'checklist' ? 'Checklist options' : 'Dropdown options'}, one per line<textarea value={(field.options ?? []).join('\n')} onChange={e => setFields(current => current.map(f => f.id === field.id ? {...f,options:e.target.value.split('\n').map(v=>v.trim()).filter(Boolean)} : f))} rows={3} className="mt-1 block w-full border border-slate-400 p-2 font-normal"/></label>}
              </div>)}
            </fieldset>}
            <div><h4 className="mb-2 text-sm font-bold">Access settings</h4><AudienceEditor value={audience} onChange={setAudience} ranks={ranks} groups={groups}/></div>{itemType === "form" && <div className="border border-slate-200 bg-slate-50 p-4"><label className="block text-sm font-bold">Responsible User Groups</label><p className="mt-1 text-sm text-slate-600">Members of these groups will see this form in Outstanding Actions. Anyone in the group can claim an unassigned form; once claimed, it is shown only to its assignee.</p><select multiple value={responsibleGroupIds} onChange={e => setResponsibleGroupIds(Array.from(e.target.selectedOptions, o => o.value))} className="mt-3 block min-h-28 w-full border border-slate-400 bg-white p-2 font-normal">{groups.userGroups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></div>}{itemType === "form" && <div className="border border-slate-200 bg-slate-50 p-4"><label className="block text-sm font-bold">Who can view submissions?</label><p className="mt-1 text-sm font-normal text-slate-600">Choose the User Groups allowed to read responses. These groups do not automatically get permission to edit the form or change its access settings. Form managers can always view submissions.</p><select multiple value={responseViewerGroupIds} onChange={e => setResponseViewerGroupIds(Array.from(e.target.selectedOptions, o => o.value))} className="mt-3 block min-h-32 w-full border border-slate-400 bg-white p-2 font-normal">{groups.userGroups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-500">Use Ctrl (Windows) or Command (Mac) to select multiple groups. Leave empty to allow form managers only.</span></div>}
            <div className="flex flex-wrap gap-2"><button disabled={busy} className="inline-flex min-h-11 items-center gap-2 bg-sky-800 px-5 font-bold text-white"><Save size={16}/>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Publish'}</button><button type="button" onClick={() => setItemEditor(false)} className="min-h-11 border border-slate-400 px-4 font-bold">Cancel</button></div>
          </form>}
          {selected && <article className="space-y-4 border border-slate-300 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-sky-800">{selected.item_type === 'form' ? 'Community form' : 'Published document'}</p><h3 className="mt-1 text-2xl font-bold">{selected.title}</h3><p className="mt-2 text-slate-600">{selected.description}</p></div><div className="flex gap-2">{canManage && <><button type="button" onClick={() => openEditItem(selected)} className="min-h-9 border border-slate-400 px-3 text-sm font-bold">Edit</button><button type="button" onClick={() => void removeItem(selected)} className="min-h-9 border border-red-300 px-3 text-sm font-bold text-red-700">Delete</button></>}<button type="button" onClick={() => setSelected(null)} className="min-h-9 border border-slate-400 px-3 text-sm font-bold">Close</button></div></div>
{selected.item_type === 'document' && selected.published_url ? <div className="overflow-hidden border border-slate-300"><iframe title={selected.title} src={selected.published_url + (selected.published_url.includes('?') ? '&' : '?') + 'embedded=true'} className="h-[75vh] min-h-[520px] w-full" loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/><p className="border-t border-slate-200 p-3 text-sm"><a href={selected.published_url} target="_blank" rel="noreferrer" className="font-bold text-sky-800 underline">Open published document in a new tab</a></p></div> : selected.item_type === 'form' && <form onSubmit={submitForm} className="space-y-4">
              {selected.form_fields.map(field => <fieldset key={field.id} className="block text-sm font-bold"><legend>{field.label}{field.required && <span className="text-red-700"> *</span>}</legend>{field.type === 'textarea' ? <textarea required={field.required} value={answers[field.id] ?? ''} onChange={e => setAnswers(current => ({...current,[field.id]:e.target.value}))} rows={4} className="mt-1 block w-full border border-slate-400 p-3 font-normal"/> : field.type === 'checkbox' ? <span className="mt-2 flex items-center gap-3 font-normal"><input type="checkbox" required={field.required} checked={answers[field.id] === 'true'} onChange={e => setAnswers(current => ({...current,[field.id]:String(e.target.checked)}))} className="h-5 w-5"/><span>Yes</span></span> : field.type === 'checklist' ? <span className="mt-2 grid gap-2 font-normal">{(field.options ?? []).map(option => { const chosen = (() => { try { return JSON.parse(answers[field.id] || '[]') as string[] } catch { return [] } })(); return <label key={option} className="flex items-center gap-3"><input type="checkbox" checked={chosen.includes(option)} onChange={e => setAnswers(current => { const selected = (() => { try { return JSON.parse(current[field.id] || '[]') as string[] } catch { return [] } })(); const next = e.target.checked ? [...selected, option] : selected.filter(value => value !== option); return {...current,[field.id]:JSON.stringify(next)} })} className="h-5 w-5"/><span>{option}</span></label> })}</span> : field.type === 'select' ? <select required={field.required} value={answers[field.id] ?? ''} onChange={e => setAnswers(current => ({...current,[field.id]:e.target.value}))} className="mt-1 block min-h-11 w-full border border-slate-400 bg-white px-3 font-normal"><option value="">Choose an answer</option>{(field.options ?? []).map(option => <option key={option} value={option}>{option}</option>)}</select> : <input required={field.required} value={answers[field.id] ?? ''} onChange={e => setAnswers(current => ({...current,[field.id]:e.target.value}))} className="mt-1 block min-h-11 w-full border border-slate-400 px-3 font-normal"/>}</fieldset>)}
              <button disabled={busy} className="min-h-11 bg-sky-800 px-5 font-bold text-white">{busy ? 'Submitting…' : 'Submit form'}</button>
            </form>}
          </article>}
          {!itemEditor && !selected && <div className="grid gap-3 sm:grid-cols-2">{currentItems.map(item => <article key={item.id} className="flex min-h-40 flex-col border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-800">{item.item_type === 'form' ? <FileText size={16}/> : <BookOpen size={16}/>} {item.item_type}{item.visibility === 'restricted' && <LockKeyhole size={13}/>}</div>
            <h3 className="mt-3 text-lg font-bold">{item.title}</h3><p className="mt-1 line-clamp-3 flex-1 text-sm text-slate-600">{item.description || (item.item_type === 'form' ? 'Open this form to provide your response.' : 'Open the published document viewer.')}</p>
            <button type="button" onClick={() => void openItem(item)} className="mt-4 min-h-10 self-start border border-sky-800 px-3 text-sm font-bold text-sky-900 hover:bg-sky-50">{item.item_type === 'form' ? 'Open form' : 'Read document'} →</button>
          </article>)}</div>}
          {!currentItems.length && !itemEditor && !selected && <div className="border border-dashed border-slate-300 bg-white p-8 text-center"><Folder size={28} className="mx-auto text-slate-400"/><h3 className="mt-3 font-bold">Nothing here yet</h3><p className="mt-1 text-sm text-slate-600">There are no resources in this folder that your account can access.</p></div>}
        </section>
      </div>
    </div>
  </main>
}
