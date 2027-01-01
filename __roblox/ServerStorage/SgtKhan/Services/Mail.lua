local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")

local WebsiteAPI = require(ServerStorage:WaitForChild("SgtKhan"):WaitForChild("Services"):WaitForChild("WebsiteAPI"))

local Mail = {}
local REMOTE_NAME = "XW365MailRequest"

local function invokeWebsite(player, action, payload)
	local request = {
		userId = tostring(player.UserId),
	}

	if action == "list" then
		request.folder = payload.folder == "sent" and "sent" or "inbox"
	elseif action == "directory" then
		request.query = tostring(payload.query or ""):sub(1, 80)
	elseif action == "send" then
		request.recipientId = tostring(payload.recipientId or "")
		request.subject = tostring(payload.subject or "")
		request.body = tostring(payload.body or "")
		request.ccRecipientIds = typeof(payload.ccRecipientIds) == "table" and payload.ccRecipientIds or {}
	elseif action == "read" then
		request.messageId = tostring(payload.messageId or "")
	else
		return { success = false, message = "That mail action is not supported." }
	end

	return WebsiteAPI.Request("mail/" .. action, request)
end

function Mail.Start()
	local remote = ReplicatedStorage:FindFirstChild(REMOTE_NAME)
	if not remote then
		remote = Instance.new("RemoteFunction")
		remote.Name = REMOTE_NAME
		remote.Parent = ReplicatedStorage
	end

	remote.OnServerInvoke = function(player, payload)
		if typeof(payload) ~= "table" or typeof(payload.action) ~= "string" then
			return { success = false, message = "Invalid mail request." }
		end

		local ok, result = pcall(invokeWebsite, player, payload.action, payload)
		if not ok then
			warn("[WYRP XW365] " .. tostring(result))
			return { success = false, message = "XW365 is temporarily unavailable. Please try again." }
		end
		return result
	end

	print("[WYRP] XW365 Roblox mail bridge started.")
end

return Mail
