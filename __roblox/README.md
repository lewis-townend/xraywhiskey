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
        └── Notifications

ServerScriptService
└── SgtKhanLoader                  (Script)
```

The loader requires each ModuleScript in `SgtKhan/Services` and calls its `Start()` method. No RemoteEvents, RemoteFunctions or client scripts are used. Permission and notification checks are server-side polling loops.

## Backend configuration

Set these environment variables on the **backend host only**:

- `SUPABASE_URL`: the Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase service-role key. Never put this in Roblox, the website frontend, or source control.
- `WYRP_ROBLOX_API_KEY`: a random shared secret of at least 32 characters.

Set `WebConfig.websiteDomain` to the public HTTPS origin of the deployed backend, without `/api` at the end. Roblox cannot reach a developer's `127.0.0.1` address.

In Roblox Creator Dashboard, add an Experience Secret named `WYRP_ROBLOX_API_KEY` with the exact same value as the backend environment variable. Enable **Allow HTTP Requests** in the experience's security settings.

## Database

Run `supabase/migrations/202612310006_roblox_api_notifications.sql` after the RBAC, JSON configuration and rank integration migrations.

Existing JSON community configuration can link accounts using each member's `RobloxID` and `DiscordID` fields. The Roblox API matches a player by `RobloxID`.

## API

Both endpoints require the `x-wyrp-api-key` header and are intended for Roblox server scripts.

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
