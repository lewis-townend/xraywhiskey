local HttpService = game:GetService("HttpService")
local ServerStorage = game:GetService("ServerStorage")
local WebConfig = require(ServerStorage:WaitForChild("SgtKhan"):WaitForChild("Shared"):WaitForChild("WebConfig"))

local WebsiteAPI = {}

local function getBaseUrl()
	local domain = tostring(WebConfig.websiteDomain or ""):gsub("/+$", "")
	if domain == "" then
		error("WebConfig.websiteDomain is not configured.")
	end
	if not domain:match("^https?://") then
		domain = "https://" .. domain
	end
	return domain
end

local function getApiSecret()
	local ok, secret = pcall(function()
		return HttpService:GetSecret("WYRP_ROBLOX_API_KEY")
	end)
	if not ok or not secret then
		error("Create the WYRP_ROBLOX_API_KEY secret in Roblox Experience Secrets.")
	end
	return secret
end

function WebsiteAPI.Request(path, body)
	local url = getBaseUrl() .. "/api/roblox/" .. path:gsub("^/", "")
	local response = HttpService:RequestAsync({
		Url = url,
		Method = "POST",
		Headers = {
			["Content-Type"] = "application/json",
			["x-wyrp-api-key"] = getApiSecret(),
		},
		Body = HttpService:JSONEncode(body or {}),
	})

	if not response.Success then
		error("WYRP API returned HTTP " .. tostring(response.StatusCode))
	end

	local decoded = HttpService:JSONDecode(response.Body)
	if not decoded.success then
		error(decoded.message or "WYRP API request failed.")
	end
	return decoded
end

function WebsiteAPI.GetPermissions(userId)
	local response = WebsiteAPI.Request("permissions", { userId = tostring(userId) })
	return response.member
end

function WebsiteAPI.ClaimNotifications(userId)
	local response = WebsiteAPI.Request("notifications/claim", { userId = tostring(userId) })
	return response.notifications or {}
end

return WebsiteAPI
