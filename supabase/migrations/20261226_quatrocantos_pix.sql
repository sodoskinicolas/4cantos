-- 4Cantos: baixa pelos e-mails de Pix.
-- Um leitor no Gmail do dono (pasta leitor/) manda cada aviso de Pix para pix_receber();
-- o app casa o Pix com o quarto/despesa e dá a baixa no painel (o painel continua com um só escritor: o app).
-- Só acrescenta: não toca em quatrocantos.painel nem na view.
set local lock_timeout = '5s';

-- leitor: guarda só o resumo (sha-256) da chave. A chave fica no script do Gmail do dono.
create table if not exists quatrocantos.leitor (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  chave_hash text not null unique check (chave_hash ~ '^[0-9a-f]{64}$'),
  criado_em  timestamptz not null default now(),
  lido_em    timestamptz
);
comment on table quatrocantos.leitor is '4Cantos: leitor de e-mails de Pix de cada usuário (só o hash da chave).';

create table if not exists quatrocantos.pix (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  msg_id        text not null check (length(msg_id) between 8 and 64),
  tipo          text not null check (tipo in ('recebido','enviado','fatura')),
  nome          text not null check (length(nome) between 1 and 160),
  valor         numeric(12,2) not null check (valor > 0),
  quando        timestamptz not null,
  ref           text check (length(ref) <= 20),
  status        text not null default 'novo' check (status in ('novo','baixado','conferir','fora')),
  destinos      jsonb not null default '[]'::jsonb check (jsonb_typeof(destinos) = 'array'),
  auto          boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (user_id, msg_id)
);
comment on table quatrocantos.pix is '4Cantos: avisos de Pix lidos do e-mail e o quarto/despesa em que cada um deu baixa.';
create index if not exists pix_user_quando on quatrocantos.pix (user_id, quando desc);

alter table quatrocantos.leitor enable row level security;
alter table quatrocantos.leitor force row level security;
alter table quatrocantos.pix enable row level security;
alter table quatrocantos.pix force row level security;

-- logado: só as próprias linhas. No Pix, o app muda a situação; nome, valor e data só o leitor escreve.
revoke all on quatrocantos.leitor, quatrocantos.pix from anon, authenticated, public;
grant select on quatrocantos.leitor, quatrocantos.pix to authenticated;
grant insert (user_id, chave_hash, criado_em, lido_em) on quatrocantos.leitor to authenticated;
grant update (user_id, chave_hash, criado_em, lido_em) on quatrocantos.leitor to authenticated;
grant delete on quatrocantos.leitor to authenticated;
grant update (status, destinos, auto, atualizado_em) on quatrocantos.pix to authenticated;

create policy leitor_select on quatrocantos.leitor for select to authenticated using ((select auth.uid()) = user_id);
create policy leitor_insert on quatrocantos.leitor for insert to authenticated with check ((select auth.uid()) = user_id);
create policy leitor_update on quatrocantos.leitor for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy leitor_delete on quatrocantos.leitor for delete to authenticated using ((select auth.uid()) = user_id);
create policy pix_select on quatrocantos.pix for select to authenticated using ((select auth.uid()) = user_id);
create policy pix_update on quatrocantos.pix for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- porta de entrada do leitor. Sem a chave certa não grava nada; repetir o mesmo e-mail não duplica.
create or replace function quatrocantos.pix_receber(p_chave text, p_itens jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid; v_item jsonb; v_novos int := 0; v_recusados int := 0; v_n int;
begin
  if p_chave is null or length(p_chave) not between 40 and 200 then
    return jsonb_build_object('ok', false, 'erro', 'chave', 'mensagem', 'Chave do leitor inválida. Instale o leitor de novo pelo 4Cantos.');
  end if;
  select l.user_id into v_user from quatrocantos.leitor l
   where l.chave_hash = encode(sha256(convert_to(p_chave, 'UTF8')), 'hex');
  if v_user is null then
    return jsonb_build_object('ok', false, 'erro', 'chave', 'mensagem', 'Chave do leitor inválida. Instale o leitor de novo pelo 4Cantos.');
  end if;
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) > 200 then
    return jsonb_build_object('ok', false, 'erro', 'itens', 'mensagem', 'Lista de Pix inválida (até 200 por vez).');
  end if;
  for v_item in select value from jsonb_array_elements(p_itens) loop
    begin
      insert into quatrocantos.pix (user_id, msg_id, tipo, nome, valor, quando, ref)
      values (v_user, v_item->>'id', v_item->>'tipo', left(btrim(v_item->>'nome'), 160),
              (v_item->>'valor')::numeric, (v_item->>'quando')::timestamptz, nullif(v_item->>'ref', ''))
      on conflict (user_id, msg_id) do nothing;
      get diagnostics v_n = row_count;
      v_novos := v_novos + v_n;
    exception when others then   -- um item estragado não derruba os outros; o leitor recebe a contagem
      v_recusados := v_recusados + 1;
    end;
  end loop;
  update quatrocantos.leitor set lido_em = now() where user_id = v_user;
  return jsonb_build_object('ok', true, 'novos', v_novos, 'recusados', v_recusados);
end $$;
comment on function quatrocantos.pix_receber(text, jsonb) is '4Cantos: entrada do leitor de e-mails de Pix (exige a chave do leitor).';

-- o leitor chama sem login: o anon enxerga o esquema só para chegar nesta função (nenhuma tabela é dele)
revoke all on function quatrocantos.pix_receber(text, jsonb) from public, authenticated;
grant usage on schema quatrocantos to anon;
grant execute on function quatrocantos.pix_receber(text, jsonb) to anon;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'quatrocantos' and tablename = 'pix') then
    alter publication supabase_realtime add table quatrocantos.pix;
  end if;
end $$;

notify pgrst, 'reload schema';
