-- Only use on a development project after disabling the integration.
begin;
drop function if exists public.rolefile_search(extensions.vector);
drop table if exists public.rolefile_catalog;
commit;
