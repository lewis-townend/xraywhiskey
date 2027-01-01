-- Place in StarterPlayer > StarterPlayerScripts.
-- Windows-style laptop shell + XW365 client. All mail actions run through the server RemoteFunction.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local player = Players.LocalPlayer
local remote = ReplicatedStorage:WaitForChild("XW365Request")
local gui = Instance.new("ScreenGui")
gui.Name = "WYRPCLaptop"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.Parent = player:WaitForChild("PlayerGui")

local function make(parent, class, props)
    local o = Instance.new(class)
    for k,v in pairs(props or {}) do o[k]=v end
    o.Parent=parent
    return o
end
local function round(o, radius)
    make(o,"UICorner",{CornerRadius=UDim.new(0,radius or 10)})
end
local function call(data)
    local ok, result = pcall(function() return remote:InvokeServer(data) end)
    if not ok then return {ok=false,error="Mail connection failed."} end
    return result
end

local desktop = make(gui,"Frame",{Size=UDim2.fromScale(1,1),BackgroundColor3=Color3.fromRGB(25,42,70),BorderSizePixel=0})
make(desktop,"UIGradient",{Rotation=35,Color=ColorSequence.new(Color3.fromRGB(23,42,76),Color3.fromRGB(66,104,151))})
make(desktop,"TextLabel",{BackgroundTransparency=1,Position=UDim2.fromOffset(28,22),Size=UDim2.fromOffset(280,34),Font=Enum.Font.GothamMedium,Text="WYRPC  •  Desktop",TextColor3=Color3.fromRGB(235,242,255),TextSize=18,TextXAlignment=Enum.TextXAlignment.Left})
local taskbar=make(desktop,"Frame",{AnchorPoint=Vector2.new(.5,1),Position=UDim2.new(.5,0,1,-8),Size=UDim2.new(1,-16,0,48),BackgroundColor3=Color3.fromRGB(18,25,38),BackgroundTransparency=.12,BorderSizePixel=0})
round(taskbar,12)
make(taskbar,"TextLabel",{BackgroundTransparency=1,Size=UDim2.fromOffset(60,48),Text="⊞",Font=Enum.Font.GothamBold,TextSize=25,TextColor3=Color3.new(1,1,1)})
local clock=make(taskbar,"TextLabel",{BackgroundTransparency=1,AnchorPoint=Vector2.new(1,.5),Position=UDim2.new(1,-14,.5,0),Size=UDim2.fromOffset(130,30),Text=os.date("%H:%M"),Font=Enum.Font.Gotham,TextSize=14,TextColor3=Color3.new(1,1,1)})
local openButton=make(desktop,"TextButton",{Position=UDim2.fromOffset(34,92),Size=UDim2.fromOffset(92,82),BackgroundTransparency=1,Text="",AutoButtonColor=false})
-- Deliberately blank app icon.
make(openButton,"Frame",{Size=UDim2.fromOffset(48,48),Position=UDim2.new(.5,-24,0,0),BackgroundTransparency=1})
make(openButton,"TextLabel",{BackgroundTransparency=1,Position=UDim2.new(0,-8,0,53),Size=UDim2.new(1,16,0,24),Text="XW365 Mail",Font=Enum.Font.Gotham,TextSize=13,TextColor3=Color3.new(1,1,1),TextStrokeTransparency=.65})

local window=make(desktop,"Frame",{Visible=false,AnchorPoint=Vector2.new(.5,.5),Position=UDim2.fromScale(.5,.49),Size=UDim2.new(.86,0,.78,0),BackgroundColor3=Color3.fromRGB(248,249,252),BorderSizePixel=0})
round(window,12)
make(window,"Frame",{Size=UDim2.new(1,0,0,48),BackgroundColor3=Color3.fromRGB(235,238,244),BorderSizePixel=0})
make(window,"TextLabel",{BackgroundTransparency=1,Position=UDim2.fromOffset(18,0),Size=UDim2.new(1,-70,0,48),Text="XW365  |  Internal Mail",Font=Enum.Font.GothamSemibold,TextSize=16,TextColor3=Color3.fromRGB(32,42,58),TextXAlignment=Enum.TextXAlignment.Left})
local close=make(window,"TextButton",{AnchorPoint=Vector2.new(1,0),Position=UDim2.new(1,-8,0,8),Size=UDim2.fromOffset(32,30),Text="×",Font=Enum.Font.Gotham,TextSize=22,TextColor3=Color3.fromRGB(40,50,65),BackgroundTransparency=1})
local nav=make(window,"Frame",{Position=UDim2.fromOffset(0,48),Size=UDim2.new(0,140,1,-48),BackgroundColor3=Color3.fromRGB(241,243,247),BorderSizePixel=0})
local content=make(window,"Frame",{Position=UDim2.fromOffset(140,48),Size=UDim2.new(1,-140,1,-48),BackgroundColor3=Color3.fromRGB(255,255,255),BorderSizePixel=0})
local status=make(content,"TextLabel",{BackgroundTransparency=1,Position=UDim2.fromOffset(14,8),Size=UDim2.new(1,-28,0,28),Text="Your WYRPC mailbox",Font=Enum.Font.Gotham,TextSize=13,TextColor3=Color3.fromRGB(75,85,100),TextXAlignment=Enum.TextXAlignment.Left})
local list=make(content,"ScrollingFrame",{Position=UDim2.fromOffset(12,42),Size=UDim2.new(1,-24,1,-54),BackgroundTransparency=1,BorderSizePixel=0,ScrollBarThickness=6,CanvasSize=UDim2.new()})
local layout=make(list,"UIListLayout",{Padding=UDim.new(0,6),SortOrder=Enum.SortOrder.LayoutOrder})
layout:GetPropertyChangedSignal("AbsoluteContentSize"):Connect(function() list.CanvasSize=UDim2.fromOffset(0,layout.AbsoluteContentSize.Y+8) end)

local function clearList()
    for _,c in ipairs(list:GetChildren()) do if c:IsA("GuiObject") and c~=layout then c:Destroy() end end
end
local function button(parent,text,pos,size,callback)
    local b=make(parent,"TextButton",{Position=pos,Size=size,BackgroundColor3=Color3.fromRGB(226,233,244),Text=text,Font=Enum.Font.GothamMedium,TextSize=13,TextColor3=Color3.fromRGB(35,49,70),BorderSizePixel=0})
    round(b,7); b.Activated:Connect(callback); return b
end
local function showMessage(m)
    clearList()
    status.Text=m.subject
    make(list,"TextLabel",{Size=UDim2.new(1,-8,0,30),BackgroundTransparency=1,Text="From: "..m.sender.."    To: "..m.recipient,Font=Enum.Font.Gotham,TextSize=12,TextColor3=Color3.fromRGB(75,85,100),TextXAlignment=Enum.TextXAlignment.Left})
    make(list,"TextLabel",{Size=UDim2.new(1,-8,0,260),BackgroundTransparency=1,Text=m.body,TextWrapped=true,TextYAlignment=Enum.TextYAlignment.Top,Font=Enum.Font.Gotham,TextSize=14,TextColor3=Color3.fromRGB(30,40,55),TextXAlignment=Enum.TextXAlignment.Left})
    if not m.isSent and not m.read then call({action="read",messageId=m.id}) end
    button(list,"← Back",UDim2.fromOffset(0,300),UDim2.fromOffset(90,32),function() loadFolder("inbox") end)
end
function loadFolder(folder)
    clearList(); status.Text="Loading..."
    local result=call({action="list",folder=folder})
    if not result.ok then status.Text=result.error or "Could not load mail."; return end
    status.Text=(folder=="sent" and "Sent items" or "Inbox").."  •  "..tostring(#(result.messages or {})).." messages"
    for _,m in ipairs(result.messages or {}) do
        local b=make(list,"TextButton",{Size=UDim2.new(1,-8,0,66),BackgroundColor3=Color3.fromRGB(246,248,251),Text="",BorderSizePixel=0})
        round(b,7)
        make(b,"TextLabel",{BackgroundTransparency=1,Position=UDim2.fromOffset(10,6),Size=UDim2.new(1,-20,0,22),Text=(m.isSent and "To: "..m.recipient or "From: "..m.sender).."  •  "..m.subject,Font=Enum.Font.GothamSemibold,TextSize=13,TextColor3=Color3.fromRGB(32,42,58),TextXAlignment=Enum.TextXAlignment.Left,TextTruncate=Enum.TextTruncate.AtEnd})
        make(b,"TextLabel",{BackgroundTransparency=1,Position=UDim2.fromOffset(10,30),Size=UDim2.new(1,-20,0,24),Text=m.body,Font=Enum.Font.Gotham,TextSize=12,TextColor3=Color3.fromRGB(90,100,115),TextXAlignment=Enum.TextXAlignment.Left,TextTruncate=Enum.TextTruncate.AtEnd})
        b.Activated:Connect(function() showMessage(m) end)
    end
end
local function compose()
    clearList(); status.Text="New message"
    local search=make(list,"TextBox",{Size=UDim2.new(1,-8,0,36),BackgroundColor3=Color3.fromRGB(246,248,251),PlaceholderText="Find recipient by name or internal email",Text="",Font=Enum.Font.Gotham,TextSize=13,TextColor3=Color3.fromRGB(30,40,55),ClearTextOnFocus=false})
    local selectedId=nil
    local chosen=make(list,"TextLabel",{Position=UDim2.fromOffset(0,40),Size=UDim2.new(1,-8,0,24),BackgroundTransparency=1,Text="No recipient selected",Font=Enum.Font.Gotham,TextSize=12,TextColor3=Color3.fromRGB(75,85,100),TextXAlignment=Enum.TextXAlignment.Left})
    local results=make(list,"Frame",{Position=UDim2.fromOffset(0,100),Size=UDim2.new(1,-8,0,90),BackgroundTransparency=1})
    local subject=make(list,"TextBox",{Position=UDim2.fromOffset(0,196),Size=UDim2.new(1,-8,0,36),BackgroundColor3=Color3.fromRGB(246,248,251),PlaceholderText="Subject",Text="",Font=Enum.Font.Gotham,TextSize=13,TextColor3=Color3.fromRGB(30,40,55),ClearTextOnFocus=false})
    local body=make(list,"TextBox",{Position=UDim2.fromOffset(0,240),Size=UDim2.new(1,-8,0,150),BackgroundColor3=Color3.fromRGB(246,248,251),PlaceholderText="Write your message...",Text="",Font=Enum.Font.Gotham,TextSize=13,TextColor3=Color3.fromRGB(30,40,55),TextXAlignment=Enum.TextXAlignment.Left,TextYAlignment=Enum.TextYAlignment.Top,TextWrapped=true,MultiLine=true,ClearTextOnFocus=false})
    button(list,"Search directory",UDim2.fromOffset(0,68),UDim2.fromOffset(130,26),function()
        for _,child in ipairs(results:GetChildren()) do child:Destroy() end
        local r=call({action="directory",query=search.Text})
        if not r.ok then status.Text=r.error or "Directory unavailable."; return end
        for i,person in ipairs(r.contacts or {}) do
            local pick=button(results,person.name.."  •  "..person.email,UDim2.fromOffset(0,(i-1)*30),UDim2.new(1,0,0,26),function()
                selectedId=person.id; chosen.Text="To: "..person.name.."  ("..person.email..")"
                for _,child in ipairs(results:GetChildren()) do child:Destroy() end
            end)
            pick.TextXAlignment=Enum.TextXAlignment.Left
        end
    end)
    button(list,"Send",UDim2.fromOffset(0,400),UDim2.fromOffset(90,34),function()
        if not selectedId then status.Text="Choose a recipient from the directory first."; return end
        local result=call({action="send",recipientId=selectedId,subject=subject.Text,body=body.Text})
        status.Text=result.ok and "Message sent." or (result.error or "Send failed.")
    end)
end
button(nav,"Inbox",UDim2.fromOffset(10,14),UDim2.new(1,-20,0,34),function() loadFolder("inbox") end)
button(nav,"Sent",UDim2.fromOffset(10,56),UDim2.new(1,-20,0,34),function() loadFolder("sent") end)
button(nav,"New mail",UDim2.fromOffset(10,98),UDim2.new(1,-20,0,34),compose)
openButton.Activated:Connect(function() window.Visible=true; loadFolder("inbox") end)
close.Activated:Connect(function() window.Visible=false end)
