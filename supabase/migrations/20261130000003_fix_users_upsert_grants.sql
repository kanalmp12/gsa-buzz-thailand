-- Fix PostgREST upsert column privileges for authenticated users on public.users.
-- RLS policy users_update_own continues enforcing uid = auth.uid();
-- total_supports_all_time and created_at remain non-writable by authenticated users.
GRANT INSERT (updated_at), UPDATE (uid, email) ON public.users TO authenticated;
