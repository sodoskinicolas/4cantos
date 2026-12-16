-- 4Cantos: virada de ano (2026 → 2027). A view de consulta passa a abrir todos os anos.
-- No documento de cada quarto/despesa:
--   meses = {JAN..DEZ}                 → 2026 (como sempre foi)
--   anos  = {"2027": {JAN..DEZ}, …}    → 2027 em diante
--   ini / ate = primeiro / último ano em que o item aparece (sem valor = desde 2026 / sem fim)
--   hist[].m  = mês contado desde jan/2026 (0..11 = 2026, 12 = jan/2027, …)
-- Vale para o esquema próprio (quatrocantos.painel / quatrocantos.lancamentos, migração 20261206b).
-- NÃO aplicado no banco em 16/12/2026: aplicar depois que a sincronização com o esquema quatrocantos estiver no ar.

create or replace view quatrocantos.lancamentos
with (security_invoker = true) as
with aps as (
  select p.user_id, p.atualizado_em, ap.value as ap
  from quatrocantos.painel p,
       jsonb_array_elements(case jsonb_typeof(p.dados)
                              when 'array' then p.dados
                              else coalesce(p.dados->'aps', '[]'::jsonb) end) ap
),
itens as (
  select a.user_id, a.atualizado_em, a.ap->>'id' as apartamento_id, a.ap->>'nome' as apartamento, a.ap as ap,
         'receita'::text as tipo, q.value->>'quarto' as item, q.value as obj
  from aps a, jsonb_array_elements(coalesce(a.ap->'quartos', '[]'::jsonb)) q
  union all
  select a.user_id, a.atualizado_em, a.ap->>'id', a.ap->>'nome', a.ap,
         'custo', c.value->>'nome', c.value
  from aps a, jsonb_array_elements(coalesce(a.ap->'custos', '[]'::jsonb)) c
),
-- uma linha por item × ano guardado: 2026 em "meses", os outros em "anos"
anos as (
  select i.*, 2026 as ano, i.obj->'meses' as ms from itens i where jsonb_typeof(i.obj->'meses') = 'object'
  union all
  select i.*, y.key::int, y.value
  from itens i, jsonb_each(case jsonb_typeof(i.obj->'anos') when 'object' then i.obj->'anos' else '{}'::jsonb end) y
  where y.key ~ '^\d{4}$' and y.key::int > 2026 and jsonb_typeof(y.value) = 'object'
),
meses(mes, mes_num) as (
  values ('JAN',1),('FEV',2),('MAR',3),('ABR',4),('MAI',5),('JUN',6),
         ('JUL',7),('AGO',8),('SET',9),('OUT',10),('NOV',11),('DEZ',12)
)
select a.user_id,
       a.apartamento_id,
       a.apartamento,
       a.tipo,
       a.item,
       case when a.tipo = 'receita' then coalesce(
         (select h.value->>'nome'
            from jsonb_array_elements(coalesce(a.obj->'hist', '[]'::jsonb)) h
           where (h.value->>'m')::int <= (a.ano - 2026) * 12 + m.mes_num - 1
           order by (h.value->>'m')::int desc limit 1),
         a.obj->'hist'->0->>'nome',
         a.obj->>'inquilino') end as morador,
       m.mes,
       make_date(a.ano, m.mes_num, 1) as competencia,
       coalesce((a.ms->m.mes->>'v')::numeric, 0) as valor,
       coalesce((a.ms->m.mes->>'pago')::boolean, false) as pago,
       case when coalesce((a.ms->m.mes->>'pago')::boolean, false)
            then coalesce((a.ms->m.mes->>'v')::numeric, 0)
            else greatest(coalesce((a.ms->m.mes->>'pg')::numeric, 0), 0) end as valor_baixado,
       a.atualizado_em,
       a.ano
from anos a
join meses m on a.ms ? m.mes
-- item (quarto/despesa) e apartamento só nos anos em que aparecem no painel
where a.ano between coalesce(nullif(a.obj->>'ini','')::int, 2026) and coalesce(nullif(a.obj->>'ate','')::int, 9999)
  and a.ano between coalesce(nullif(a.ap->>'ini','')::int, 2026) and coalesce(nullif(a.ap->>'ate','')::int, 9999);

comment on view quatrocantos.lancamentos is '4Cantos: lançamentos por mês de todos os anos (2026 em meses, 2027+ em anos), abertos a partir de quatrocantos.painel.';
-- a view é só para consulta no SQL; o app não usa
revoke all on quatrocantos.lancamentos from anon, authenticated, public;

notify pgrst, 'reload schema';
