begin;
create schema if not exists extensions;
create extension if not exists vector with schema extensions;
create table if not exists public.rolefile_catalog (
 slug text primary key check (slug ~ '^[a-z0-9.-]+$'),
 searchable text not null,
 content_hash text not null check (length(content_hash)=64),
 embedding_model text not null,
 dimensions integer not null check (dimensions=1536),
 index_version integer not null,
 embedding extensions.vector(1536) not null
);
alter table public.rolefile_catalog enable row level security;
revoke all on table public.rolefile_catalog from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.rolefile_catalog to service_role;

-- Exact cosine scan on a small catalog. Returning all IDs enables stale-index detection.
create or replace function public.rolefile_search(query_embedding extensions.vector(1536))
returns table (slug text, content_hash text, embedding_model text, dimensions int, index_version int, similarity float8)
language sql stable security invoker set search_path = '' as $$
 select c.slug,c.content_hash,c.embedding_model,c.dimensions,c.index_version,
  1 - (c.embedding operator(extensions.<=>) query_embedding)
 from public.rolefile_catalog as c
 order by c.embedding operator(extensions.<=>) query_embedding, c.slug;
$$;
revoke all on function public.rolefile_search(extensions.vector) from public,anon,authenticated;
grant execute on function public.rolefile_search(extensions.vector) to service_role;
commit;
