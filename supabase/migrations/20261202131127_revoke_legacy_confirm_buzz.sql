-- Remove the client-callable reward and Buzz compatibility endpoints after the
-- server-authoritative app and timed watch-session flow are deployed.
revoke all on function public.add_bonus_points(integer) from public, anon, authenticated;
revoke all on function public.confirm_buzz(uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.confirm_buzz(uuid, text, integer, text) to service_role;
