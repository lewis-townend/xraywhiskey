-- Place in ServerScriptService. Enable HTTP Requests and add a Creator Hub secret
-- named WYRPC_XW365_SECRET with the same value as the Supabase function secret.
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")

local ENDPOINT = "https://ogazoqutffdmpqplhggl.supabase.co/functions/v1/roblox-xw365"
local remote = ReplicatedStorage:FindFirstChild("XW365Request") or Instance.new("RemoteFunction")
remote.Name = "XW365Request"
remote.Parent = ReplicatedStorage

local function request(player, payload)
    if typeof(payload) ~= "table" or typeof(payload.action) ~= "string" then
        return { ok=false, error="Invalid request." }
    end
    payload.robloxUserId = tostring(player.UserId)
    local ok, result = pcall(function()
        local secret = HttpService:GetSecret("WYRPC_XW365_SECRET")
        local raw = HttpService:RequestAsync({
            Url = ENDPOINT,
            Method = "POST",
            Headers = { ["Content-Type"]="application/json", ["x-wyrpc-roblox-secret"]=secret },
            Body = HttpService:JSONEncode(payload),
        })
        local data = HttpService:JSONDecode(raw.Body)
        if not raw.Success then error(data.error or "Mail request failed.") end
        return data
    end)
    if not ok then return { ok=false, error="Mail is temporarily unavailable. Check your linked account and game server setup." } end
    result.ok = true
    return result
end
remote.OnServerInvoke = request
