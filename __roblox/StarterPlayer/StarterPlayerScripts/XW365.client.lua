local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local remote = ReplicatedStorage:WaitForChild("XW365MailRequest")

local palette = {
	desktopTop = Color3.fromRGB(23, 39, 67),
	desktopBottom = Color3.fromRGB(70, 101, 143),
	taskbar = Color3.fromRGB(20, 27, 40),
	window = Color3.fromRGB(248, 249, 252),
	titlebar = Color3.fromRGB(237, 240, 246),
	sidebar = Color3.fromRGB(242, 244, 248),
	text = Color3.fromRGB(35, 45, 62),
	muted = Color3.fromRGB(105, 115, 130),
	accent = Color3.fromRGB(55, 94, 151),
	row = Color3.fromRGB(246, 248, 251),
	border = Color3.fromRGB(224, 229, 237),
}

local function make(parent, className, properties)
	local object = Instance.new(className)
	for key, value in pairs(properties or {}) do
		object[key] = value
	end
	object.Parent = parent
	return object
end

local function round(object, radius)
	make(object, "UICorner", { CornerRadius = UDim.new(0, radius or 8) })
end

local function stroke(object, colour, transparency)
	make(object, "UIStroke", {
		Color = colour or palette.border,
		Transparency = transparency or 0,
		Thickness = 1,
	})
end

local function invoke(payload)
	local ok, result = pcall(function()
		return remote:InvokeServer(payload)
	end)
	if not ok then
		return { success = false, message = "Could not connect to XW365." }
	end
	return result
end

local gui = make(player:WaitForChild("PlayerGui"), "ScreenGui", {
	Name = "WYRPCDesktop",
	ResetOnSpawn = false,
	IgnoreGuiInset = true,
	DisplayOrder = 40,
})

local desktop = make(gui, "Frame", {
	Name = "Desktop",
	Size = UDim2.fromScale(1, 1),
	BackgroundTransparency = 1,
	BorderSizePixel = 0,
})
local taskbar = make(desktop, "Frame", {
	Visible = false,
	AnchorPoint = Vector2.new(0.5, 1),
	Position = UDim2.new(0.5, 0, 1, -8),
	Size = UDim2.new(1, -16, 0, 48),
	BackgroundColor3 = palette.taskbar,
	BackgroundTransparency = 0.08,
	BorderSizePixel = 0,
})
round(taskbar, 12)
make(taskbar, "TextLabel", {
	BackgroundTransparency = 1,
	Position = UDim2.fromOffset(12, 0),
	Size = UDim2.fromOffset(54, 48),
	Font = Enum.Font.GothamBold,
	Text = "⊞",
	TextColor3 = Color3.fromRGB(245, 248, 255),
	TextSize = 25,
})

local clock = make(taskbar, "TextLabel", {
	AnchorPoint = Vector2.new(1, 0.5),
	Position = UDim2.new(1, -16, 0.5, 0),
	Size = UDim2.fromOffset(120, 30),
	BackgroundTransparency = 1,
	Font = Enum.Font.Gotham,
	Text = os.date("%H:%M"),
	TextColor3 = Color3.fromRGB(240, 244, 250),
	TextSize = 14,
})
task.spawn(function()
	while gui.Parent do
		clock.Text = os.date("%H:%M")
		task.wait(30)
	end
end)

local appShortcut = make(desktop, "TextButton", {
	Name = "XW365Shortcut",
	Position = UDim2.new(1, -150, 1, -74),
	Size = UDim2.fromOffset(132, 48),
	BackgroundTransparency = 1,
	Text = "",
	AutoButtonColor = false,
})
-- The shortcut's icon area is intentionally left completely blank.
make(appShortcut, "TextLabel", {
	Position = UDim2.fromOffset(0, 0),
	Size = UDim2.new(1, 0, 1, 0),
	BackgroundTransparency = 1,
	Font = Enum.Font.Gotham,
	Text = "XW365 Mail",
	TextColor3 = Color3.fromRGB(255, 255, 255),
	TextSize = 13,
	TextStrokeTransparency = 1,
	BackgroundColor3 = Color3.fromRGB(248, 249, 252),
	BackgroundTransparency = 0.08,
})
round(appShortcut, 9)
stroke(appShortcut, Color3.fromRGB(210, 218, 230), 0.2)

local window = make(desktop, "Frame", {
	Name = "XW365Window",
	Visible = false,
	AnchorPoint = Vector2.new(0.5, 0.5),
	Position = UDim2.fromScale(0.5, 0.49),
	Size = UDim2.new(0.78, 0, 0.76, 0),
	BackgroundColor3 = palette.window,
	BorderSizePixel = 0,
})
round(window, 12)
stroke(window, Color3.fromRGB(190, 199, 212), 0.15)
make(window, "UISizeConstraint", { MinSize = Vector2.new(560, 390), MaxSize = Vector2.new(1040, 720) })

local titlebar = make(window, "Frame", {
	Size = UDim2.new(1, 0, 0, 48),
	BackgroundColor3 = palette.titlebar,
	BorderSizePixel = 0,
})
round(titlebar, 12)
make(titlebar, "TextLabel", {
	Position = UDim2.fromOffset(18, 0),
	Size = UDim2.new(1, -70, 1, 0),
	BackgroundTransparency = 1,
	Font = Enum.Font.GothamSemibold,
	Text = "XW365  |  Internal Mail",
	TextColor3 = palette.text,
	TextSize = 16,
	TextXAlignment = Enum.TextXAlignment.Left,
})
local minimise = make(titlebar, "TextButton", {
	AnchorPoint = Vector2.new(1, 0.5),
	Position = UDim2.new(1, -48, 0.5, 0),
	Size = UDim2.fromOffset(30, 30),
	BackgroundColor3 = Color3.fromRGB(225, 229, 236),
	Text = "–", Font = Enum.Font.Gotham, TextColor3 = palette.text, TextSize = 20, BorderSizePixel = 0,
})
round(minimise, 7)
minimise.Activated:Connect(function() window.Visible = false end)

local close = make(titlebar, "TextButton", {
	AnchorPoint = Vector2.new(1, 0.5),
	Position = UDim2.new(1, -10, 0.5, 0),
	Size = UDim2.fromOffset(32, 30),
	BackgroundColor3 = Color3.fromRGB(225, 229, 236),
	Text = "×",
	Font = Enum.Font.Gotham,
	TextColor3 = palette.text,
	TextSize = 22,
	BorderSizePixel = 0,
})
round(close, 7)

local sidebar = make(window, "Frame", {
	Position = UDim2.fromOffset(0, 48),
	Size = UDim2.new(0, 148, 1, -48),
	BackgroundColor3 = palette.sidebar,
	BorderSizePixel = 0,
})
local content = make(window, "Frame", {
	Position = UDim2.fromOffset(148, 48),
	Size = UDim2.new(1, -148, 1, -48),
	BackgroundColor3 = palette.window,
	BorderSizePixel = 0,
})
local status = make(content, "TextLabel", {
	Position = UDim2.fromOffset(16, 8),
	Size = UDim2.new(1, -32, 0, 28),
	BackgroundTransparency = 1,
	Font = Enum.Font.Gotham,
	Text = "Your WYRPC mailbox",
	TextColor3 = palette.muted,
	TextSize = 13,
	TextXAlignment = Enum.TextXAlignment.Left,
})
local list = make(content, "ScrollingFrame", {
	Position = UDim2.fromOffset(14, 42),
	Size = UDim2.new(1, -28, 1, -56),
	BackgroundTransparency = 1,
	BorderSizePixel = 0,
	ScrollBarThickness = 5,
	CanvasSize = UDim2.new(),
})
local listLayout = make(list, "UIListLayout", {
	Padding = UDim.new(0, 7),
	SortOrder = Enum.SortOrder.LayoutOrder,
})
listLayout:GetPropertyChangedSignal("AbsoluteContentSize"):Connect(function()
	list.CanvasSize = UDim2.fromOffset(0, listLayout.AbsoluteContentSize.Y + 12)
end)

local function clearList()
	for _, child in ipairs(list:GetChildren()) do
		if child:IsA("GuiObject") and child ~= listLayout then
			child:Destroy()
		end
	end
end

local function addButton(parent, text, position, size, callback, primary)
	local button = make(parent, "TextButton", {
		Position = position,
		Size = size,
		BackgroundColor3 = primary and palette.accent or Color3.fromRGB(228, 234, 243),
		Text = text,
		Font = Enum.Font.GothamMedium,
		TextColor3 = primary and Color3.new(1, 1, 1) or palette.text,
		TextSize = 13,
		BorderSizePixel = 0,
		AutoButtonColor = true,
	})
	round(button, 7)
	button.Activated:Connect(callback)
	return button
end

local function addText(parent, text, position, size, textSize, colour, font)
	return make(parent, "TextLabel", {
		Position = position,
		Size = size,
		BackgroundTransparency = 1,
		Font = font or Enum.Font.Gotham,
		Text = text,
		TextColor3 = colour or palette.text,
		TextSize = textSize or 13,
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Center,
	})
end

local loadFolder
local function showMessage(message, folder)
	clearList()
	status.Text = message.subject
	addText(list, "From: " .. message.sender .. "     To: " .. message.recipient,
		UDim2.fromOffset(4, 0), UDim2.new(1, -8, 0, 30), 12, palette.muted)
	addText(list, message.body, UDim2.fromOffset(4, 38),
		UDim2.new(1, -8, 0, 260), 14, palette.text)
	if not message.isSent and not message.read then
		invoke({ action = "read", messageId = message.id })
	end
	addButton(list, "← Back to " .. (folder == "sent" and "Sent" or "Inbox"),
		UDim2.fromOffset(4, 308), UDim2.fromOffset(130, 34), function()
			loadFolder(folder)
		end)
end

loadFolder = function(folder)
	clearList()
	status.Text = "Loading..."
	local result = invoke({ action = "list", folder = folder })
	if not result or not result.success then
		status.Text = result and result.message or "The mailbox could not be loaded."
		return
	end
	local messages = result.messages or {}
	status.Text = (folder == "sent" and "Sent items" or "Inbox") .. "  •  " .. tostring(#messages) .. " messages"
	for _, message in ipairs(messages) do
		local row = make(list, "TextButton", {
			Size = UDim2.new(1, -8, 0, 68),
			BackgroundColor3 = palette.row,
			Text = "",
			BorderSizePixel = 0,
			AutoButtonColor = true,
		})
		round(row, 8)
		stroke(row, palette.border, 0.25)
		local heading = folder == "sent" and ("To: " .. message.recipient) or ("From: " .. message.sender)
		addText(row, heading .. "  •  " .. message.subject,
			UDim2.fromOffset(12, 7), UDim2.new(1, -24, 0, 23), 13, palette.text, Enum.Font.GothamSemibold)
		addText(row, message.body, UDim2.fromOffset(12, 33),
			UDim2.new(1, -24, 0, 24), 12, palette.muted)
		row.Activated:Connect(function()
			showMessage(message, folder)
		end)
	end
end

local function compose()
	clearList()
	status.Text = "New message"

	local form = make(list, "Frame", {
		Size = UDim2.new(1, -8, 0, 460),
		BackgroundTransparency = 1,
	})
	local search = make(form, "TextBox", {
		Size = UDim2.new(1, 0, 0, 36),
		BackgroundColor3 = palette.row,
		PlaceholderText = "Find a member by name or internal email",
		Text = "",
		Font = Enum.Font.Gotham,
		TextSize = 13,
		TextColor3 = palette.text,
		ClearTextOnFocus = false,
		BorderSizePixel = 0,
	})
	round(search, 7)
	local chosen = addText(form, "No recipient selected",
		UDim2.fromOffset(2, 42), UDim2.new(1, -8, 0, 25), 12, palette.muted)
	local results = make(form, "Frame", {
		Position = UDim2.fromOffset(0, 104),
		Size = UDim2.new(1, -8, 0, 90),
		BackgroundTransparency = 1,
	})
	local subject = make(form, "TextBox", {
		Position = UDim2.fromOffset(0, 202),
		Size = UDim2.new(1, -8, 0, 36),
		BackgroundColor3 = palette.row,
		PlaceholderText = "Subject",
		Text = "",
		Font = Enum.Font.Gotham,
		TextSize = 13,
		TextColor3 = palette.text,
		ClearTextOnFocus = false,
		BorderSizePixel = 0,
	})
	round(subject, 7)
	local body = make(form, "TextBox", {
		Position = UDim2.fromOffset(0, 246),
		Size = UDim2.new(1, -8, 0, 150),
		BackgroundColor3 = palette.row,
		PlaceholderText = "Write your message...",
		Text = "",
		Font = Enum.Font.Gotham,
		TextSize = 13,
		TextColor3 = palette.text,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextWrapped = true,
		MultiLine = true,
		ClearTextOnFocus = false,
		BorderSizePixel = 0,
	})
	round(body, 7)

	local selectedId
	addButton(form, "Search directory", UDim2.fromOffset(0, 72),
		UDim2.fromOffset(132, 27), function()
			for _, child in ipairs(results:GetChildren()) do
				child:Destroy()
			end
			status.Text = "Searching the member directory..."
			local response = invoke({ action = "directory", query = search.Text })
			if not response or not response.success then
				status.Text = response and response.message or "The directory is unavailable."
				return
			end
			status.Text = "Select a recipient"
			for index, contact in ipairs(response.contacts or {}) do
				local pick = addButton(results,
					contact.name .. "  •  " .. contact.email,
					UDim2.fromOffset(0, (index - 1) * 30),
					UDim2.new(1, 0, 0, 27), function()
						selectedId = contact.id
						chosen.Text = "To: " .. contact.name .. "  (" .. contact.email .. ")"
						for _, child in ipairs(results:GetChildren()) do
							child:Destroy()
						end
					end)
				pick.TextXAlignment = Enum.TextXAlignment.Left
			end
			if #(response.contacts or {}) == 0 then
				chosen.Text = "No matching members found."
			end
		end)

	addButton(form, "Send message", UDim2.fromOffset(0, 406),
		UDim2.fromOffset(120, 36), function()
			if not selectedId then
				status.Text = "Choose a recipient from the directory first."
				return
			end
			if body.Text:match("^%s*$") then
				status.Text = "Enter a message before sending."
				return
			end
			status.Text = "Sending..."
			local response = invoke({
				action = "send",
				recipientId = selectedId,
				subject = subject.Text,
				body = body.Text,
			})
			if response and response.success then
				status.Text = "Message sent successfully."
				subject.Text = ""
				body.Text = ""
			else
				status.Text = response and response.message or "The message could not be sent."
			end
		end, true)
end

local function navButton(text, y, callback)
	return addButton(sidebar, text, UDim2.fromOffset(10, y),
		UDim2.new(1, -20, 0, 36), callback)
end

navButton("Inbox", 14, function()
	loadFolder("inbox")
end)
navButton("Sent", 58, function()
	loadFolder("sent")
end)
navButton("New mail", 102, compose)

local searchBox = make(sidebar, "TextBox", {
	Position = UDim2.fromOffset(10, 154), Size = UDim2.new(1, -20, 0, 34),
	BackgroundColor3 = Color3.fromRGB(255, 255, 255), BorderSizePixel = 0,
	PlaceholderText = "Search mail", Text = "", ClearTextOnFocus = false,
	Font = Enum.Font.Gotham, TextSize = 12, TextColor3 = palette.text,
})
round(searchBox, 6)
searchBox:GetPropertyChangedSignal("Text"):Connect(function()
	local query = string.lower(searchBox.Text)
	for _, child in ipairs(list:GetChildren()) do
		if child:IsA("TextButton") then
			child.Visible = query == "" or string.find(string.lower(child.Text), query, 1, true) ~= nil
		end
	end
end)

appShortcut.Activated:Connect(function()
	window.Visible = true
	window.Size = UDim2.new(0.72, 0, 0.68, 0)
	TweenService:Create(window, TweenInfo.new(0.16, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
		Size = UDim2.new(0.78, 0, 0.76, 0),
	}):Play()
	loadFolder("inbox")
end)

close.Activated:Connect(function()
	window.Visible = false
end)
