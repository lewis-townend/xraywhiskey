-- Trigger-only bridge: do not expose it as a callable PostgREST RPC.
revoke all on function public.queue_community_notification_for_roblox()
  from public, anon, authenticated;

-- The manual Roblox notification queue is intentionally available to signed-in
-- users only, with its own notifications.send permission check.
revoke all on function public.queue_roblox_notification(text, smallint, text, text)
  from public, anon;
grant execute on function public.queue_roblox_notification(text, smallint, text, text)
  to authenticated;
