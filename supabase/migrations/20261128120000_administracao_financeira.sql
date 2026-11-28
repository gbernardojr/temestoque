begin;

alter table public.perfis
  add column bloqueado boolean not null default false,
  add column bloqueado_em timestamptz,
  add column bloqueado_por uuid references public.perfis(id),
  add column motivo_bloqueio text not null default '' check (char_length(motivo_bloqueio) <= 500);

alter table public.anuncios
  add column bloqueado boolean not null default false,
  add column bloqueado_em timestamptz,
  add column bloqueado_por uuid references public.perfis(id),
  add column motivo_bloqueio text not null default '' check (char_length(motivo_bloqueio) <= 500);

create or replace function privado.usuario_ativo()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = auth.uid() and p.ativo and not p.bloqueado
  );
$$;

create or replace function privado.eh_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = auth.uid() and p.ativo and not p.bloqueado and p.role = 'admin'
  );
$$;

create or replace function privado.eh_marcenaria_ativa()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = auth.uid() and p.ativo and not p.bloqueado and p.role = 'marcenaria'
  );
$$;

create or replace function privado.marcenaria_ativa(p_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = p_id and p.ativo and not p.bloqueado and p.role = 'marcenaria'
  );
$$;

alter table public.reservas
  add column compra_finalizada boolean not null default false,
  add column finalizada_em timestamptz,
  add column finalizada_por uuid references public.perfis(id),
  add column comissao_estado text not null default 'a_receber'
    check (comissao_estado in ('a_receber', 'recebida', 'cancelada')),
  add column comissao_recebida_em timestamptz,
  add column comissao_recebida_por uuid references public.perfis(id),
  add column entrega_estado text not null default 'pendente'
    check (entrega_estado in ('pendente', 'entregue', 'nao_entregue')),
  add column entrega_atualizada_em timestamptz,
  add column entrega_atualizada_por uuid references public.perfis(id),
  add column repasse_bloqueado boolean not null default true,
  add column motivo_bloqueio_repasse text not null default 'Aguardando confirmação de entrega.'
    check (char_length(motivo_bloqueio_repasse) <= 500),
  add column repasse_bloqueado_em timestamptz,
  add column repasse_bloqueado_por uuid references public.perfis(id),
  add column repasse_estado text not null default 'bloqueado'
    check (repasse_estado in ('bloqueado', 'liberado', 'pago', 'cancelado')),
  add column repasse_liberado_em timestamptz,
  add column repasse_liberado_por uuid references public.perfis(id),
  add column repasse_pago_em timestamptz,
  add column repasse_pago_por uuid references public.perfis(id),
  add constraint reservas_finalizacao_coerente check (
    (not compra_finalizada and finalizada_em is null and finalizada_por is null)
    or (compra_finalizada and finalizada_em is not null and finalizada_por is not null)
  ),
  add constraint reservas_comissao_recebida_coerente check (
    (comissao_estado <> 'recebida' and comissao_recebida_em is null and comissao_recebida_por is null)
    or (comissao_estado = 'recebida' and comissao_recebida_em is not null and comissao_recebida_por is not null)
  ),
  add constraint reservas_repasse_liberado_coerente check (
    (repasse_estado not in ('liberado', 'pago') and repasse_liberado_em is null and repasse_liberado_por is null)
    or (repasse_estado in ('liberado', 'pago') and repasse_liberado_em is not null and repasse_liberado_por is not null)
  ),
  add constraint reservas_repasse_pago_coerente check (
    (repasse_estado <> 'pago' and repasse_pago_em is null and repasse_pago_por is null)
    or (repasse_estado = 'pago' and repasse_pago_em is not null and repasse_pago_por is not null)
  );

create table public.movimentacoes_financeiras (
  id uuid primary key default gen_random_uuid(),
  reserva_id uuid not null references public.reservas(id) on delete restrict,
  tipo text not null check (tipo in (
    'pagamento_previsto', 'pagamento_recebido',
    'comissao_prevista', 'comissao_recebida',
    'repasse_previsto', 'repasse_liberado', 'repasse_pago'
  )),
  valor numeric(12,2) not null check (valor >= 0),
  descricao text not null default '' check (char_length(descricao) <= 500),
  criado_por uuid references public.perfis(id),
  created_at timestamptz not null default now()
);

create unique index movimentacoes_financeiras_unicas_idx
  on public.movimentacoes_financeiras (reserva_id, tipo)
  where tipo in ('pagamento_previsto', 'pagamento_recebido', 'comissao_prevista',
                 'comissao_recebida', 'repasse_previsto', 'repasse_liberado', 'repasse_pago');
create index movimentacoes_financeiras_data_idx
  on public.movimentacoes_financeiras (created_at desc, id desc);

alter table public.movimentacoes_financeiras enable row level security;
revoke all on public.movimentacoes_financeiras from public, anon, authenticated;
grant select on public.movimentacoes_financeiras to authenticated;
create policy movimentacoes_financeiras_ler_admin
  on public.movimentacoes_financeiras for select to authenticated
  using (privado.eh_admin());

create function privado.cancelar_reserva_interna(p_reserva_id uuid, p_ator uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva public.reservas%rowtype;
  v_anuncio_id uuid;
begin
  select r.anuncio_id into v_anuncio_id
  from public.reservas r where r.id = p_reserva_id;
  if not found then return false; end if;

  perform 1 from public.anuncios a where a.id = v_anuncio_id for update;
  if not found then return false; end if;

  select * into v_reserva from public.reservas r
  where r.id = p_reserva_id for update;
  if not found or v_reserva.estado <> 'ativa' then return false; end if;
  if v_reserva.comissao_estado = 'recebida'
     or v_reserva.repasse_estado in ('liberado', 'pago') then
    raise exception 'Esta reserva já possui movimentação financeira e não pode ser cancelada.'
      using errcode = 'P0001';
  end if;

  update public.reservas r set
    estado = 'cancelada',
    cancelada_em = now(),
    cancelada_por = p_ator,
    comissao_estado = 'cancelada',
    repasse_estado = 'cancelado'
  where r.id = p_reserva_id and r.estado = 'ativa';

  update public.anuncios a set status = 'Disponível'
  where a.id = v_anuncio_id and a.status = 'Reservada';
  return true;
end;
$$;
revoke all on function privado.cancelar_reserva_interna(uuid, uuid) from public, anon, authenticated;

create or replace function public.adicionar_ao_carrinho(p_anuncio_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_anuncio public.anuncios%rowtype;
  v_vendedor_id uuid;
  v_id uuid;
  v_comissao numeric(12,2);
begin
  if not privado.eh_marcenaria_ativa() then
    raise exception 'Entre com uma conta ativa para reservar esta sobra.' using errcode = '42501';
  end if;
  select a.marcenaria_id into v_vendedor_id from public.anuncios a where a.id = p_anuncio_id;
  if not found then
    raise exception 'Esta sobra não está mais disponível.' using errcode = 'P0001';
  end if;
  perform 1 from public.perfis p
    where p.id in (auth.uid(), v_vendedor_id)
    order by p.id for update;
  if not privado.eh_marcenaria_ativa() then
    raise exception 'Entre com uma conta ativa para reservar esta sobra.' using errcode = '42501';
  end if;
  select * into v_anuncio from public.anuncios where id = p_anuncio_id for update;
  if not found or v_anuncio.status <> 'Disponível' or v_anuncio.bloqueado
     or not privado.marcenaria_ativa(v_anuncio.marcenaria_id) then
    raise exception 'Esta sobra não está mais disponível.' using errcode = 'P0001';
  end if;
  if v_anuncio.marcenaria_id = auth.uid() then
    raise exception 'Você não pode reservar sua própria sobra.' using errcode = 'P0001';
  end if;
  v_comissao := round(v_anuncio.preco_final * v_anuncio.comissao_percentual / 100, 2);
  update public.anuncios set status = 'Reservada' where id = v_anuncio.id;
  insert into public.reservas (anuncio_id, comprador_id, vendedor_id, preco_base, preco_final,
    percentual_comissao, valor_comissao, valor_repasse)
  values (v_anuncio.id, auth.uid(), v_anuncio.marcenaria_id, v_anuncio.preco, v_anuncio.preco_final,
    v_anuncio.comissao_percentual, v_comissao, v_anuncio.preco_final - v_comissao)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function privado.proteger_anuncio_reservado()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.reservas r where r.anuncio_id = old.id and r.estado = 'ativa') then
    if not privado.eh_admin() then
      raise exception 'Esta sobra está reservada em um carrinho e não pode ser alterada.' using errcode = 'P0001';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function privado.proteger_fotos_reservadas()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_anuncio uuid;
begin
  if tg_op = 'DELETE' then v_anuncio := old.anuncio_id; else v_anuncio := new.anuncio_id; end if;
  if exists (select 1 from public.reservas r where r.anuncio_id = v_anuncio and r.estado = 'ativa')
     and not privado.eh_admin() then
    raise exception 'As fotos não podem ser alteradas enquanto a sobra estiver reservada.' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.remover_do_carrinho(p_reserva_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not privado.eh_marcenaria_ativa() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.reservas r
    where r.id = p_reserva_id and r.comprador_id = auth.uid()
  ) then
    raise exception 'Reserva não encontrada.' using errcode = 'P0001';
  end if;
  perform privado.cancelar_reserva_interna(p_reserva_id, auth.uid());
end;
$$;

create or replace function public.cancelar_reserva_admin(p_reserva_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if not exists (select 1 from public.reservas r where r.id = p_reserva_id) then
    raise exception 'Reserva não encontrada.' using errcode = 'P0001';
  end if;
  perform privado.cancelar_reserva_interna(p_reserva_id, auth.uid());
end;
$$;

create or replace function privado.cancelar_reservas_perfil_desativado()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva record;
begin
  if new.ativo or not old.ativo then return new; end if;
  for v_reserva in
    select r.id from public.reservas r
    where r.estado = 'ativa' and old.id in (r.comprador_id, r.vendedor_id)
      and r.comissao_estado <> 'recebida'
      and r.repasse_estado not in ('liberado', 'pago')
    order by r.id
  loop
    perform privado.cancelar_reserva_interna(v_reserva.id, old.id);
  end loop;
  return new;
end;
$$;

create or replace function privado.cancelar_reservas_perfil_bloqueado()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva record;
begin
  if not new.bloqueado or old.bloqueado then return new; end if;
  for v_reserva in
    select r.id from public.reservas r
    where r.estado = 'ativa' and old.id in (r.comprador_id, r.vendedor_id)
      and r.comissao_estado <> 'recebida'
      and r.repasse_estado not in ('liberado', 'pago')
    order by r.id
  loop
    perform privado.cancelar_reserva_interna(v_reserva.id, old.id);
  end loop;
  return new;
end;
$$;
revoke all on function privado.cancelar_reservas_perfil_bloqueado() from public, anon, authenticated;
create trigger perfis_cancelar_reservas_bloqueado
  after update of bloqueado on public.perfis
  for each row execute function privado.cancelar_reservas_perfil_bloqueado();

create or replace function public.simular_finalizacao_compra(p_reserva_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva public.reservas%rowtype;
  v_anuncio public.anuncios%rowtype;
begin
  if not privado.eh_marcenaria_ativa() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  select r.anuncio_id into v_anuncio.id from public.reservas r
    where r.id = p_reserva_id and r.comprador_id = auth.uid();
  if not found then raise exception 'Reserva não encontrada.' using errcode = 'P0001'; end if;

  select * into v_anuncio from public.anuncios a where a.id = v_anuncio.id for update;
  if not found then raise exception 'Reserva não encontrada.' using errcode = 'P0001'; end if;
  select * into v_reserva from public.reservas r where r.id = p_reserva_id for update;
  if not found or v_reserva.estado <> 'ativa' then
    raise exception 'Reserva não encontrada.' using errcode = 'P0001';
  end if;
  if v_reserva.compra_finalizada then return; end if;
  if v_reserva.preco_final is null or v_reserva.valor_comissao is null or v_reserva.valor_repasse is null then
    raise exception 'Defina o preço da reserva antes de simular a finalização.' using errcode = '22023';
  end if;
  if v_anuncio.bloqueado or not privado.marcenaria_ativa(v_reserva.vendedor_id) then
    raise exception 'Esta sobra não está disponível para finalização.' using errcode = 'P0001';
  end if;

  update public.reservas r set
    compra_finalizada = true,
    finalizada_em = now(),
    finalizada_por = auth.uid()
  where r.id = p_reserva_id;

  insert into public.movimentacoes_financeiras (reserva_id, tipo, valor, descricao, criado_por)
  values (p_reserva_id, 'pagamento_previsto', v_reserva.preco_final,
          'Pagamento do comprador previsto em finalização simulada; nenhuma cobrança foi emitida.', auth.uid());
  insert into public.movimentacoes_financeiras (reserva_id, tipo, valor, descricao, criado_por)
  values (p_reserva_id, 'comissao_prevista', v_reserva.valor_comissao,
          'Comissão prevista em finalização simulada; nenhum pagamento foi confirmado.', auth.uid());
  insert into public.movimentacoes_financeiras (reserva_id, tipo, valor, descricao, criado_por)
  values (p_reserva_id, 'repasse_previsto', v_reserva.valor_repasse,
          'Repasse previsto em finalização simulada; nenhum depósito foi realizado.', auth.uid());
end;
$$;

drop function public.minhas_reservas();
create function public.minhas_reservas()
returns table (
  id uuid, anuncio_id uuid, comprador_id uuid, vendedor_id uuid, estado text,
  material text, acabamento text, espessura numeric, comprimento numeric, largura numeric,
  quantidade integer, vendedor_nome text, comprador_nome text, preco_base numeric,
  preco_final numeric, percentual_comissao numeric, valor_comissao numeric,
  valor_repasse numeric, cancelada_por uuid, created_at timestamptz,
  compra_finalizada boolean, finalizada_em timestamptz,
  comissao_estado text, comissao_recebida_em timestamptz,
  entrega_estado text, entrega_atualizada_em timestamptz,
  repasse_bloqueado boolean, motivo_bloqueio_repasse text,
  repasse_estado text, repasse_liberado_em timestamptz, repasse_pago_em timestamptz
) language plpgsql stable security definer set search_path = ''
as $$
begin
  if not privado.eh_marcenaria_ativa() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  return query
    select r.id, r.anuncio_id, r.comprador_id, r.vendedor_id, r.estado,
      a.material, a.acabamento, a.espessura, a.comprimento, a.largura,
      a.quantidade, vendedor.nome, comprador.nome, r.preco_base, r.preco_final,
      r.percentual_comissao, r.valor_comissao, r.valor_repasse, r.cancelada_por, r.created_at,
      r.compra_finalizada, r.finalizada_em, r.comissao_estado, r.comissao_recebida_em,
      r.entrega_estado, r.entrega_atualizada_em, r.repasse_bloqueado,
      r.motivo_bloqueio_repasse, r.repasse_estado, r.repasse_liberado_em, r.repasse_pago_em
    from public.reservas r
    join public.anuncios a on a.id = r.anuncio_id
    join public.perfis vendedor on vendedor.id = r.vendedor_id
    join public.perfis comprador on comprador.id = r.comprador_id
    where r.estado = 'ativa' and auth.uid() in (r.comprador_id, r.vendedor_id)
    order by r.created_at desc, r.id desc;
end;
$$;

create or replace function public.admin_definir_bloqueio_anuncio(
  p_anuncio_id uuid, p_bloqueado boolean, p_motivo text default ''
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_motivo text := coalesce(btrim(p_motivo), '');
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if p_anuncio_id is null or p_bloqueado is null then
    raise exception 'Anúncio e bloqueio são obrigatórios.' using errcode = '22023';
  end if;
  if char_length(v_motivo) > 500 or (p_bloqueado and v_motivo = '') then
    raise exception 'Informe um motivo de até 500 caracteres para bloquear o anúncio.' using errcode = '22023';
  end if;
  perform 1 from public.anuncios a where a.id = p_anuncio_id for update;
  if not found then raise exception 'Anúncio não encontrado.' using errcode = 'P0002'; end if;
  update public.anuncios a set
    bloqueado = p_bloqueado,
    bloqueado_em = case when p_bloqueado then now() else null end,
    bloqueado_por = case when p_bloqueado then auth.uid() else null end,
    motivo_bloqueio = case when p_bloqueado then v_motivo else '' end
  where a.id = p_anuncio_id;
end;
$$;

create or replace function public.admin_definir_bloqueio_conta(
  p_usuario_id uuid, p_bloqueado boolean, p_motivo text default ''
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_motivo text := coalesce(btrim(p_motivo), '');
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if p_usuario_id is null or p_bloqueado is null then
    raise exception 'Conta e bloqueio são obrigatórios.' using errcode = '22023';
  end if;
  if p_usuario_id = auth.uid() then
    raise exception 'Você não pode bloquear sua própria conta.' using errcode = 'P0001';
  end if;
  if char_length(v_motivo) > 500 or (p_bloqueado and v_motivo = '') then
    raise exception 'Informe um motivo de até 500 caracteres para bloquear a conta.' using errcode = '22023';
  end if;
  perform 1 from public.perfis p
    where p.id = p_usuario_id and p.role = 'marcenaria' for update;
  if not found then raise exception 'Cliente não encontrado.' using errcode = 'P0002'; end if;
  update public.perfis p set
    bloqueado = p_bloqueado,
    bloqueado_em = case when p_bloqueado then now() else null end,
    bloqueado_por = case when p_bloqueado then auth.uid() else null end,
    motivo_bloqueio = case when p_bloqueado then v_motivo else '' end
  where p.id = p_usuario_id;
end;
$$;

create or replace function public.admin_definir_ativo(p_usuario_id uuid, p_ativo boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if p_usuario_id is null or p_ativo is null then
    raise exception 'Usuário e estado são obrigatórios' using errcode = '22023';
  end if;
  if p_usuario_id = auth.uid() then
    raise exception 'Você não pode desativar sua própria conta.' using errcode = 'P0001';
  end if;
  update public.perfis p set ativo = p_ativo
  where p.id = p_usuario_id and p.role = 'marcenaria';
  if not found then
    raise exception 'Marcenaria não encontrada' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.admin_definir_comissao(p_percentual numeric)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if p_percentual is null or p_percentual < 0 or p_percentual > 100
     or p_percentual = 'NaN'::numeric or p_percentual <> round(p_percentual, 2) then
    raise exception 'Informe uma comissão válida entre 0 e 100%%, com até duas casas decimais.' using errcode = '22023';
  end if;
  update public.configuracoes_app c set comissao_percentual = p_percentual where c.id;
end;
$$;

create or replace function public.admin_resumo_financeiro()
returns table (
  compras_simuladas bigint,
  pagamentos_previstos numeric,
  recebimentos_compradores numeric,
  comissoes_a_receber numeric,
  comissoes_recebidas numeric,
  repasses_previstos numeric,
  repasses_bloqueados numeric,
  repasses_liberados numeric,
  repasses_pagos numeric,
  saldo_caixa numeric,
  reservas_ativas bigint,
  anuncios_bloqueados bigint,
  contas_bloqueadas bigint
) language plpgsql stable security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  return query
    with recebidas as (
      select coalesce(sum(m.valor), 0)::numeric as valor
      from public.movimentacoes_financeiras m where m.tipo = 'comissao_recebida'
    ), pagos as (
      select coalesce(sum(m.valor), 0)::numeric as valor
      from public.movimentacoes_financeiras m where m.tipo = 'repasse_pago'
    ), recebimentos as (
      select coalesce(sum(m.valor), 0)::numeric as valor
      from public.movimentacoes_financeiras m where m.tipo = 'pagamento_recebido'
    )
    select
      (select count(*) from public.reservas r where r.estado = 'ativa' and r.compra_finalizada),
      (select coalesce(sum(m.valor), 0)::numeric from public.movimentacoes_financeiras m
       where m.tipo = 'pagamento_previsto'),
      recebimentos.valor,
      (select coalesce(sum(r.valor_comissao), 0)::numeric from public.reservas r
       where r.estado = 'ativa' and r.compra_finalizada and r.comissao_estado = 'a_receber'),
      recebidas.valor,
      (select coalesce(sum(m.valor), 0)::numeric from public.movimentacoes_financeiras m
       where m.tipo = 'repasse_previsto'),
      (select coalesce(sum(r.valor_repasse), 0)::numeric from public.reservas r
       where r.estado = 'ativa' and r.compra_finalizada and r.repasse_estado = 'bloqueado'),
      (select coalesce(sum(r.valor_repasse), 0)::numeric from public.reservas r
       where r.estado = 'ativa' and r.compra_finalizada and r.repasse_estado = 'liberado'),
      pagos.valor,
      (recebimentos.valor - pagos.valor)::numeric,
      (select count(*) from public.reservas r where r.estado = 'ativa'),
      (select count(*) from public.anuncios a where a.bloqueado),
      (select count(*) from public.perfis p where p.role = 'marcenaria' and p.bloqueado)
    from recebidas cross join pagos cross join recebimentos;
end;
$$;

create or replace function public.admin_saldos_marcenarias()
returns table (
  id uuid, nome text, email text, ativo boolean, bloqueado boolean,
  repasse_previsto numeric, repasse_bloqueado numeric,
  repasse_liberado numeric, repasse_pago numeric
) language plpgsql stable security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  return query
    select p.id, p.nome, u.email::text, p.ativo, p.bloqueado,
      coalesce(sum(r.valor_repasse) filter (
        where r.estado = 'ativa' and r.compra_finalizada and r.repasse_estado <> 'cancelado'
      ), 0)::numeric,
      coalesce(sum(r.valor_repasse) filter (
        where r.estado = 'ativa' and r.compra_finalizada and r.repasse_estado = 'bloqueado'
      ), 0)::numeric,
      coalesce(sum(r.valor_repasse) filter (
        where r.estado = 'ativa' and r.compra_finalizada and r.repasse_estado = 'liberado'
      ), 0)::numeric,
      coalesce(sum(r.valor_repasse) filter (
        where r.estado = 'ativa' and r.compra_finalizada and r.repasse_estado = 'pago'
      ), 0)::numeric
    from public.perfis p
    join auth.users u on u.id = p.id
    left join public.reservas r on r.vendedor_id = p.id
    where p.role = 'marcenaria'
    group by p.id, p.nome, u.email, p.ativo, p.bloqueado
    order by p.nome, p.id;
end;
$$;

create or replace function public.admin_movimentacoes_financeiras()
returns table (
  id uuid, reserva_id uuid, tipo text, valor numeric, descricao text,
  created_at timestamptz, criado_por uuid, vendedor_id uuid, vendedor_nome text,
  comprador_id uuid, comprador_nome text, material text
) language plpgsql stable security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  return query
    select m.id, m.reserva_id, m.tipo, m.valor, m.descricao, m.created_at, m.criado_por,
      r.vendedor_id, v.nome, r.comprador_id, c.nome, a.material
    from public.movimentacoes_financeiras m
    join public.reservas r on r.id = m.reserva_id
    join public.perfis v on v.id = r.vendedor_id
    join public.perfis c on c.id = r.comprador_id
    join public.anuncios a on a.id = r.anuncio_id
    order by m.created_at desc, m.id desc;
end;
$$;

create or replace function public.admin_reservas_financeiras()
returns table (
  id uuid, anuncio_id uuid, material text, acabamento text,
  comprador_id uuid, comprador_nome text, vendedor_id uuid, vendedor_nome text,
  preco_base numeric, preco_final numeric, valor_comissao numeric, valor_repasse numeric,
  compra_finalizada boolean, finalizada_em timestamptz,
  comissao_estado text, comissao_recebida_em timestamptz,
  entrega_estado text, entrega_atualizada_em timestamptz,
  repasse_bloqueado boolean, motivo_bloqueio_repasse text,
  repasse_estado text, repasse_liberado_em timestamptz, repasse_pago_em timestamptz,
  anuncio_bloqueado boolean, vendedor_ativo boolean, vendedor_bloqueado boolean,
  created_at timestamptz
) language plpgsql stable security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  return query
    select r.id, r.anuncio_id, a.material, a.acabamento,
      r.comprador_id, c.nome, r.vendedor_id, v.nome,
      r.preco_base, r.preco_final, r.valor_comissao, r.valor_repasse,
      r.compra_finalizada, r.finalizada_em, r.comissao_estado, r.comissao_recebida_em,
      r.entrega_estado, r.entrega_atualizada_em, r.repasse_bloqueado,
      r.motivo_bloqueio_repasse, r.repasse_estado, r.repasse_liberado_em, r.repasse_pago_em,
      a.bloqueado, v.ativo, v.bloqueado, r.created_at
    from public.reservas r
    join public.anuncios a on a.id = r.anuncio_id
    join public.perfis c on c.id = r.comprador_id
    join public.perfis v on v.id = r.vendedor_id
    where r.estado = 'ativa'
    order by r.created_at desc, r.id desc;
end;
$$;

create or replace function public.admin_marcar_comissao_recebida(
  p_reserva_id uuid, p_observacao text default ''
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva public.reservas%rowtype;
  v_observacao text := coalesce(btrim(p_observacao), '');
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if char_length(v_observacao) > 500 then
    raise exception 'A observação deve ter até 500 caracteres.' using errcode = '22023';
  end if;
  select * into v_reserva from public.reservas r where r.id = p_reserva_id for update;
  if not found or v_reserva.estado <> 'ativa' or not v_reserva.compra_finalizada then
    raise exception 'Compra simulada não encontrada.' using errcode = 'P0002';
  end if;
  if v_reserva.comissao_estado = 'recebida' then return; end if;
  if v_reserva.comissao_estado <> 'a_receber' or v_reserva.valor_comissao is null then
    raise exception 'Esta comissão não está disponível para recebimento.' using errcode = 'P0001';
  end if;
  insert into public.movimentacoes_financeiras (reserva_id, tipo, valor, descricao, criado_por)
  values (p_reserva_id, 'pagamento_recebido', v_reserva.preco_final,
          coalesce(nullif(v_observacao, ''), 'Recebimento do comprador registrado manualmente pelo administrador.'),
          auth.uid());
  insert into public.movimentacoes_financeiras (reserva_id, tipo, valor, descricao, criado_por)
  values (p_reserva_id, 'comissao_recebida', v_reserva.valor_comissao,
          'Comissão reconhecida a partir do recebimento registrado pelo administrador.', auth.uid());
  update public.reservas r set
    comissao_estado = 'recebida',
    comissao_recebida_em = now(),
    comissao_recebida_por = auth.uid()
  where r.id = p_reserva_id;
end;
$$;

create or replace function public.admin_definir_entrega(
  p_reserva_id uuid, p_entregue boolean, p_observacao text default ''
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva public.reservas%rowtype;
  v_observacao text := coalesce(btrim(p_observacao), '');
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if p_entregue is null or char_length(v_observacao) > 500 then
    raise exception 'Informe a entrega e uma observação válida.' using errcode = '22023';
  end if;
  select * into v_reserva from public.reservas r where r.id = p_reserva_id for update;
  if not found or v_reserva.estado <> 'ativa' or not v_reserva.compra_finalizada then
    raise exception 'Compra simulada não encontrada.' using errcode = 'P0002';
  end if;
  if v_reserva.repasse_estado = 'pago' then
    raise exception 'O repasse desta reserva já foi marcado como pago.' using errcode = 'P0001';
  end if;
  update public.reservas r set
    entrega_estado = case when p_entregue then 'entregue' else 'nao_entregue' end,
    entrega_atualizada_em = now(),
    entrega_atualizada_por = auth.uid(),
    repasse_bloqueado = case when p_entregue then r.repasse_bloqueado else true end,
    motivo_bloqueio_repasse = case
      when p_entregue then r.motivo_bloqueio_repasse
      else coalesce(nullif(v_observacao, ''), 'Entrega não confirmada pelo administrador.')
    end,
    repasse_bloqueado_em = case when p_entregue then r.repasse_bloqueado_em else now() end,
    repasse_bloqueado_por = case when p_entregue then r.repasse_bloqueado_por else auth.uid() end,
    repasse_estado = case when p_entregue then r.repasse_estado else 'bloqueado' end,
    repasse_liberado_em = case when p_entregue then r.repasse_liberado_em else null end,
    repasse_liberado_por = case when p_entregue then r.repasse_liberado_por else null end
  where r.id = p_reserva_id;
end;
$$;

create or replace function public.admin_definir_repasse_bloqueado(
  p_reserva_id uuid, p_bloqueado boolean, p_motivo text default ''
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva public.reservas%rowtype;
  v_motivo text := coalesce(btrim(p_motivo), '');
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if p_bloqueado is null or char_length(v_motivo) > 500 or (p_bloqueado and v_motivo = '') then
    raise exception 'Informe um bloqueio e um motivo válido de até 500 caracteres.' using errcode = '22023';
  end if;
  select * into v_reserva from public.reservas r where r.id = p_reserva_id for update;
  if not found or v_reserva.estado <> 'ativa' or not v_reserva.compra_finalizada then
    raise exception 'Compra simulada não encontrada.' using errcode = 'P0002';
  end if;
  if v_reserva.repasse_estado = 'pago' then
    raise exception 'O repasse desta reserva já foi marcado como pago.' using errcode = 'P0001';
  end if;
  update public.reservas r set
    repasse_bloqueado = p_bloqueado,
    motivo_bloqueio_repasse = case when p_bloqueado then v_motivo else '' end,
    repasse_bloqueado_em = case when p_bloqueado then now() else null end,
    repasse_bloqueado_por = case when p_bloqueado then auth.uid() else null end,
    repasse_estado = case when p_bloqueado then 'bloqueado' else r.repasse_estado end,
    repasse_liberado_em = case when p_bloqueado then null else r.repasse_liberado_em end,
    repasse_liberado_por = case when p_bloqueado then null else r.repasse_liberado_por end
  where r.id = p_reserva_id;
end;
$$;

create or replace function public.admin_liberar_repasse(p_reserva_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva public.reservas%rowtype;
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  select * into v_reserva from public.reservas r where r.id = p_reserva_id for update;
  if not found or v_reserva.estado <> 'ativa' or not v_reserva.compra_finalizada then
    raise exception 'Compra simulada não encontrada.' using errcode = 'P0002';
  end if;
  if v_reserva.repasse_estado = 'liberado' then return; end if;
  if v_reserva.repasse_estado <> 'bloqueado' then
    raise exception 'Este repasse não está bloqueado.' using errcode = 'P0001';
  end if;
  if v_reserva.comissao_estado <> 'recebida' then
    raise exception 'Registre o recebimento da comissão antes de liberar o repasse.' using errcode = 'P0001';
  end if;
  if v_reserva.entrega_estado <> 'entregue' then
    raise exception 'Confirme a entrega antes de liberar o repasse.' using errcode = 'P0001';
  end if;
  if v_reserva.repasse_bloqueado then
    raise exception 'Remova o bloqueio de repasse antes de liberar.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.perfis p
    where p.id = v_reserva.vendedor_id and p.ativo and not p.bloqueado and p.role = 'marcenaria'
  ) then
    raise exception 'A marcenaria está inativa ou bloqueada.' using errcode = 'P0001';
  end if;
  if v_reserva.valor_repasse is null then
    raise exception 'O valor do repasse não foi definido.' using errcode = '22023';
  end if;
  insert into public.movimentacoes_financeiras (reserva_id, tipo, valor, descricao, criado_por)
  values (p_reserva_id, 'repasse_liberado', v_reserva.valor_repasse,
          'Repasse liberado pelo administrador após recebimento e entrega confirmados.', auth.uid());
  update public.reservas r set
    repasse_estado = 'liberado',
    repasse_liberado_em = now(),
    repasse_liberado_por = auth.uid()
  where r.id = p_reserva_id;
end;
$$;

create or replace function public.admin_marcar_repasse_pago(
  p_reserva_id uuid, p_observacao text default ''
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_reserva public.reservas%rowtype;
  v_observacao text := coalesce(btrim(p_observacao), '');
begin
  if not privado.eh_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if char_length(v_observacao) > 500 then
    raise exception 'A observação deve ter até 500 caracteres.' using errcode = '22023';
  end if;
  select * into v_reserva from public.reservas r where r.id = p_reserva_id for update;
  if not found or v_reserva.estado <> 'ativa' or not v_reserva.compra_finalizada then
    raise exception 'Compra simulada não encontrada.' using errcode = 'P0002';
  end if;
  if v_reserva.repasse_estado = 'pago' then return; end if;
  if v_reserva.repasse_estado <> 'liberado' then
    raise exception 'Libere o repasse antes de marcar como pago.' using errcode = 'P0001';
  end if;
  insert into public.movimentacoes_financeiras (reserva_id, tipo, valor, descricao, criado_por)
  values (p_reserva_id, 'repasse_pago', v_reserva.valor_repasse,
          coalesce(nullif(v_observacao, ''), 'Pagamento de repasse registrado manualmente pelo administrador.'),
          auth.uid());
  update public.reservas r set
    repasse_estado = 'pago',
    repasse_pago_em = now(),
    repasse_pago_por = auth.uid()
  where r.id = p_reserva_id;
end;
$$;

drop function public.admin_usuarios();
create function public.admin_usuarios()
returns table (
  id uuid, email text, nome text, whatsapp text, cidade text,
  bairro text, role text, ativo boolean, created_at timestamptz, updated_at timestamptz,
  email_confirmado_em timestamptz, ultimo_acesso_em timestamptz,
  bloqueado boolean, bloqueado_em timestamptz, motivo_bloqueio text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not privado.eh_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.nome, p.whatsapp, p.cidade,
           p.bairro, p.role, p.ativo, p.created_at, p.updated_at,
           u.email_confirmed_at, u.last_sign_in_at,
           p.bloqueado, p.bloqueado_em, p.motivo_bloqueio
    from public.perfis p join auth.users u on u.id = p.id
    order by p.created_at desc;
end;
$$;

alter policy anuncios_ler_publicos_anon on public.anuncios
  using (
    status = 'Disponível' and not bloqueado
    and privado.marcenaria_ativa(marcenaria_id)
  );

alter policy anuncios_ler_autenticado on public.anuncios
  using (
    privado.usuario_ativo() and (
      (not bloqueado and status = 'Disponível' and privado.marcenaria_ativa(marcenaria_id))
      or (not bloqueado and privado.marcenaria_ativa(marcenaria_id))
      or marcenaria_id = auth.uid() or privado.eh_admin()
    )
  );

create or replace view public.anuncios_publicos with (security_barrier = true) as
select a.id, a.marcenaria_id, a.material, a.espessura, a.acabamento,
       a.comprimento, a.largura, a.quantidade, a.preco_final as preco, a.observacoes,
       a.cidade, a.bairro, a.status, a.created_at, a.updated_at,
       p.nome as marcenaria_nome
from public.anuncios a join public.perfis p on p.id = a.marcenaria_id
where p.ativo and not p.bloqueado and p.role = 'marcenaria'
  and not a.bloqueado and a.status = 'Disponível'
  and (auth.role() = 'anon' or (auth.role() = 'authenticated' and privado.usuario_ativo()));

revoke all on function public.simular_finalizacao_compra(uuid),
  public.admin_definir_bloqueio_anuncio(uuid, boolean, text),
  public.admin_definir_bloqueio_conta(uuid, boolean, text),
  public.admin_definir_comissao(numeric),
  public.admin_resumo_financeiro(), public.admin_saldos_marcenarias(),
  public.admin_movimentacoes_financeiras(), public.admin_reservas_financeiras(),
  public.admin_marcar_comissao_recebida(uuid, text),
  public.admin_definir_entrega(uuid, boolean, text),
  public.admin_definir_repasse_bloqueado(uuid, boolean, text),
  public.admin_liberar_repasse(uuid), public.admin_marcar_repasse_pago(uuid, text)
  from public, anon, authenticated;

grant execute on function public.simular_finalizacao_compra(uuid) to authenticated;
grant execute on function public.admin_definir_bloqueio_anuncio(uuid, boolean, text),
  public.admin_definir_bloqueio_conta(uuid, boolean, text),
  public.admin_definir_comissao(numeric),
  public.admin_resumo_financeiro(), public.admin_saldos_marcenarias(),
  public.admin_movimentacoes_financeiras(), public.admin_reservas_financeiras(),
  public.admin_marcar_comissao_recebida(uuid, text),
  public.admin_definir_entrega(uuid, boolean, text),
  public.admin_definir_repasse_bloqueado(uuid, boolean, text),
  public.admin_liberar_repasse(uuid), public.admin_marcar_repasse_pago(uuid, text)
  to authenticated;

commit;
