-- 4Cantos no Supabase do suporte-corretor (plano Pro: não pausa).
-- O app continua gravando um documento por usuário (como antes), e a view
-- quatrocantos_lancamentos abre esse documento em linhas para consulta em SQL.

create table if not exists public.quatrocantos_painel (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  dados         jsonb not null,
  atualizado_em timestamptz not null default now()
);
comment on table public.quatrocantos_painel is '4Cantos: painel de cada usuário (apartamentos, quartos, custos e viabilidade) em JSON.';

alter table public.quatrocantos_painel enable row level security;
alter table public.quatrocantos_painel force row level security;

-- só quem está logado, e só a própria linha. O site público (anon) não lê nada.
revoke all on public.quatrocantos_painel from anon, authenticated, public;
grant select, insert, update on public.quatrocantos_painel to authenticated;

create policy quatrocantos_painel_select on public.quatrocantos_painel
  for select to authenticated using ((select auth.uid()) = user_id);
create policy quatrocantos_painel_insert on public.quatrocantos_painel
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy quatrocantos_painel_update on public.quatrocantos_painel
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- sincronização em tempo real entre celular e computador
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public'
                       and tablename = 'quatrocantos_painel') then
    alter publication supabase_realtime add table public.quatrocantos_painel;
  end if;
end $$;

-- uma linha por apartamento × quarto/custo × mês, para consultar (ex.: setembro a novembro)
create or replace view public.quatrocantos_lancamentos
with (security_invoker = true) as
with aps as (
  select p.user_id, p.atualizado_em, ap.value as ap, ap.ordinality as ap_ordem
  from public.quatrocantos_painel p,
       jsonb_array_elements(case jsonb_typeof(p.dados)
                              when 'array' then p.dados
                              else coalesce(p.dados->'aps', '[]'::jsonb) end)
         with ordinality ap
),
itens as (
  select a.user_id, a.atualizado_em, a.ap->>'id' as apartamento_id, a.ap->>'nome' as apartamento,
         'receita'::text as tipo, q.value->>'quarto' as item, q.value as obj
  from aps a, jsonb_array_elements(coalesce(a.ap->'quartos', '[]'::jsonb)) q
  union all
  select a.user_id, a.atualizado_em, a.ap->>'id', a.ap->>'nome',
         'custo', c.value->>'nome', c.value
  from aps a, jsonb_array_elements(coalesce(a.ap->'custos', '[]'::jsonb)) c
),
meses(mes, mes_num) as (
  values ('JAN',1),('FEV',2),('MAR',3),('ABR',4),('MAI',5),('JUN',6),
         ('JUL',7),('AGO',8),('SET',9),('OUT',10),('NOV',11),('DEZ',12)
)
select i.user_id,
       i.apartamento_id,
       i.apartamento,
       i.tipo,
       i.item,
       case when i.tipo = 'receita' then coalesce(
         (select h.value->>'nome'
            from jsonb_array_elements(coalesce(i.obj->'hist', '[]'::jsonb)) h
           where (h.value->>'m')::int <= m.mes_num - 1
           order by (h.value->>'m')::int desc limit 1),
         i.obj->'hist'->0->>'nome',
         i.obj->>'inquilino') end as morador,
       m.mes,
       make_date(2026, m.mes_num, 1) as competencia,
       coalesce((i.obj->'meses'->m.mes->>'v')::numeric, 0) as valor,
       coalesce((i.obj->'meses'->m.mes->>'pago')::boolean, false) as pago,
       case when coalesce((i.obj->'meses'->m.mes->>'pago')::boolean, false)
            then coalesce((i.obj->'meses'->m.mes->>'v')::numeric, 0)
            else greatest(coalesce((i.obj->'meses'->m.mes->>'pg')::numeric, 0), 0) end as valor_baixado,
       i.atualizado_em
from itens i
join meses m on i.obj->'meses' ? m.mes;

comment on view public.quatrocantos_lancamentos is '4Cantos: lançamentos por mês (2026) abertos a partir de quatrocantos_painel.';
-- a view é só para consulta no SQL; o app não usa
revoke all on public.quatrocantos_lancamentos from anon, authenticated, public;
