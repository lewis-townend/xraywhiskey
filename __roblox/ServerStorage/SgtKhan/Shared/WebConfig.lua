local webConfig = {
	
	--// Main API Settings
	frameworkUsesWebsite = true,
	whitelistEnabled = true,
	useAdminSystem = true,
	
	--// ROBLOX Group Whitelist ALTERNATIVE Config
	rbxGroupAlternate = false,
	rbxGroupID = 34749657,
	rbxRankID = 254,
	
	--// Website Configuration
	websiteDomain = "127.0.0.1:8080",
	websiteSecret = "secret",
	
	--// Feature Settings
	useFramework = true,
	usePNC = true,
	useMIB = true,
	cadIntegration = true,
	useDatabase = true,
	discordIntegration = true,
	useFleetManagement = true,
	useCrimeSoftware = true,
	useForceNumbers = true,
	useCivScore = true,
	useChronicle = true,
	useDutyManagement = true,
	
	--// Economy Heavy Settings
	housingSystem = false, -- Uses money system.
	vehicleOwnershipSystem = false, -- Uses money system.
	moneySystem = false, -- If this = false, then all "economy heavy settings will fail", this will trigger game crashes.
	taxSystem = false, -- Uses money system.
	billSystem = false, -- Uses money system.
	insuranceSystem = false, -- Doesn't replace MIB values, use the MIB system or this in-game system.
	motSystem = false, -- Doesn't replace PNC values, use the PNC or this in-game system.
	
	--// Discord Integration
	playerCount = true, -- Live player count
	teamCount = true, -- Live count of who is on what division
	attendanceCheck = true,	-- Works with duty management to see who's actually turned up to patrol.
	
	--// Divisions
	--// **To add divisions, simply add a line (webName = webId, Roblox Group ID, "Display Name") followed by a comma.**
	Civ = 0, 34749657, "Civilian Operations",
	Police = 1, 34749657, "West Yorkshire Police",
	Ambulance = 2, 34749657, "Yorkshire Ambulance Service",
	Fire = 3,34749657, "West Yorkshire Fire and Rescue Service",
	Control = 4, 34749657, "Force Control Room",
	
}

return webConfig