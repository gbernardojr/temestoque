begin;

grant select (id, nome, role, ativo, bloqueado) on public.perfis to service_role;
grant update (role, ativo, bloqueado) on public.perfis to service_role;

commit;
