-- Fix for migration_v6_invites.sql (already applied in production on 2026-12-16):
-- the new tables had no grants for logged-in users, so the admin screen got
-- "permission denied for table company_invites". RLS still allows admins only.
grant select, update (revoked) on public.company_invites to authenticated;
grant select on public.company_invite_uses to authenticated;
