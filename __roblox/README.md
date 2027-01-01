# WYRP Roblox integration

## Studio placement

Use the existing Rojo mapping for the `__roblox` directory.

```text
ServerStorage
└── SgtKhan
    ├── Shared
    │   ├── WebConfig
    │   └── Stream                 (existing notification templates)
    └── Services
        ├── WebsiteAPI
        ├── Permissions
        ├── Notifications
        └── Mail

ServerScriptService
└── SgtKhanLoader                  (Script)

StarterPlayer
└── StarterPlayerScripts
    └── XW365.client.lua            (LocalScript)
```

The loader requires each ModuleScript in `SgtKhan/Services` and calls its `Start()` method. The Mail service creates a server-owned RemoteFunction; the LocalScript only sends UI actions through that bridge. API requests and the shared key stay on the server.

## Backend configuration

Set these environment variables on the **backend host only**:

- `SUPABASE_URL`: the Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase service-role key. Never put this in Roblox, the website frontend, or source control.
- `WYRP_ROBLOX_API_KEY`: a random shared secret of at least 32 characters.

Set `WebConfig.websiteDomain` to the public HTTPS origin of the deployed backend, without `/api` at the end. The current `127.0.0.1:8080` development value will not work from a published Roblox experience.

In Roblox Creator Dashboard, add an Experience Secret named `WYRP_ROBLOX_API_KEY` with the exact same value already configured as `WYRP_ROBLOX_API_KEY` in `backend/.env`. The integration uses that existing backend key; it does not create or require a second key. Enable **Allow HTTP Requests** in the experience's security settings.

## Database

Run `supabase/migrations/202612310006_roblox_api_notifications.sql` after the RBAC, JSON configuration and rank integration migrations.

Existing JSON community configuration can link accounts using each member's `RobloxID` and `DiscordID` fields. The Roblox API matches a player by `RobloxID`.

## API

All endpoints require the `x-wyrp-api-key` header and are called by the server-side `WebsiteAPI` module.

### Check permissions

`POST /api/roblox/permissions`

```json
{ "userId": "123456789" }
```

Returns `member.linked`, `member.rank`, `member.permissionLevel`, `member.permissions`, and the linked `member.discordId`, along with service/division identifiers. Unlinked players receive `linked: false`.

### Claim notifications

`POST /api/roblox/notifications/claim`

```json
{ "userId": "123456789" }
```

Returns up to five pending notifications and marks them delivered so they are not repeatedly displayed. Notifications expire after ten minutes if not claimed.

The website's Admin Dashboard includes a **Roblox tools** page for users with `notifications.send`. It queues a notification for a linked Roblox UserId. In addition, community form and Engageats notifications are mirrored automatically to Roblox for the exact profile that the website notification was created for. This reuses the website's existing recipient rules rather than broadcasting to all players. Form applicants receive their own status updates and reviewer comments; responsible user-group members and authorised form managers receive relevant submissions and applicant comments. Engageats notifications go only to the applicant or reviewer profile selected by the existing notification logic. Private HR notes are never mirrored. Profiles without a linked Roblox UserId are skipped. Each website notification is mirrored at most once.

The game checks for notifications every three seconds and displays each for approximately five seconds using the `Stream.NotificationStyle1`, `2` or `3` template. Style 3 enables RichText on the Title and Description labels.

### XW365 mail

The Windows-style desktop includes an XW365 Mail shortcut with a deliberately blank icon. The app supports Inbox, Sent, member directory search, opening messages, marking received mail as read and sending text mail. These routes use the existing `profiles` and `xw365_messages` tables, so mail remains shared with the website. The Roblox client does not connect to Supabase directly. Attachments, drafts and advanced mailbox folders remain available in the website client.

## Permission usage in other server modules

Require `ServerStorage.SgtKhan.Services.Permissions` and use:

```lua
local Permissions = require(game:GetService("ServerStorage").SgtKhan.Services.Permissions)

if Permissions.HasPermission(player, "members.read") then
    -- authorised server-side action
end
```

The service also sets these player attributes after a successful lookup:

- `WYRP_Linked`
- `WYRP_Rank`
- `WYRP_RankSortId`
- `WYRP_PermissionLevel`
- `WYRP_PermissionsJSON`
