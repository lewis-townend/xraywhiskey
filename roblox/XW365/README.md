# XW365 Roblox client

This folder contains the Roblox Studio side of the shared XW365 mail integration.

## Required setup
1. Publish/enable HTTP requests for the Roblox experience.
2. In Roblox Creator Hub, add a secret named `WYRPC_XW365_SECRET`.
3. Set the Supabase Edge Function secret `ROBLOX_XW365_SHARED_SECRET` to the exact same long random value. Do not put this value in a LocalScript, source control, or chat.
4. Ensure each member's Roblox numeric user ID is stored in `public.profiles.roblox_id`. The integration refuses accounts that are not linked.
5. Put `Server.server.lua` in ServerScriptService and `Laptop.client.lua` in StarterPlayer/StarterPlayerScripts.

The LocalScript never calls Supabase directly. Roblox server code holds the secret and calls the Edge Function, which reads and writes the same `xw365_messages` table used by the website. Website XW365 remains unchanged.

## Current game client scope
Inbox, Sent, open/read, and send text messages are included. Attachments, drafts, CC, archive/spam/trash, and the full website account-management UI remain website features for now. The Roblox compose field currently accepts the recipient's WYRPC profile UUID; the directory endpoint is available for a future recipient picker.
