-- XW365 Mail: branded, Outlook-style desktop mail client.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local remote = ReplicatedStorage:WaitForChild("XW365MailRequest")

local C = {
	blue = Color3.fromRGB(0, 103, 192),
	blueDark = Color3.fromRGB(0, 84, 155),
	ink = Color3.fromRGB(32, 31, 30),
	muted = Color3.fromRGB(96, 94, 92),
	line = Color3.fromRGB(225, 223, 221),
	canvas = Color3.fromRGB(255, 255, 255),
	soft = Color3.fromRGB(250, 249, 248),
	hover = Color3.fromRGB(243, 242, 241),
	selected = Color3.fromRGB(232, 240, 250),
	nav = Color3.fromRGB(248, 247, 246),
	green = Color3.fromRGB(16, 124, 65),
}

local function make(parent, className, props)
	local item = Instance.new(className)
	for k, v in pairs(props or {}) do item[k] = v end
	item.Parent = parent
	return item
end
local function round(item, radius)
	make(item, "UICorner", { CornerRadius = UDim.new(0, radius or 5) })
end
local function line(parent, position, size)
	return make(parent, "Frame", { Position = position, Size = size, BackgroundColor3 = C.line, BorderSizePixel = 0 })
end
local function label(parent, text, position, size, fontSize, colour, font, align)
	return make(parent, "TextLabel", {
		Position = position, Size = size, BackgroundTransparency = 1,
		Font = font or Enum.Font.Gotham, Text = text, TextColor3 = colour or C.ink,
		TextSize = fontSize or 13, TextXAlignment = align or Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Center, TextTruncate = Enum.TextTruncate.AtEnd,
	})
end
local function button(parent, text, position, size, callback, primary)
	local b = make(parent, "TextButton", {
		Position = position, Size = size, BackgroundColor3 = primary and C.blue or C.canvas,
		BorderSizePixel = 0, Text = text, Font = Enum.Font.GothamMedium,
		TextSize = 13, TextColor3 = primary and Color3.new(1,1,1) or C.ink,
		AutoButtonColor = true,
	})
	round(b, 4)
	if not primary then
		make(b, "UIStroke", { Color = C.line, Thickness = 1 })
	end
	b.Activated:Connect(callback)
	return b
end
local function invoke(payload)
	local ok, result = pcall(function() return remote:InvokeServer(payload) end)
	if not ok then return { success = false, message = "Could not connect to XW365." } end
	return result
end
local function clear(parent, keep)
	for _, child in ipairs(parent:GetChildren()) do
		if child ~= keep and child:IsA("GuiObject") then child:Destroy() end
	end
end

local gui = make(player:WaitForChild("PlayerGui"), "ScreenGui", {
	Name = "XW365Outlook", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 40,
})
local shortcut = make(gui, "TextButton", {
	Name = "XW365MailShortcut", AnchorPoint = Vector2.new(1,1),
	Position = UDim2.new(1,-24,1,-24), Size = UDim2.fromOffset(132,42),
	BackgroundColor3 = C.canvas, BorderSizePixel = 0, Text = "✉   XW365 Mail",
	Font = Enum.Font.GothamSemibold, TextSize = 13, TextColor3 = C.blue,
})
round(shortcut, 7)
make(shortcut, "UIStroke", { Color = C.line, Thickness = 1 })

-- Compact floating application window, not a full-screen desktop.
local win = make(gui, "Frame", {
	Name = "OutlookWindow", Visible = false, AnchorPoint = Vector2.new(.5,.5),
	Position = UDim2.fromScale(.5,.49), Size = UDim2.new(.84,0,.78,0),
	BackgroundColor3 = C.canvas, BorderSizePixel = 0,
})
round(win, 8)
make(win, "UIStroke", { Color = Color3.fromRGB(185,190,196), Thickness = 1 })
make(win, "UISizeConstraint", { MinSize = Vector2.new(650,440), MaxSize = Vector2.new(1180,790) })

-- Outlook blue application header.
local top = make(win, "Frame", { Size = UDim2.new(1,0,0,42), BackgroundColor3 = C.blue, BorderSizePixel = 0 })
label(top, "▦", UDim2.fromOffset(14,0), UDim2.fromOffset(28,42), 20, Color3.new(1,1,1), Enum.Font.GothamBold)
label(top, "XW365", UDim2.fromOffset(48,0), UDim2.fromOffset(76,42), 16, Color3.new(1,1,1), Enum.Font.GothamBold)
label(top, "MAIL", UDim2.fromOffset(111,1), UDim2.fromOffset(48,40), 9, Color3.fromRGB(220,237,255), Enum.Font.GothamBold)
local search = make(top, "TextBox", {
	Position = UDim2.new(.5,-145,.5,-14), Size = UDim2.fromOffset(290,28),
	BackgroundColor3 = Color3.fromRGB(255,255,255), BackgroundTransparency = .08,
	BorderSizePixel = 0, PlaceholderText = "Search mail", Text = "",
	Font = Enum.Font.Gotham, TextSize = 12, TextColor3 = C.ink,
	ClearTextOnFocus = false,
})
round(search, 4)
local profile = make(top, "Frame", { Position = UDim2.new(1,-116,.5,-15), Size = UDim2.fromOffset(30,30), BackgroundColor3 = Color3.fromRGB(225,238,250), BorderSizePixel = 0 })
round(profile, 15)
label(profile, string.upper(string.sub(player.DisplayName or player.Name,1,1)), UDim2.new(0,0,0,0), UDim2.new(1,0,1,0), 13, C.blueDark, Enum.Font.GothamBold, Enum.TextXAlignment.Center)
local minimise = button(top, "—", UDim2.new(1,-76,.5,-14), UDim2.fromOffset(30,28), function() win.Visible = false end)
local close = button(top, "×", UDim2.new(1,-40,.5,-14), UDim2.fromOffset(30,28), function() win.Visible = false end)

-- Ribbon toolbar.
local ribbon = make(win, "Frame", {
	Position = UDim2.fromOffset(0,42), Size = UDim2.new(1,0,0,76),
	BackgroundColor3 = C.canvas, BorderSizePixel = 0,
})
line(ribbon, UDim2.new(0,0,1,-1), UDim2.new(1,0,0,1))
local body = make(win, "Frame", {
	Position = UDim2.fromOffset(0,118), Size = UDim2.new(1,0,1,-118),
	BackgroundColor3 = C.canvas, BorderSizePixel = 0,
})
local nav = make(body, "Frame", {
	Size = UDim2.new(0,174,1,0), BackgroundColor3 = C.nav, BorderSizePixel = 0,
})
line(nav, UDim2.new(1,-1,0,0), UDim2.new(0,1,1,0))
local listPane = make(body, "Frame", {
	Position = UDim2.fromOffset(174,0), Size = UDim2.new(0,310,1,0),
	BackgroundColor3 = C.canvas, BorderSizePixel = 0,
})
line(listPane, UDim2.new(1,-1,0,0), UDim2.new(0,1,1,0))
local reading = make(body, "Frame", {
	Position = UDim2.fromOffset(484,0), Size = UDim2.new(1,-484,1,0),
	BackgroundColor3 = C.canvas, BorderSizePixel = 0,
})
local folderTitle = label(nav, "FAVOURITES", UDim2.fromOffset(16,12), UDim2.new(1,-28,0,22), 10, C.muted, Enum.Font.GothamBold)
local listTitle = label(listPane, "Inbox", UDim2.fromOffset(16,10), UDim2.new(1,-32,0,28), 19, C.ink, Enum.Font.GothamSemibold)
local listSub = label(listPane, "Your messages", UDim2.fromOffset(16,38), UDim2.new(1,-32,0,20), 11, C.muted)
local rows = make(listPane, "ScrollingFrame", {
	Position = UDim2.fromOffset(0,66), Size = UDim2.new(1,0,1,-66),
	BackgroundTransparency = 1, BorderSizePixel = 0, ScrollBarThickness = 4,
	CanvasSize = UDim2.new(),
})
local rowLayout = make(rows, "UIListLayout", { Padding = UDim.new(0,1), SortOrder = Enum.SortOrder.LayoutOrder })
rowLayout:GetPropertyChangedSignal("AbsoluteContentSize"):Connect(function()
	rows.CanvasSize = UDim2.fromOffset(0,rowLayout.AbsoluteContentSize.Y+8)
end)
local currentFolder = "inbox"
local currentMessages = {}
local selectedMessage = nil
local replyMode = nil
local showFolder
local showMessage
local compose

local status = label(reading, "Select a message to read", UDim2.fromOffset(22,20), UDim2.new(1,-44,0,22), 12, C.muted)
local function readingPlaceholder(text)
	clear(reading)
	status = label(reading, text, UDim2.fromOffset(22,20), UDim2.new(1,-44,0,22), 12, C.muted)
end

local function navItem(text, y, folder, icon)
	local b = make(nav, "TextButton", {
		Position = UDim2.fromOffset(8,y), Size = UDim2.new(1,-16,0,34),
		BackgroundColor3 = C.nav, BorderSizePixel = 0, Text = icon .. "   " .. text,
		Font = Enum.Font.Gotham, TextSize = 13, TextColor3 = C.ink,
		TextXAlignment = Enum.TextXAlignment.Left, AutoButtonColor = false,
	})
	round(b,4)
	b.Activated:Connect(function() showFolder(folder) end)
	return b
end
local inboxNav = navItem("Inbox",42,"inbox","▣")
local sentNav = navItem("Sent Items",78,"sent","➤")
local newNav = button(nav, "＋   New mail", UDim2.fromOffset(8,126), UDim2.new(1,-16,0,36), function() compose() end, true)
label(nav, "FOLDERS", UDim2.fromOffset(16,178), UDim2.new(1,-28,0,20), 10, C.muted, Enum.Font.GothamBold)
navItem("Inbox",204,"inbox","▣")
navItem("Sent Items",240,"sent","➤")
line(nav, UDim2.new(0,14,1,-42), UDim2.new(1,-28,0,1))
label(nav, "WYRPC COMMUNITY", UDim2.fromOffset(14,0), UDim2.new(1,-24,1,-12), 9, C.muted, Enum.Font.GothamBold)

local homeTab = label(ribbon, "HOME", UDim2.fromOffset(16,0), UDim2.fromOffset(52,30), 10, C.blue, Enum.Font.GothamBold)
local viewTab = label(ribbon, "VIEW", UDim2.fromOffset(78,0), UDim2.fromOffset(48,30), 10, C.muted, Enum.Font.GothamMedium)
line(ribbon, UDim2.fromOffset(14,29), UDim2.fromOffset(42,2)).BackgroundColor3 = C.blue
local refreshButton = button(ribbon, "↻   Refresh", UDim2.fromOffset(12,36), UDim2.fromOffset(104,32), function() showFolder(currentFolder) end)
local newButton = button(ribbon, "＋   New mail", UDim2.fromOffset(124,36), UDim2.fromOffset(112,32), function() compose() end, true)
local ribbonHint = label(ribbon, "XW365  /  Mail", UDim2.new(1,-150,0,28), UDim2.fromOffset(130,40), 11, C.muted, Enum.Font.Gotham, Enum.TextXAlignment.Right)

local function filteredMessages()
	local q = string.lower(search.Text)
	local result = {}
	for _, m in ipairs(currentMessages) do
		local sender = string.lower(tostring(m.sender or ""))
		local recipient = string.lower(tostring(m.recipient or ""))
		local subject = string.lower(tostring(m.subject or ""))
		local bodyText = string.lower(tostring(m.body or ""))
		if q == "" or string.find(sender,q,1,true) or string.find(recipient,q,1,true)
			or string.find(subject,q,1,true) or string.find(bodyText,q,1,true) then
			table.insert(result,m)
		end
	end
	return result
end

showMessage = function(message)
	selectedMessage = message
	clear(reading)
	local subject = label(reading, message.subject ~= "" and message.subject or "(no subject)",
		UDim2.fromOffset(24,18), UDim2.new(1,-48,0,36), 20, C.ink, Enum.Font.GothamSemibold)
	local meta = label(reading, "From  " .. tostring(message.sender or "Unknown"),
		UDim2.fromOffset(24,62), UDim2.new(1,-48,0,22), 12, C.muted)
	local to = label(reading, "To  " .. tostring(message.recipient or "Unknown"),
		UDim2.fromOffset(24,86), UDim2.new(1,-48,0,22), 12, C.muted)
	local ccLine = label(reading, "Cc  " .. tostring(message.cc or "—"), UDim2.fromOffset(24,110), UDim2.new(1,-48,0,22), 11, C.muted)
	line(reading, UDim2.fromOffset(24,142), UDim2.new(1,-48,0,1))
	local actionBar = make(reading, "Frame", { Position=UDim2.fromOffset(24,150), Size=UDim2.new(1,-48,34), BackgroundTransparency=1 })
	button(actionBar,"↩ Reply",UDim2.fromOffset(0,0),UDim2.fromOffset(82,30),function() compose(message,"reply") end,true)
	button(actionBar,"↩ Reply all",UDim2.fromOffset(90,0),UDim2.fromOffset(94,30),function() compose(message,"replyAll") end)
	button(actionBar,"→ Forward",UDim2.fromOffset(192,0),UDim2.fromOffset(90,30),function() compose(message,"forward") end)
	line(reading, UDim2.fromOffset(24,194), UDim2.new(1,-48,0,1))
	local content = make(reading, "TextLabel", {
		Position = UDim2.fromOffset(24,212), Size = UDim2.new(1,-48,1,-240),
		BackgroundTransparency = 1, Font = Enum.Font.Gotham, Text = tostring(message.body or ""),
		TextColor3 = C.ink, TextSize = 14, TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left, TextYAlignment = Enum.TextYAlignment.Top,
	})
	if not message.isSent and not message.read then
		invoke({ action = "read", messageId = message.id })
		message.read = true
	end
end

local function renderRows()
	clear(rows,rowLayout)
	for index,message in ipairs(filteredMessages()) do
		local selected = selectedMessage and selectedMessage.id == message.id
		local row = make(rows,"TextButton",{
			Size = UDim2.new(1,0,0,78), BackgroundColor3 = selected and C.selected or C.canvas,
			BorderSizePixel = 0, Text = "", AutoButtonColor = false, LayoutOrder = index,
		})
		local accent = make(row,"Frame",{
			Size = UDim2.new(0,3,1,0), BackgroundColor3 = selected and C.blue or C.canvas,
			BorderSizePixel = 0,
		})
		local who = currentFolder == "sent" and ("To: " .. tostring(message.recipient or "")) or tostring(message.sender or "Unknown")
		label(row,who,UDim2.fromOffset(14,7),UDim2.new(1,-24,0,20),12,C.ink,Enum.Font.GothamSemibold)
		label(row,message.subject ~= "" and message.subject or "(no subject)",UDim2.fromOffset(14,29),UDim2.new(1,-24,0,19),12,C.ink)
		label(row,tostring(message.body or ""),UDim2.fromOffset(14,50),UDim2.new(1,-24,0,18),11,C.muted)
		row.Activated:Connect(function()
			showMessage(message)
			renderRows()
		end)
	end
	listSub.Text = tostring(#filteredMessages()) .. " messages"
end

showFolder = function(folder)
	currentFolder = folder
	selectedMessage = nil
	listTitle.Text = folder == "sent" and "Sent Items" or "Inbox"
	readingPlaceholder("Select a message to read")
	listSub.Text = "Loading messages..."
	local response = invoke({ action = "list", folder = folder })
	if not response or not response.success then
		listSub.Text = response and response.message or "Mailbox unavailable"
		return
	end
	currentMessages = response.messages or {}
	renderRows()
end

compose = function(original, mode)
	selectedMessage = nil
	clear(reading)
	local modeTitle = mode == "forward" and "Forward message" or (mode and "Reply" or "New message")
	label(reading,modeTitle,UDim2.fromOffset(24,18),UDim2.new(1,-48,0,34),20,C.ink,Enum.Font.GothamSemibold)
	line(reading,UDim2.fromOffset(24,58),UDim2.new(1,-48,0,1))
	local toBox=make(reading,"TextBox",{Position=UDim2.fromOffset(24,70),Size=UDim2.new(1,-48,0,32),BackgroundColor3=C.soft,BorderSizePixel=0,PlaceholderText="To — search member directory",Text="",Font=Enum.Font.Gotham,TextSize=12,TextColor3=C.ink,ClearTextOnFocus=false})
	local toPick=button(reading,"Find To",UDim2.new(1,-116,0,70),UDim2.fromOffset(92,32),function() end)
	local toLabel=label(reading,"No To recipient selected",UDim2.fromOffset(26,104),UDim2.new(1,-52,0,20),11,C.muted)
	local ccBox=make(reading,"TextBox",{Position=UDim2.fromOffset(24,130),Size=UDim2.new(1,-140,0,32),BackgroundColor3=C.soft,BorderSizePixel=0,PlaceholderText="Cc — search people to copy",Text="",Font=Enum.Font.Gotham,TextSize=12,TextColor3=C.ink,ClearTextOnFocus=false})
	local ccPick=button(reading,"Add Cc",UDim2.new(1,-116,0,130),UDim2.fromOffset(92,32),function() end)
	local ccLabel=label(reading,"Cc: none",UDim2.fromOffset(26,164),UDim2.new(1,-52,0,20),11,C.muted)
	local results=make(reading,"ScrollingFrame",{Position=UDim2.fromOffset(24,190),Size=UDim2.new(1,-48,0,72),BackgroundColor3=C.soft,BorderSizePixel=0,ScrollBarThickness=3,CanvasSize=UDim2.new()})
	local resultLayout=make(results,"UIListLayout",{Padding=UDim.new(0,2),SortOrder=Enum.SortOrder.LayoutOrder})
	resultLayout:GetPropertyChangedSignal("AbsoluteContentSize"):Connect(function() results.CanvasSize=UDim2.fromOffset(0,resultLayout.AbsoluteContentSize.Y+4) end)
	local selectedId=nil; local ccIds={}; local ccNames={}; local searchMode="to"
	local function updateCc() ccLabel.Text="Cc: "..(#ccNames>0 and table.concat(ccNames,", ") or "none") end
	local function searchDirectory(mode)
		searchMode=mode; clear(results,resultLayout)
		local query=mode=="to" and toBox.Text or ccBox.Text
		local response=invoke({action="directory",query=query})
		if not response or not response.success then toLabel.Text=response and response.message or "Directory unavailable"; return end
		for _,contact in ipairs(response.contacts or {}) do
			local pick=make(results,"TextButton",{Size=UDim2.new(1,-4,0,27),BackgroundColor3=C.canvas,BorderSizePixel=0,Text=contact.name.."  •  "..contact.email,Font=Enum.Font.Gotham,TextSize=11,TextColor3=C.ink,TextXAlignment=Enum.TextXAlignment.Left})
			pick.Activated:Connect(function()
				if searchMode=="to" then selectedId=contact.id; toLabel.Text="To: "..contact.name.." ("..contact.email..")"
				elseif contact.id~=selectedId and not table.find(ccIds,contact.id) then table.insert(ccIds,contact.id); table.insert(ccNames,contact.name); updateCc() end
				clear(results,resultLayout)
			end)
		end
		if #(response.contacts or {})==0 then toLabel.Text="No matching members found." end
	end
	toPick.Activated:Connect(function() searchDirectory("to") end)
	ccPick.Activated:Connect(function() searchDirectory("cc") end)
	if original and mode~="forward" then selectedId=original.isSent and original.recipientId or original.senderId; toLabel.Text="Replying to "..tostring(original.sender or original.recipient or "member") end
	if original and mode=="replyAll" then for _,entry in ipairs(original.ccRecipients or {}) do if entry.id~=selectedId then table.insert(ccIds,entry.id); table.insert(ccNames,entry.name) end end; updateCc() end
	local subject=make(reading,"TextBox",{Position=UDim2.fromOffset(24,272),Size=UDim2.new(1,-48,0,32),BackgroundColor3=C.soft,BorderSizePixel=0,PlaceholderText="Subject",Text=(original and ((mode=="forward" and "Fwd: " or "Re: ")..tostring(original.subject or "")) or ""),Font=Enum.Font.Gotham,TextSize=12,TextColor3=C.ink,ClearTextOnFocus=false})
	local quoted=original and ((mode=="forward" and "\n\n---------- Forwarded message ----------\n" or "\n\n---------- Original message ----------\n")..tostring(original.body or "")) or ""
	local messageBody=make(reading,"TextBox",{Position=UDim2.fromOffset(24,314),Size=UDim2.new(1,-48,1,-376),BackgroundColor3=C.soft,BorderSizePixel=0,PlaceholderText="Write your message",Text=quoted,Font=Enum.Font.Gotham,TextSize=12,TextColor3=C.ink,TextXAlignment=Enum.TextXAlignment.Left,TextYAlignment=Enum.TextYAlignment.Top,TextWrapped=true,MultiLine=true,ClearTextOnFocus=false})
	button(reading,"Send",UDim2.fromOffset(24,reading.AbsoluteSize.Y-48),UDim2.fromOffset(92,32),function()
		if not selectedId then toLabel.Text="Choose a To recipient first."; return end
		if table.find(ccIds,selectedId) then toLabel.Text="To cannot also be copied in Cc."; return end
		if messageBody.Text:match("^%s*$") then toLabel.Text="Write a message before sending."; return end
		local result=invoke({action="send",recipientId=selectedId,ccRecipientIds=ccIds,subject=subject.Text,body=messageBody.Text})
		if result and result.success then showFolder("sent") else toLabel.Text=result and result.message or "Could not send message." end
	end,true)
end

search:GetPropertyChangedSignal("Text"):Connect(renderRows)
shortcut.Activated:Connect(function()
	win.Visible=true
	win.Size=UDim2.new(.80,0,.74,0)
	TweenService:Create(win,TweenInfo.new(.15,Enum.EasingStyle.Quad,Enum.EasingDirection.Out),{
		Size=UDim2.new(.84,0,.78,0),
	}):Play()
	showFolder("inbox")
end)
