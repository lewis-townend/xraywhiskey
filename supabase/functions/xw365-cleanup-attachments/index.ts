const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
function headers(extra: Record<string, string> = {}) {
  return { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}`, ...extra };
}
Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const secretResponse = await fetch(`${SUPABASE_URL}/rest/v1/rpc/xw365_get_cleanup_secret`, {
      method: "POST", headers: headers({ "Content-Type": "application/json" }), body: "{}",
    });
    if (!secretResponse.ok) return Response.json({ error: "Could not validate cleanup request." }, { status: 500 });
    const expectedSecret = await secretResponse.json();
    if (!expectedSecret || request.headers.get("x-cron-secret") !== expectedSecret) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const listResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/xw365_attachments?select=id,storage_path&created_at=lt.${encodeURIComponent(cutoff)}&order=created_at.asc&limit=500`,
      { headers: headers() },
    );
    if (!listResponse.ok) return Response.json({ error: "Could not list expired attachments." }, { status: 500 });
    const expired = await listResponse.json() as Array<{ id: string; storage_path: string }>;
    if (expired.length === 0) return Response.json({ deleted: 0, cutoff });
    const storageResponse = await fetch(`${SUPABASE_URL}/storage/v1/object/xw365-attachments`, {
      method: "DELETE", headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefixes: expired.map((file) => file.storage_path) }),
    });
    if (!storageResponse.ok) return Response.json({ error: "Storage deletion failed.", detail: await storageResponse.text() }, { status: 500 });
    const ids = expired.map((file) => file.id).join(",");
    const metadataResponse = await fetch(`${SUPABASE_URL}/rest/v1/xw365_attachments?id=in.(${ids})`, {
      method: "DELETE", headers: headers({ Prefer: "return=minimal" }),
    });
    if (!metadataResponse.ok) return Response.json({ error: "Files were removed, but attachment metadata cleanup failed." }, { status: 500 });
    return Response.json({ deleted: expired.length, cutoff });
  } catch {
    return Response.json({ error: "Attachment cleanup failed unexpectedly." }, { status: 500 });
  }
});
