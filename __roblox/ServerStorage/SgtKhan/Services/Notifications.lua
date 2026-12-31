local Players = game:GetService("Players")
local ServerStorage = game:GetService("ServerStorage")
local Shared = ServerStorage:WaitForChild("SgtKhan"):WaitForChild("Shared")
local StreamInstance = Shared:WaitForChild("Stream")
local Stream = StreamInstance
if StreamInstance:IsA("ModuleScript") then
	local ok, result = pcall(require, StreamInstance)
	if ok then
		Stream = result
	else
		warn("[WYRP] Could not load Shared.Stream: " .. tostring(result))
	end
end
local WebsiteAPI = require(ServerStorage.SgtKhan.Services.WebsiteAPI)

local Notifications = {}

local function getTemplate(style)
	local key = "NotificationStyle" .. tostring(style)

	-- Stream may be a ModuleScript returning a template table, or a Folder
	-- containing templates (sometimes nested in subfolders).
	if type(Stream) == "table" then
		local template = Stream[key]
		if typeof(template) == "Instance" then
			return template
		end
	end

	local child = StreamInstance:FindFirstChild(key, true)
	if child then
		return child
	end

	-- Existing WYRP UI assets use the legacy misspelling "NoticationStyle".
	-- Accept both spellings so the templates do not need renaming in Studio.
	local legacyKey = "NoticationStyle" .. tostring(style)
	child = StreamInstance:FindFirstChild(legacyKey, true)
	if child then
		return child
	end

	-- Fallback: search the whole SgtKhan tree in case Shared/Stream was
	-- duplicated or the templates were placed in a sibling folder.
	local root = ServerStorage:FindFirstChild("SgtKhan")
	local fallback = root and root:FindFirstChild(key, true)
	if fallback then
		warn("[WYRP] Found " .. key .. " outside Shared.Stream at " .. fallback:GetFullName())
		return fallback
	end

	local children = {}
	for _, item in ipairs(StreamInstance:GetDescendants()) do
		table.insert(children, item:GetFullName() .. " [" .. item.ClassName .. "]")
	end
	for _, item in ipairs(StreamInstance:GetChildren()) do
		table.insert(children, item:GetFullName() .. " [" .. item.ClassName .. "]")
	end
	warn("[WYRP] Could not find " .. key .. ". Stream path: " .. StreamInstance:GetFullName()
		.. " (" .. StreamInstance.ClassName .. "). Contents: "
		.. (#children > 0 and table.concat(children, ", ") or "<no descendants or children>"))
	return nil
end

local function setLabel(root, name, value, richText)
	local label = root:FindFirstChild(name, true)
	if label and (label:IsA("TextLabel") or label:IsA("TextButton") or label:IsA("TextBox")) then
		label.Text = tostring(value or "")
		label.RichText = richText == true
	end
end

function Notifications.Display(player, style, title, description)
	style = math.clamp(tonumber(style) or 1, 1, 3)
	local template = getTemplate(style)
	if not template or typeof(template) ~= "Instance" then
		warn("[WYRP] NotificationStyle" .. tostring(style) .. " was not found in SgtKhan.Shared.Stream.")
		return false
	end

	local playerGui = player:FindFirstChildOfClass("PlayerGui") or player:WaitForChild("PlayerGui", 10)
	if not playerGui then return false end

	local main = playerGui:FindFirstChild("Main") or playerGui:WaitForChild("Main", 10)
	local container = main and (main:FindFirstChild("Container") or main:WaitForChild("Container", 10))
	local notificationContainer = container and (container:FindFirstChild("NotificationContainer") or container:WaitForChild("NotificationContainer", 10))
	if not notificationContainer then
		warn("[WYRP] NotificationContainer was not found for " .. player.Name)
		return false
	end

	local notification = template:Clone()
	notification.Name = "WYRPNotification_" .. tostring(style)
	if notification:IsA("GuiObject") then
		notification.Visible = true
	end
	local useRichText = style == 3
	setLabel(notification, "Title", title, useRichText)
	setLabel(notification, "Description", description, useRichText)
	notification.Parent = notificationContainer

	task.delay(5, function()
		if notification and notification.Parent then
			notification:Destroy()
		end
	end)
	return true
end

function Notifications.Start()
	task.spawn(function()
		while true do
			for _, player in ipairs(Players:GetPlayers()) do
				task.spawn(function()
					local ok, pending = pcall(WebsiteAPI.ClaimNotifications, player.UserId)
					if not ok then
						warn("[WYRP] Notification check failed for " .. player.Name .. ": " .. tostring(pending))
						return
					end
					for _, item in ipairs(pending) do
						if player.Parent ~= Players then break end
						Notifications.Display(player, item.notification_style, item.title, item.description)
						task.wait(5)
					end
				end)
			end
			task.wait(3)
		end
	end)
end

return Notifications
