import { useEffect,useState } from 'react'
import { ArrowLeft,LayoutDashboard,LogOut,Pencil,Trash2,Save,Shield,History,RefreshCw } from 'lucide-react'
import { getSession,getMyPermissions,signOut,listPermissionCatalog,savePermissionDefinition,deletePermissionDefinition,setPermissionRankAssignments,setPermissionGroupAssignments,listPermissionAuditLog,listRanks,getMemberProfileOptions,listSuperAdminAccountOptions,setSuperAdminAccount } from '../lib/supabase'
import type { PermissionDefinition,PermissionAuditEntry,CommunityRank,MemberProfileOptions,ProtectedAccountOption } from '../lib/supabase'
import BackToTop from '../components/BackToTop'

const emptyForm={permission_key:'',description:''}
export default function PermissionAdminPage(){
 const [permissions,setPermissions]=useState<PermissionDefinition[]>([])
 const [ranks,setRanks]=useState<CommunityRank[]>([])
 const [groups,setGroups]=useState<MemberProfileOptions['userGroups']>([])
 const [audit,setAudit]=useState<PermissionAuditEntry[]>([])
 const [form,setForm]=useState(emptyForm)
 const [editing,setEditing]=useState<string|null>(null)
 const [selected,setSelected]=useState<PermissionDefinition|null>(null)
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [canAccess,setCanAccess]=useState(false)
 const [canEditDefinitions,setCanEditDefinitions]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [showAudit,setShowAudit]=useState(false)
 const [protectedAccounts,setProtectedAccounts]=useState<ProtectedAccountOption[]>([])
 const [superAdminProfileId,setSuperAdminProfileId]=useState('')
 async function load(){
  const [myPermissions,catalog,rankRows,options]=await Promise.all([getMyPermissions(),listPermissionCatalog(),listRanks(),getMemberProfileOptions()])
  if(!myPermissions.includes('permission.edit')&&!myPermissions.includes('usergroup.manage'))throw new Error('You do not have permission to manage permission assignments.')
  setCanAccess(true);setCanEditDefinitions(myPermissions.includes('permission.edit'))
  setPermissions(catalog);setRanks(rankRows);setGroups(options.userGroups)
  if(myPermissions.includes('permission.edit')){
   const accountRows=await listSuperAdminAccountOptions()
   setProtectedAccounts(accountRows)
   setSuperAdminProfileId(accountRows.find(account=>account.is_super_admin)?.profile_id??'')
   try{setAudit(await listPermissionAuditLog())}catch{/* audit access is independently protected */}
  }
 }
 useEffect(()=>{if(!getSession()){window.location.href='/account';return}load().catch(e=>setError(e instanceof Error?e.message:'Could not load permissions.')).finally(()=>setLoading(false))},[])
 async function refresh(){setBusy(true);setError('');try{await load();setNotice('Permission information refreshed.')}catch(e){setError(e instanceof Error?e.message:'Refresh failed.')}finally{setBusy(false)}}
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');try{await savePermissionDefinition(form.permission_key,form.description,editing??undefined);setForm(emptyForm);setEditing(null);await load();setNotice(editing?'Permission updated.':'Permission created.')}catch(e){setError(e instanceof Error?e.message:'Could not save permission.')}finally{setBusy(false)}}
 async function remove(row:PermissionDefinition){if(!window.confirm('Delete '+row.permission_key+'? This will also remove its rank and user-group assignments.'))return;setBusy(true);setError('');setNotice('');try{await deletePermissionDefinition(row.id);if(selected?.id===row.id)setSelected(null);await load();setNotice('Permission deleted.')}catch(e){setError(e instanceof Error?e.message:'Could not delete permission.')}finally{setBusy(false)}}
 async function saveAssignments(){if(!selected)return;setBusy(true);setError('');setNotice('');try{await Promise.all([setPermissionRankAssignments(selected.id,selected.rank_ids),setPermissionGroupAssignments(selected.id,selected.user_group_ids)]);await load();setSelected(null);setNotice('Rank and user-group assignments saved and recorded in the audit log.')}catch(e){setError(e instanceof Error?e.message:'Could not save assignments.')}finally{setBusy(false)}}
 async function saveSuperAdmin(){setBusy(true);setError('');setNotice('');try{await setSuperAdminAccount(superAdminProfileId||null);await load();setNotice('Protected Super Administrator assignment updated and recorded in the audit log.')}catch(e){setError(e instanceof Error?e.message:'Could not update the protected account assignment.')}finally{setBusy(false)}}
 async function logout(){await signOut();window.location.href='/account'}
 return <main className="wyrp-page page-enter admin-page admin-layout">
  <a className="wyrp-skip" href="#permission-main">Skip to main content</a>
  <aside className="admin-sidebar">
   <a href="/" className="flex items-center gap-3 text-sm font-extrabold tracking-tight"><span className="grid h-10 w-10 place-items-center bg-blue-600 text-white">WY</span><span>WEST YORKSHIRE<br/><small>ADMINISTRATION</small></span></a>
   <p>WORKSPACE</p><nav aria-label="Administration navigation"><button onClick={()=>window.location.href='/admin'}><LayoutDashboard size={17}/> Overview</button><button aria-current="page"><Shield size={17}/> Permissions</button></nav>
   <div><div><p className="truncate text-sm font-bold">Access management</p><p className="text-xs">Permission administration</p></div><button onClick={logout} className="admin-signout"><LogOut size={16}/> <span>Sign out</span></button></div>
  </aside>
  <div className="admin-layout__main">
   <header className="admin-topbar"><div><p>WYRP CONTROL CENTRE</p><h1>Permissions management</h1></div><div className="admin-topbar__actions"><div className="admin-topbar__primary-actions"><a href="/admin"><ArrowLeft size={15}/> Administration</a></div><div className="admin-topbar__icon-actions"><button className="admin-icon-button" aria-label="Refresh" onClick={()=>void refresh()}><RefreshCw size={17}/></button></div></div></header>
   <section id="permission-main" className="admin-content">
    <p className="text-sm font-bold text-slate-600">ACCESS CONTROL</p><h2>Manage permissions</h2><p className="max-w-3xl">Create permission keys, maintain descriptions and assign permissions to community ranks and user groups. Changes are enforced by the database, not just this interface.</p>
    {error&&<div role="alert" className="my-5 border-l-4 border-red-700 bg-slate-50 p-4">{error}</div>}{notice&&<div role="status" className="my-5 border-l-4 border-green-700 bg-slate-50 p-4">{notice}</div>}
    {loading?<p>Loading permission catalogue…</p>:!canAccess?<section className="border border-slate-400 p-5"><h3>Access restricted</h3><p>{error||'Permission management access is required.'}</p></section>:<>
     <section className="mb-6 border-l-4 border-blue-700 bg-slate-50 p-5"><h3 className="flex items-center gap-2"><Shield size={19}/> Protected account permissions</h3><p className="mb-0 text-sm"> <strong>web.dev</strong> and <strong>super.admin</strong> are account-level permissions. They are not part of the ordinary rank or user-group catalogue. Only the protected Web Developer account can change the Super Administrator assignment.</p>
      {canEditDefinitions&&<div className="mt-5 border border-slate-300 bg-white p-4"><h4 className="font-bold">Super Administrator account</h4><p className="mb-3 text-sm text-slate-600">Choose the one account that receives <code>super.admin</code>. This does not grant Web Developer control or permission-definition access.</p><label htmlFor="super-admin-account" className="block text-sm font-bold">Account<select id="super-admin-account" className="mt-2 block w-full max-w-xl" value={superAdminProfileId} onChange={e=>setSuperAdminProfileId(e.target.value)} disabled={busy}><option value="">No Super Administrator assigned</option>{protectedAccounts.map(account=><option key={account.profile_id} value={account.profile_id}>{account.display_name} — {account.rank_name}</option>)}</select></label><button type="button" disabled={busy} onClick={()=>void saveSuperAdmin()} className="mt-4 inline-flex items-center gap-2"><Save size={16}/>{busy?'Saving…':'Save protected assignment'}</button></div>}
     </section>
     {canEditDefinitions&&<form onSubmit={save} className="mb-6 border border-slate-300 bg-white p-5">
      <h3>{editing?'Edit permission':'Create permission'}</h3><p className="text-sm text-slate-600">Permission keys use lowercase dot notation, for example <code>fleet.manage</code>.</p>
      <div className="grid gap-4 md:grid-cols-2"><label className="block text-sm font-bold" htmlFor="permission-key">Permission key<input id="permission-key" required pattern="[a-z][a-z0-9]*(\\.[a-z0-9]+)+" maxLength={100} value={form.permission_key} onChange={e=>setForm({...form,permission_key:e.target.value})} disabled={busy||Boolean(editing)} className="mt-2 w-full" placeholder="fleet.manage"/></label><label className="block text-sm font-bold" htmlFor="permission-description">Description<input id="permission-description" required minLength={3} maxLength={240} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} disabled={busy} className="mt-2 w-full" placeholder="Manage fleet records and settings"/></label></div>
      <div className="mt-4 flex flex-wrap gap-3"><button disabled={busy||!form.permission_key.trim()||!form.description.trim()} className="inline-flex items-center gap-2"><Save size={16}/>{busy?'Saving…':editing?'Save changes':'Create permission'}</button>{editing&&<button type="button" className="border-slate-500" onClick={()=>{setEditing(null);setForm(emptyForm)}}>Cancel</button>}</div>
     </form>}
     <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="mb-1">Permission catalogue</h3><p className="text-sm text-slate-600">{permissions.length} permissions · select a permission to manage assignments.</p></div><button type="button" className="border-slate-500" onClick={()=>setShowAudit(!showAudit)}><History size={16} className="mr-2 inline"/>{showAudit?'Hide':'View'} audit history</button></div>
     <div className="overflow-x-auto border border-slate-300 bg-white"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-100 text-xs uppercase tracking-wide"><tr><th className="p-3">Permission</th><th className="p-3">Description</th><th className="p-3">Ranks</th><th className="p-3">Groups</th><th className="p-3">Actions</th></tr></thead><tbody>{permissions.map(row=><tr key={row.id} className="border-t border-slate-200"><td className="p-3 font-mono font-bold">{row.permission_key}</td><td className="p-3">{row.description}</td><td className="p-3">{row.rank_ids.length}</td><td className="p-3">{row.user_group_ids.length}</td><td className="p-3"><div className="flex flex-wrap gap-2"><button type="button" className="border-slate-500" onClick={()=>setSelected({...row})}>Assign</button>{canEditDefinitions&&<><button type="button" className="border-slate-500" onClick={()=>{setEditing(row.id);setForm({permission_key:row.permission_key,description:row.description});window.scrollTo({top:0,behavior:'smooth'})}}><Pencil size={14}/> Edit</button><button type="button" className="border-red-600" disabled={busy} onClick={()=>void remove(row)}><Trash2 size={14}/> Delete</button></>}</div></td></tr>)}</tbody></table>{permissions.length===0&&<p className="p-6">No permissions found.</p>}</div>
     {selected&&<section className="mt-6 border border-blue-700 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold text-blue-700">ASSIGN PERMISSION</p><h3 className="mb-1 font-mono">{selected.permission_key}</h3><p className="text-sm text-slate-600">{selected.description}</p></div><button type="button" className="border-slate-500" onClick={()=>setSelected(null)}>Close</button></div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2"><fieldset><legend className="mb-3 font-bold">Ranks</legend><div className="grid gap-2 sm:grid-cols-2">{ranks.map(rank=><label key={rank.id} className="flex items-center gap-2 border border-slate-200 p-3 text-sm"><input type="checkbox" checked={selected.rank_ids.includes(rank.id)} onChange={e=>setSelected({...selected,rank_ids:e.target.checked?[...selected.rank_ids,rank.id]:selected.rank_ids.filter(id=>id!==rank.id)})}/>{rank.name}</label>)}</div></fieldset><fieldset><legend className="mb-3 font-bold">User groups</legend><div className="grid gap-2 sm:grid-cols-2">{groups.map(group=><label key={group.id} className="flex items-center gap-2 border border-slate-200 p-3 text-sm"><input type="checkbox" checked={selected.user_group_ids.includes(group.id)} onChange={e=>setSelected({...selected,user_group_ids:e.target.checked?[...selected.user_group_ids,group.id]:selected.user_group_ids.filter(id=>id!==group.id)})}/>{group.name}</label>)}</div></fieldset></div>
      <button type="button" disabled={busy} onClick={()=>void saveAssignments()} className="mt-5 inline-flex items-center gap-2"><Save size={16}/>{busy?'Saving…':'Save assignments'}</button>
     </section>}
     {showAudit&&<section className="mt-6 border border-slate-300 bg-white p-5"><h3>Permission audit history</h3>{audit.length?<div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead><tr><th className="p-2">Date</th><th className="p-2">Actor</th><th className="p-2">Action</th><th className="p-2">Permission</th></tr></thead><tbody>{audit.map(item=><tr key={item.id} className="border-t border-slate-200"><td className="p-2">{new Date(item.created_at).toLocaleString()}</td><td className="p-2">{item.actor_name}</td><td className="p-2">{item.action}</td><td className="p-2 font-mono">{item.permission_key||'—'}</td></tr>)}</tbody></table></div>:<p className="text-sm text-slate-600">No permission changes have been recorded yet.</p>}</section>}
    </>}
   </section>
  </div><BackToTop/>
 </main>
}
