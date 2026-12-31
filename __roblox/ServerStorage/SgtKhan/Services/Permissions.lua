local Players = game:GetService("Players")
local ServerStorage = game:GetService("ServerStorage")
local WebsiteAPI = require(ServerStorage.SgtKhan.Services.WebsiteAPI)

local Permissions = {}

local function refreshPlayer(player)
	local ok, member = pcall(WebsiteAPI.GetPermissions, player.UserId)
	if not ok then
		warn("[WYRP] Permission lookup failed for " .. player.Name .. ": " .. tostring(member))
		player:SetAttribute("WYRP_Linked", false)
		return
	end

	player:SetAttribute("WYRP_Linked", member.linked == true)
	player:SetAttribute("WYRP_Rank", member.rank or "")
	player:SetAttribute("WYRP_RankSortId", tonumber(member.rankSortId) or -1)
	player:SetAttribute("WYRP_PermissionLevel", tonumber(member.permissionLevel) or 0)
	player:SetAttribute("WYRP_PermissionsJSON", game:GetService("HttpService"):JSONEncode(member.permissions or {}))
end

function Permissions.Start()
	task.spawn(function()
		while true do
			for _, player in ipairs(Players:GetPlayers()) do
				task.spawn(refreshPlayer, player)
			end
			task.wait(60)
		end
	end)
end

function Permissions.HasPermission(player, permissionKey)
	local raw = player:GetAttribute("WYRP_PermissionsJSON")
	if type(raw) ~= "string" then
		return false
	end
	local ok, keys = pcall(function()
		return game:GetService("HttpService"):JSONDecode(raw)
	end)
	if not ok or type(keys) ~= "table" then
		return false
	end
	for _, key in ipairs(keys) do
		if key == permissionKey then
			return true
		end
	end
	return false
end

return Permissions
