import { Fragment, useEffect, useRef, useState } from 'react';
import {
  BadgeDollarSign,
  Ban,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  Package,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  UnlockKeyhole,
  UserPlus,
  Users,
  WalletCards,
} from 'lucide-react';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

const movementLabels = {
  pagamento_previsto: 'Pagamento previsto',
  pagamento_recebido: 'Recebimento do comprador',
  comissao_prevista: 'Comissão prevista',
  comissao_recebida: 'Comissão recebida',
  repasse_previsto: 'Repasse previsto',
  repasse_liberado: 'Repasse liberado',
  repasse_pago: 'Repasse pago',
};

const commissionLabels = {
  a_receber: 'A receber',
  recebida: 'Recebida',
  cancelada: 'Cancelada',
};

const deliveryLabels = {
  pendente: 'Pendente',
  entregue: 'Entregue',
  nao_entregue: 'Não entregue',
};

const payoutLabels = {
  bloqueado: 'Bloqueado',
  liberado: 'Liberado',
  pago: 'Pago',
  cancelado: 'Cancelado',
};

function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? currency.format(amount) : '—';
}

function dateTime(value) {
  if (!value) return 'Não informada';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Não informada' : date.toLocaleString('pt-BR');
}

function errorMessage(error, fallback) {
  return typeof error?.message === 'string' && error.message.trim() ? error.message : fallback;
}

function Alert({ children, type = 'error' }) {
  if (!children) return null;
  return <div className={`alert ${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</div>;
}

function Badge({ children, tone = '' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

function Empty({ children }) {
  return <p className="empty-state">{children}</p>;
}

function CreateAdminForm({ disabled, onCreate }) {
  const [form, setForm] = useState({ nome: '', email: '', senha: '', confirmacao: '', whatsapp: '', cidade: '', bairro: '' });
  const [error, setError] = useState('');

  function update(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    setError('');
    if (form.senha !== form.confirmacao) {
      setError('As senhas não coincidem.');
      return;
    }
    const created = await onCreate({
      nome: form.nome.trim(),
      email: form.email.trim(),
      senha: form.senha,
      whatsapp: form.whatsapp.trim(),
      cidade: form.cidade.trim(),
      bairro: form.bairro.trim(),
    });
    if (created) setForm({ nome: '', email: '', senha: '', confirmacao: '', whatsapp: '', cidade: '', bairro: '' });
  }

  return (
    <form className="admin-form" onSubmit={submit}>
      <Alert>{error}</Alert>
      <div className="form-grid">
        <div className="field">
          <label className="field-label" htmlFor="admin-name">Nome</label>
          <input className="field-input" id="admin-name" name="nome" autoComplete="name" minLength="2" maxLength="120" required value={form.nome} onChange={update} disabled={disabled} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="admin-email">E-mail</label>
          <input className="field-input" id="admin-email" name="email" type="email" autoComplete="email" maxLength="254" required value={form.email} onChange={update} disabled={disabled} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="admin-password">Senha</label>
          <input className="field-input" id="admin-password" name="senha" type="password" autoComplete="new-password" minLength="8" maxLength="72" required value={form.senha} onChange={update} disabled={disabled} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="admin-password-confirmation">Confirmar senha</label>
          <input className="field-input" id="admin-password-confirmation" name="confirmacao" type="password" autoComplete="new-password" minLength="8" maxLength="72" required value={form.confirmacao} onChange={update} disabled={disabled} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="admin-whatsapp">WhatsApp</label>
          <input className="field-input" id="admin-whatsapp" name="whatsapp" type="tel" autoComplete="tel" maxLength="40" required value={form.whatsapp} onChange={update} disabled={disabled} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="admin-city">Cidade</label>
          <input className="field-input" id="admin-city" name="cidade" autoComplete="address-level2" minLength="2" maxLength="100" required value={form.cidade} onChange={update} disabled={disabled} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="admin-neighborhood">Bairro</label>
          <input className="field-input" id="admin-neighborhood" name="bairro" autoComplete="address-level3" minLength="1" maxLength="100" required value={form.bairro} onChange={update} disabled={disabled} />
        </div>
      </div>
      <button className="button primary" type="submit" disabled={disabled}><UserPlus size={18} aria-hidden="true" /> Criar administrador</button>
      <p className="muted">A conta é criada com e-mail confirmado. A senha não é armazenada pelo aplicativo.</p>
    </form>
  );
}

function CommissionForm({ rate, disabled, onSave }) {
  const [value, setValue] = useState(rate == null ? '' : String(rate));
  const [error, setError] = useState('');

  useEffect(() => {
    setValue(rate == null ? '' : String(rate));
  }, [rate]);

  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100 || Math.abs(Math.round(parsed * 100) - parsed * 100) > 0.000001) {
      setError('Informe uma porcentagem entre 0 e 100, com até duas casas decimais.');
      return;
    }
    setError('');
    await onSave(parsed);
  }

  return (
    <form className="admin-form" onSubmit={submit}>
      <Alert>{error}</Alert>
      <div className="field">
        <label className="field-label" htmlFor="commission-rate">Comissão para novos anúncios (%)</label>
        <input className="field-input" id="commission-rate" type="number" min="0" max="100" step="0.01" required value={value} onChange={(event) => setValue(event.target.value)} disabled={disabled} />
        <small className="muted">Reservas existentes conservam a porcentagem registrada no momento da reserva.</small>
      </div>
      <button className="button primary" type="submit" disabled={disabled}><Settings size={18} aria-hidden="true" /> Salvar comissão</button>
    </form>
  );
}

export function AdminPage({ profiles, listings, summary, sellers, movements, reservations, commissionRate, currentUserId, loading, actions, onRefresh }) {
  const [section, setSection] = useState('overview');
  const [pending, setPending] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [openForm, setOpenForm] = useState('');
  const [formValue, setFormValue] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const pendingRef = useRef(false);

  const disabled = Boolean(pending);
  const profileItems = Array.isArray(profiles) ? profiles : [];
  const listingItems = Array.isArray(listings) ? listings : [];
  const sellerItems = Array.isArray(sellers) ? sellers : [];
  const movementItems = Array.isArray(movements) ? movements : [];
  const reservationItems = Array.isArray(reservations) ? reservations : [];

  async function run(key, successMessage, operation, confirmation = '') {
    if (pendingRef.current) return false;
    if (confirmation && !window.confirm(confirmation)) return false;
    pendingRef.current = true;
    setPending(key);
    setFeedback(null);
    try {
      await operation();
      await onRefresh();
      setFeedback({ type: 'success', message: successMessage });
      return true;
    } catch (error) {
      setFeedback({ type: 'error', message: errorMessage(error, 'Não foi possível concluir a operação.') });
      return false;
    } finally {
      pendingRef.current = false;
      setPending('');
    }
  }

  function beginForm(key, value = '') {
    setOpenForm(key);
    setFormValue(value);
    setFeedback(null);
  }

  function closeForm() {
    setOpenForm('');
    setFormValue('');
    setPassword('');
    setPasswordConfirmation('');
  }

  function inlineForm(key, label, onSubmit, options = {}) {
    if (openForm !== key) return null;
    const inputId = `admin-inline-${key.replace(/[^a-zA-Z0-9-]/g, '-')}`;
    return (
      <form className="admin-inline-form" onSubmit={onSubmit}>
        <div className="field">
          <label className="field-label" htmlFor={inputId}>{label}</label>
          <textarea className="field-input" id={inputId} rows="3" maxLength="500" required={options.required !== false} value={formValue} onChange={(event) => setFormValue(event.target.value)} disabled={disabled} placeholder={options.placeholder || ''} />
        </div>
        <div className="manage-actions">
          <button className={`button ${options.danger ? 'danger' : 'primary'} small`} type="submit" disabled={disabled}>{options.submitLabel || 'Confirmar'}</button>
          <button className="button outline small" type="button" onClick={closeForm} disabled={disabled}>Cancelar</button>
        </div>
      </form>
    );
  }

  function reservationInlineForm(reservation) {
    const id = reservation.id;
    if (openForm === `receipt:${id}`) {
      return inlineForm(openForm, 'Observação do recebimento (opcional)', async (event) => {
        event.preventDefault();
        const ok = await run(openForm, 'Recebimento do comprador e comissão registrados manualmente.', () => actions.markCommissionReceived(id, formValue.trim()));
        if (ok) closeForm();
      }, { required: false, submitLabel: 'Registrar recebimento', placeholder: 'Ex.: comprovante conferido manualmente.' });
    }
    if (openForm === `delivery:${id}`) {
      return inlineForm(openForm, 'Motivo da entrega não confirmada', async (event) => {
        event.preventDefault();
        if (!formValue.trim()) return;
        const ok = await run(openForm, 'Entrega marcada como não confirmada e repasse bloqueado.', () => actions.setDelivery(id, false, formValue.trim()));
        if (ok) closeForm();
      }, { danger: true, submitLabel: 'Bloquear por não entrega' });
    }
    if (openForm === `payout-block:${id}`) {
      return inlineForm(openForm, 'Motivo do bloqueio de repasse', async (event) => {
        event.preventDefault();
        if (!formValue.trim()) return;
        const ok = await run(openForm, 'Repasse bloqueado.', () => actions.setPayoutBlocked(id, true, formValue.trim()));
        if (ok) closeForm();
      }, { danger: true, submitLabel: 'Bloquear repasse' });
    }
    if (openForm === `payout-paid:${id}`) {
      return inlineForm(openForm, 'Observação do repasse pago (opcional)', async (event) => {
        event.preventDefault();
        const ok = await run(openForm, 'Repasse marcado como pago no controle manual.', () => actions.markPayoutPaid(id, formValue.trim()), 'Confirma que o repasse foi pago fora do aplicativo e deseja registrá-lo?');
        if (ok) closeForm();
      }, { required: false, submitLabel: 'Marcar como pago', placeholder: 'Ex.: transferência conferida manualmente.' });
    }
    return null;
  }

  function accountInlineForm(profile) {
    const id = profile.id;
    if (openForm === `account-block:${id}`) {
      return inlineForm(openForm, 'Motivo do bloqueio da conta', async (event) => {
        event.preventDefault();
        if (!formValue.trim()) return;
        const ok = await run(openForm, 'Conta bloqueada. Reservas elegíveis foram canceladas.', () => actions.setAccountBlocked(id, true, formValue.trim()), `Bloquear o acesso de ${profile.nome || profile.email}?`);
        if (ok) closeForm();
      }, { danger: true, submitLabel: 'Bloquear conta' });
    }
    if (openForm === `password:${id}`) {
      return (
        <form className="admin-inline-form" onSubmit={async (event) => {
          event.preventDefault();
          if (password !== passwordConfirmation) {
            setFeedback({ type: 'error', message: 'As senhas não coincidem.' });
            return;
          }
          const ok = await run(openForm, 'Senha alterada com sucesso.', () => actions.changeAccountPassword(id, password));
          if (ok) closeForm();
        }}>
          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor={`password-${id}`}>Nova senha</label>
              <input className="field-input" id={`password-${id}`} type="password" autoComplete="new-password" minLength="8" maxLength="72" required value={password} onChange={(event) => setPassword(event.target.value)} disabled={disabled} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor={`password-confirm-${id}`}>Confirmar nova senha</label>
              <input className="field-input" id={`password-confirm-${id}`} type="password" autoComplete="new-password" minLength="8" maxLength="72" required value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} disabled={disabled} />
            </div>
          </div>
          <div className="manage-actions">
            <button className="button primary small" type="submit" disabled={disabled}>Alterar senha</button>
            <button className="button outline small" type="button" onClick={closeForm} disabled={disabled}>Cancelar</button>
          </div>
        </form>
      );
    }
    return null;
  }

  const tabs = [
    ['overview', 'Visão geral', WalletCards],
    ['reservations', 'Reservas e repasses', BadgeDollarSign],
    ['sellers', 'Marcenarias e saldos', Users],
    ['listings', 'Anúncios', Package],
    ['accounts', 'Contas', ShieldCheck],
    ['settings', 'Configurações', Settings],
  ];

  const summaryCards = [
    ['Saldo de caixa', summary?.saldo_caixa, true],
    ['Recebimentos de compradores', summary?.recebimentos_compradores, true],
    ['Comissões a receber', summary?.comissoes_a_receber, true],
    ['Comissões recebidas', summary?.comissoes_recebidas, true],
    ['Pagamentos previstos', summary?.pagamentos_previstos, true],
    ['Repasses bloqueados', summary?.repasses_bloqueados, true],
    ['Repasses liberados', summary?.repasses_liberados, true],
    ['Repasses pagos', summary?.repasses_pagos, true],
  ];

  return (
    <main className="page-container admin-page">
      <header className="page-heading admin-heading">
        <div>
          <span className="eyebrow">Controle interno</span>
          <h1>Administração</h1>
          <p className="muted">Caixa, comissões, repasses, anúncios e contas em um só lugar.</p>
        </div>
        <button className="button outline" type="button" onClick={() => onRefresh()} disabled={disabled}><RefreshCw size={18} aria-hidden="true" /> Atualizar dados</button>
      </header>
      <div className="alert info"><strong>Controle financeiro simulado.</strong> Os valores abaixo não comprovam cobrança, depósito, venda ou transferência bancária. Recebimentos e repasses são registros manuais até a integração de um provedor de pagamento.</div>
      <Alert type={feedback?.type}>{feedback?.message}</Alert>
      <nav className="admin-tabs" aria-label="Seções da administração">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} className={`button ${section === id ? 'primary' : 'outline'} small`} type="button" aria-pressed={section === id} onClick={() => { setSection(id); closeForm(); }}>
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>
      {loading ? <p className="loading" role="status">Carregando dados administrativos...</p> : (
        <>
          {section === 'overview' && (
            <>
              <section className="admin-stats" aria-label="Resumo financeiro">
                {summaryCards.map(([label, value, isMoney]) => <div className="stat-card" key={label}><span>{label}</span><strong>{isMoney ? money(value) : number.format(Number(value) || 0)}</strong></div>)}
              </section>
              <section className="admin-counts" aria-label="Indicadores operacionais">
                <span><strong>{summary?.compras_simuladas || 0}</strong> compras simuladas</span>
                <span><strong>{summary?.reservas_ativas || 0}</strong> reservas ativas</span>
                <span><strong>{summary?.anuncios_bloqueados || 0}</strong> anúncios bloqueados</span>
                <span><strong>{summary?.contas_bloqueadas || 0}</strong> contas bloqueadas</span>
              </section>
              <section className="panel" aria-labelledby="movements-title">
                <div className="panel-heading"><h2 id="movements-title">Movimentações financeiras</h2><span className="muted">{movementItems.length} lançamentos</span></div>
                {movementItems.length === 0 ? <Empty>Nenhuma movimentação registrada.</Empty> : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th scope="col">Data</th><th scope="col">Lançamento</th><th scope="col">Material</th><th scope="col">Marcenaria</th><th scope="col">Comprador</th><th scope="col">Valor</th><th scope="col">Descrição</th></tr></thead>
                      <tbody>{movementItems.map((movement) => (
                        <tr key={movement.id}>
                          <td>{dateTime(movement.created_at)}</td>
                          <td>{movementLabels[movement.tipo] || movement.tipo}</td>
                          <td>{movement.material || 'Não informado'}</td>
                          <td>{movement.vendedor_nome || 'Não informada'}</td>
                          <td>{movement.comprador_nome || 'Não informado'}</td>
                          <td><strong>{money(movement.valor)}</strong></td>
                          <td>{movement.descricao || '—'}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {section === 'reservations' && (
            <section className="panel" aria-labelledby="reservations-title">
              <h2 id="reservations-title">Reservas ativas e controle de repasse</h2>
              <p className="muted">O repasse só pode ser liberado após recebimento, entrega confirmada, remoção do bloqueio e marcenaria ativa.</p>
              {reservationItems.length === 0 ? <Empty>Nenhuma reserva ativa.</Empty> : (
                <div className="table-wrap">
                  <table className="data-table admin-reservations-table">
                    <thead><tr><th scope="col">Material / partes</th><th scope="col">Valores</th><th scope="col">Compra</th><th scope="col">Comissão</th><th scope="col">Entrega</th><th scope="col">Repasse</th><th scope="col">Ações</th></tr></thead>
                    <tbody>{reservationItems.map((reservation) => {
                      const canRelease = reservation.compra_finalizada && reservation.comissao_estado === 'recebida' && reservation.entrega_estado === 'entregue' && !reservation.repasse_bloqueado && reservation.repasse_estado === 'bloqueado' && reservation.vendedor_ativo && !reservation.vendedor_bloqueado;
                      return (
                        <Fragment key={reservation.id}>
                          <tr>
                            <td><strong>{reservation.material || 'Material não informado'}</strong><br /><span className="muted">Comprador: {reservation.comprador_nome || 'Não informado'}<br />Marcenaria: {reservation.vendedor_nome || 'Não informada'}<br />{dateTime(reservation.created_at)}</span></td>
                            <td>Final: <strong>{money(reservation.preco_final)}</strong><br />Comissão: {money(reservation.valor_comissao)}<br />Repasse: <strong>{money(reservation.valor_repasse)}</strong></td>
                            <td>{reservation.compra_finalizada ? <Badge tone="available">Simulada</Badge> : <Badge>Aguardando comprador</Badge>}</td>
                            <td><Badge tone={reservation.comissao_estado === 'recebida' ? 'available' : ''}>{commissionLabels[reservation.comissao_estado] || reservation.comissao_estado}</Badge></td>
                            <td><Badge tone={reservation.entrega_estado === 'entregue' ? 'available' : reservation.entrega_estado === 'nao_entregue' ? 'sold' : ''}>{deliveryLabels[reservation.entrega_estado] || reservation.entrega_estado}</Badge>{reservation.motivo_bloqueio_repasse && reservation.repasse_bloqueado && <small className="admin-reason">{reservation.motivo_bloqueio_repasse}</small>}</td>
                            <td><Badge tone={reservation.repasse_estado === 'pago' ? 'available' : reservation.repasse_estado === 'liberado' ? 'reserved' : 'sold'}>{payoutLabels[reservation.repasse_estado] || reservation.repasse_estado}</Badge>{(!reservation.vendedor_ativo || reservation.vendedor_bloqueado) && <small className="admin-reason">Marcenaria inativa ou bloqueada.</small>}</td>
                            <td>
                              {!reservation.compra_finalizada ? <span className="muted">Sem ações financeiras.</span> : (
                                <div className="admin-action-stack">
                                  {reservation.comissao_estado === 'a_receber' && <button className="button outline small" type="button" disabled={disabled} onClick={() => beginForm(`receipt:${reservation.id}`)}>Registrar recebimento</button>}
                                  {reservation.repasse_estado !== 'pago' && reservation.entrega_estado !== 'entregue' && <button className="button outline small" type="button" disabled={disabled} onClick={() => run(`delivery:${reservation.id}`, 'Entrega confirmada.', () => actions.setDelivery(reservation.id, true))}><CheckCircle2 size={15} aria-hidden="true" /> Confirmar entrega</button>}
                                  {reservation.repasse_estado !== 'pago' && reservation.entrega_estado !== 'nao_entregue' && <button className="button outline small" type="button" disabled={disabled} onClick={() => beginForm(`delivery:${reservation.id}`, reservation.motivo_bloqueio_repasse)}><Ban size={15} aria-hidden="true" /> Não entregue</button>}
                                  {reservation.repasse_estado !== 'pago' && (reservation.repasse_bloqueado ? <button className="button outline small" type="button" disabled={disabled} onClick={() => run(`payout-unblock:${reservation.id}`, 'Bloqueio de repasse removido.', () => actions.setPayoutBlocked(reservation.id, false))}><UnlockKeyhole size={15} aria-hidden="true" /> Remover bloqueio</button> : <button className="button outline small" type="button" disabled={disabled} onClick={() => beginForm(`payout-block:${reservation.id}`)}><LockKeyhole size={15} aria-hidden="true" /> Bloquear repasse</button>)}
                                  {reservation.repasse_estado === 'bloqueado' && <button className="button primary small" type="button" disabled={disabled || !canRelease} title={!canRelease ? 'Registre o recebimento, confirme a entrega, remova o bloqueio e verifique a marcenaria.' : ''} onClick={() => run(`payout-release:${reservation.id}`, 'Repasse liberado no controle manual.', () => actions.releasePayout(reservation.id))}>Liberar repasse</button>}
                                  {reservation.repasse_estado === 'liberado' && <button className="button primary small" type="button" disabled={disabled} onClick={() => beginForm(`payout-paid:${reservation.id}`)}>Marcar repasse pago</button>}
                                </div>
                              )}
                            </td>
                          </tr>
                          {reservationInlineForm(reservation) && <tr><td colSpan="7">{reservationInlineForm(reservation)}</td></tr>}
                        </Fragment>
                      );
                    })}</tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {section === 'sellers' && (
            <section className="panel" aria-labelledby="sellers-title">
              <h2 id="sellers-title">Caixa e saldos das marcenarias</h2>
              <p className="muted">Valores de repasse das compras simuladas, separados por estado.</p>
              {sellerItems.length === 0 ? <Empty>Nenhuma marcenaria cadastrada.</Empty> : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th scope="col">Marcenaria</th><th scope="col">E-mail</th><th scope="col">Status</th><th scope="col">Previsto</th><th scope="col">Bloqueado</th><th scope="col">Liberado</th><th scope="col">Pago</th><th scope="col">A repassar</th></tr></thead>
                    <tbody>{sellerItems.map((seller) => (
                      <tr key={seller.id}>
                        <td><strong>{seller.nome || 'Não informada'}</strong></td>
                        <td>{seller.email || '—'}</td>
                        <td>{seller.bloqueado ? <Badge tone="sold">Bloqueada</Badge> : seller.ativo ? <Badge tone="available">Ativa</Badge> : <Badge>Inativa</Badge>}</td>
                        <td>{money(seller.repasse_previsto)}</td>
                        <td>{money(seller.repasse_bloqueado)}</td>
                        <td>{money(seller.repasse_liberado)}</td>
                        <td>{money(seller.repasse_pago)}</td>
                        <td><strong>{money(Number(seller.repasse_bloqueado) + Number(seller.repasse_liberado))}</strong></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {section === 'listings' && (
            <section className="panel" aria-labelledby="listings-title">
              <h2 id="listings-title">Todos os anúncios</h2>
              <p className="muted">Anúncios bloqueados ficam ocultos nas buscas e não podem receber novas reservas.</p>
              {listingItems.length === 0 ? <Empty>Nenhum anúncio cadastrado.</Empty> : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th scope="col">Anúncio</th><th scope="col">Marcenaria</th><th scope="col">Preço</th><th scope="col">Status</th><th scope="col">Bloqueio</th><th scope="col">Ações</th></tr></thead>
                    <tbody>{listingItems.map((listing) => (
                      <Fragment key={listing.id}>
                        <tr>
                          <td><strong>{listing.material || 'Material não informado'}</strong><br /><span className="muted">{listing.acabamento || 'Sem acabamento'} · {listing.cidade || 'Sem cidade'}</span></td>
                          <td>{listing.marcenaria_nome || 'Não informada'}</td>
                          <td>{money(listing.preco)}</td>
                          <td><Badge tone={listing.status === 'Disponível' ? 'available' : listing.status === 'Reservada' ? 'reserved' : 'sold'}>{listing.status || 'Sem status'}</Badge></td>
                          <td>{listing.bloqueado ? <><Badge tone="sold">Bloqueado</Badge><small className="admin-reason">{listing.motivo_bloqueio}</small></> : <Badge tone="available">Visível</Badge>}</td>
                          <td><div className="admin-action-stack">
                            {listing.bloqueado ? <button className="button outline small" type="button" disabled={disabled} onClick={() => run(`listing-unblock:${listing.id}`, 'Anúncio desbloqueado.', () => actions.setListingBlocked(listing.id, false))}>Desbloquear</button> : <button className="button outline small" type="button" disabled={disabled} onClick={() => beginForm(`listing-block:${listing.id}`)}><Ban size={15} aria-hidden="true" /> Bloquear</button>}
                            <button className="button danger small" type="button" disabled={disabled} onClick={() => run(`listing-delete:${listing.id}`, 'Anúncio excluído.', () => actions.deleteListing(listing.id), 'Deseja excluir permanentemente este anúncio?')}>Excluir</button>
                          </div></td>
                        </tr>
                        {openForm === `listing-block:${listing.id}` && <tr><td colSpan="6">{inlineForm(openForm, 'Motivo do bloqueio do anúncio', async (event) => {
                          event.preventDefault();
                          if (!formValue.trim()) return;
                          const ok = await run(openForm, 'Anúncio bloqueado e ocultado das buscas.', () => actions.setListingBlocked(listing.id, true, formValue.trim()), `Bloquear o anúncio de ${listing.material || 'material'}?`);
                          if (ok) closeForm();
                        }, { danger: true, submitLabel: 'Bloquear anúncio' })}</td></tr>}
                      </Fragment>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {section === 'accounts' && (
            <section className="panel" aria-labelledby="accounts-title">
              <h2 id="accounts-title">Clientes e administradores</h2>
              <p className="muted">Altere senhas, envie links de redefinição e controle o acesso dos clientes.</p>
              {profileItems.length === 0 ? <Empty>Nenhuma conta encontrada.</Empty> : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th scope="col">Conta</th><th scope="col">E-mail</th><th scope="col">Perfil</th><th scope="col">Status</th><th scope="col">Último acesso</th><th scope="col">Ações</th></tr></thead>
                    <tbody>{profileItems.map((profile) => {
                      const isSelf = profile.id === currentUserId;
                      const isClient = profile.role === 'marcenaria';
                      return (
                        <Fragment key={profile.id}>
                          <tr>
                            <td><strong>{profile.nome || 'Não informado'}</strong>{isSelf && <><br /><span className="muted">Sua conta</span></>}</td>
                            <td>{profile.email || '—'}</td>
                            <td>{isClient ? 'Cliente / marcenaria' : 'Administrador'}</td>
                            <td>{profile.bloqueado ? <><Badge tone="sold">Bloqueada</Badge><small className="admin-reason">{profile.motivo_bloqueio}</small></> : profile.ativo ? <Badge tone="available">Ativa</Badge> : <Badge>Inativa</Badge>}</td>
                            <td>{dateTime(profile.ultimo_acesso_em)}</td>
                            <td><div className="admin-action-stack">
                              <button className="button outline small" type="button" disabled={disabled} onClick={() => { setPassword(''); setPasswordConfirmation(''); beginForm(`password:${profile.id}`); }}><KeyRound size={15} aria-hidden="true" /> Alterar senha</button>
                              <button className="button outline small" type="button" disabled={disabled} onClick={() => run(`reset:${profile.id}`, 'Solicitação enviada. Se o e-mail existir, o link chegará à caixa de entrada.', () => actions.requestPasswordReset(profile.email))}><Send size={15} aria-hidden="true" /> Esqueci senha</button>
                              {isClient && !isSelf && <>
                                <button className="button outline small" type="button" disabled={disabled} onClick={() => run(`profile-active:${profile.id}`, profile.ativo ? 'Conta desativada. Reservas elegíveis foram canceladas.' : 'Conta ativada.', () => actions.toggleProfile(profile), profile.ativo ? 'Deseja desativar esta conta? Reservas sem movimentação financeira serão canceladas.' : '')}>{profile.ativo ? 'Desativar' : 'Ativar'}</button>
                                {profile.bloqueado ? <button className="button outline small" type="button" disabled={disabled} onClick={() => run(`account-unblock:${profile.id}`, 'Conta desbloqueada.', () => actions.setAccountBlocked(profile.id, false))}>Desbloquear</button> : <button className="button danger small" type="button" disabled={disabled} onClick={() => beginForm(`account-block:${profile.id}`, profile.motivo_bloqueio)}><Ban size={15} aria-hidden="true" /> Bloquear</button>}
                              </>}
                            </div></td>
                          </tr>
                          {accountInlineForm(profile) && <tr><td colSpan="6">{accountInlineForm(profile)}</td></tr>}
                        </Fragment>
                      );
                    })}</tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {section === 'settings' && (
            <div className="admin-config-grid">
              <section className="panel" aria-labelledby="settings-title">
                <h2 id="settings-title">Configurações financeiras</h2>
                <CommissionForm rate={commissionRate} disabled={disabled} onSave={async (rate) => run('commission', 'Comissão atualizada para novos anúncios.', () => actions.setCommissionRate(rate))} />
              </section>
              <section className="panel" aria-labelledby="create-admin-title">
                <h2 id="create-admin-title">Nova conta administrativa</h2>
                <CreateAdminForm disabled={disabled} onCreate={async (values) => run('create-admin', 'Administrador criado com sucesso.', () => actions.createAdminAccount(values))} />
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}
