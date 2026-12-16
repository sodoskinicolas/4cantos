-- move o 4Cantos para um esquema próprio, o único a expor na Data API do projeto
create schema if not exists quatrocantos;
comment on schema quatrocantos is '4Cantos: painel de sublocação de quartos. Único esquema a expor na Data API.';
revoke all on schema quatrocantos from public, anon;
grant usage on schema quatrocantos to authenticated;

alter table public.quatrocantos_painel set schema quatrocantos;
alter table quatrocantos.quatrocantos_painel rename to painel;
alter view public.quatrocantos_lancamentos set schema quatrocantos;
alter view quatrocantos.quatrocantos_lancamentos rename to lancamentos;

alter policy quatrocantos_painel_select on quatrocantos.painel rename to painel_select;
alter policy quatrocantos_painel_insert on quatrocantos.painel rename to painel_insert;
alter policy quatrocantos_painel_update on quatrocantos.painel rename to painel_update;

notify pgrst, 'reload schema';
