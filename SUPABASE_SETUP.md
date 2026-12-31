# Supabase setup

1. In Supabase, open **SQL Editor** and run `supabase/migrations/202612310001_initial_rbac.sql`.
2. In the project root, copy `.env.example` to `.env.local`.
3. Set `VITE_SUPABASE_URL` to your Project URL and `VITE_SUPABASE_ANON_KEY` to the project's publishable key.
4. Restart the Vite development server after changing environment variables.
5. In **Authentication → URL Configuration**, set the Site URL to your deployed website and add your local development URL (for example `http://localhost:5173/**`) to Redirect URLs.
6. In **Authentication → Providers → Email**, keep email confirmation enabled.

## Initial rank behaviour

- New accounts receive MEMBER.
- The email `lewis.s.townend@icloud.com` receives WEBDEV through the database trigger.
- OWNER is seeded with the ordinary community-management permissions. WEBDEV bypasses ordinary permission checks.
- Do not expose a Supabase secret/service-role key in the browser. Only the publishable key belongs in the Vite environment.

## Important next step

The first migration creates the rank and permission foundations. The admin interface for assigning OWNER, managing ranks and configuring page/feature access will be built next. Do not manually grant elevated roles through browser requests.
