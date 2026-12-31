local ServerStorage = game:GetService("ServerStorage")
local Services = ServerStorage:WaitForChild("SgtKhan"):WaitForChild("Services")

local loaded = {}

for _, moduleScript in ipairs(Services:GetChildren()) do
	if moduleScript:IsA("ModuleScript") then
		local ok, module = pcall(require, moduleScript)
		if not ok then
			warn("[WYRP Loader] Failed to require " .. moduleScript:GetFullName() .. ": " .. tostring(module))
		elseif type(module) == "table" and type(module.Start) == "function" then
			local started, err = pcall(module.Start)
			if started then
				table.insert(loaded, moduleScript.Name)
			else
				warn("[WYRP Loader] Failed to start " .. moduleScript.Name .. ": " .. tostring(err))
			end
		end
	end
end

print("[WYRP Loader] Started modules: " .. table.concat(loaded, ", "))
