const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SHARED_SECRET = Deno.env.get("ROBLOX_XW365_SHARED_SECRET")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type,x-wyrpc-roblox-secret",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};
function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}
function dbHeaders(extra: Record<string,string> = {}) {
  return { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}`, "Content-Type": "application/json", ...extra };
}
async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: dbHeaders(init.headers as Record<string,string> || {}) });
  const text = await r.text();
  if (!r.ok) throw new Error("Mail service request failed.");
  return text ? JSON.parse(text) : null;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return response({ error: "Method not allowed." }, 405);
  if (!SHARED_SECRET || req.headers.get("x-wyrpc-roblox-secret") !== SHARED_SECRET) return response({ error: "Unauthorized." }, 401);
  try {
    const input = await req.json();
    const robloxUserId = String(input.robloxUserId || "");
    if (!/^\d{1,20}$/.test(robloxUserId)) return response({ error: "Invalid Roblox account." }, 400);
    const matches = await db(`profiles?select=id,display_name,internal_email&roblox_id=eq.${encodeURIComponent(robloxUserId)}&limit=2`);
    if (!Array.isArray(matches) || matches.length !== 1) return response({ error: "This Roblox account is not linked to a WYRPC member profile." }, 403);
    const profile = matches[0];
    const action = String(input.action || "");
    if (action === "directory") {
      const q = String(input.query || "").replace(/[^a-zA-Z0-9 .@_-]/g, "").trim().slice(0, 80);
      const filter = q ? `&or=(display_name.ilike.*${encodeURIComponent(q)}*,internal_email.ilike.*${encodeURIComponent(q)}*)` : "";
      const people = await db(`profiles?select=id,display_name,internal_email&order=display_name.asc&limit=30${filter}`);
      return response({ contacts: people.map((p:any) => ({ id:p.id, name:p.display_name || "WYRPC Member", email:p.internal_email || "" })) });
    }
    if (action === "list") {
      const folder = input.folder === "sent" ? "sent" : "inbox";
      const rows = await db(`xw365_messages?select=id,sender_profile_id,recipient_profile_id,cc_profile_ids,subject,body,sent_at,read_at&or=(sender_profile_id.eq.${profile.id},recipient_profile_id.eq.${profile.id},cc_profile_ids.cs.{${profile.id}})&order=sent_at.desc&limit=100`);
      const visible = rows.filter((m:any) => folder === "sent" ? m.sender_profile_id === profile.id : (m.recipient_profile_id === profile.id || (m.cc_profile_ids || []).includes(profile.id)));
      const ids = [...new Set(visible.flatMap((m:any) => [m.sender_profile_id,m.recipient_profile_id]))];
      const people = ids.length ? await db(`profiles?select=id,display_name,internal_email&id=in.(${ids.join(",")})`) : [];
      const byId = new Map(people.map((p:any) => [p.id,p]));
      return response({ messages: visible.map((m:any) => ({ id:m.id, sender:(byId.get(m.sender_profile_id) as any)?.display_name || "WYRPC Member", recipient:(byId.get(m.recipient_profile_id) as any)?.display_name || "WYRPC Member", subject:m.subject || "(no subject)", body:m.body || "", sentAt:m.sent_at, read:!!m.read_at, isSent:folder === "sent" })) });
    }
    if (action === "send") {
      const recipientId = String(input.recipientId || "");
      const subject = String(input.subject || "").trim().slice(0,180);
      const body = String(input.body || "").trim().slice(0,20000);
      if (!recipientId || !body) return response({ error: "Choose a recipient and enter a message." }, 400);
      const recipients = await db(`profiles?select=id&id=eq.${encodeURIComponent(recipientId)}&limit=1`);
      if (!recipients.length) return response({ error: "Recipient not found." }, 404);
      const inserted = await db("xw365_messages", { method:"POST", headers:{ Prefer:"return=representation" }, body:JSON.stringify({ sender_profile_id:profile.id, recipient_profile_id:recipientId, cc_profile_ids:[], subject, body }) });
      return response({ sent:true, id:inserted?.[0]?.id });
    }
    if (action === "read") {
      const messageId = String(input.messageId || "");
      const rows = await db(`xw365_messages?id=eq.${encodeURIComponent(messageId)}&select=id,recipient_profile_id,cc_profile_ids&limit=1`);
      const m = rows[0];
      if (!m || (m.recipient_profile_id !== profile.id && !(m.cc_profile_ids || []).includes(profile.id))) return response({ error:"Message not found." },404);
      await db(`xw365_messages?id=eq.${encodeURIComponent(messageId)}`, { method:"PATCH", headers:{ Prefer:"return=minimal" }, body:JSON.stringify({ read_at:new Date().toISOString() }) });
      return response({ read:true });
    }
    return response({ error:"Unknown action." },400);
  } catch {
    return response({ error:"XW365 could not complete that request." },500);
  }
});
