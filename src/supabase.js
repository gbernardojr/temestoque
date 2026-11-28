import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isConfigured = Boolean(url && key)
export const supabase = isConfigured ? createClient(url, key) : null

const errors = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
  user_already_exists: 'Já existe uma conta com este e-mail.',
  email_exists: 'Já existe uma conta com este e-mail.',
  weak_password: 'Escolha uma senha mais forte.',
  same_password: 'A nova senha deve ser diferente da senha atual.',
  over_email_send_rate_limit: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
  over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
  signup_disabled: 'O cadastro está indisponível no momento.',
}

const safeMessages = new Set([
  'Esta sobra não está mais disponível.',
  'Você não pode reservar sua própria sobra.',
  'Esta sobra está reservada em um carrinho e não pode ser alterada.',
  'As fotos não podem ser alteradas enquanto a sobra estiver reservada.',
  'Reserva não encontrada.',
  'O preço desta reserva já foi definido.',
  'Esta reserva já possui movimentação financeira e não pode ser cancelada.',
  'Defina o preço da reserva antes de simular a finalização.',
  'Esta sobra não está disponível para finalização.',
  'Informe um motivo de até 500 caracteres para bloquear o anúncio.',
  'Você não pode bloquear sua própria conta.',
  'Informe um motivo de até 500 caracteres para bloquear a conta.',
  'Cliente não encontrado.',
  'Informe uma comissão válida entre 0 e 100%, com até duas casas decimais.',
  'Esta comissão não está disponível para recebimento.',
  'O repasse desta reserva já foi marcado como pago.',
  'Registre o recebimento da comissão antes de liberar o repasse.',
  'Confirme a entrega antes de liberar o repasse.',
  'Remova o bloqueio de repasse antes de liberar.',
  'A marcenaria está inativa ou bloqueada.',
  'Este repasse não está bloqueado.',
  'Libere o repasse antes de marcar como pago.',
  'O valor do repasse não foi definido.',
  'Acesso restrito a administradores ativos.',
  'Não foi possível criar o administrador.',
  'Não foi possível concluir o cadastro do administrador.',
  'Não foi possível verificar o usuário.',
  'Usuário não encontrado.',
  'Não foi possível alterar a senha.',
  'A senha deve conter entre 8 e 72 caracteres.',
  'UUID do usuário inválido.',
])

export function messageFromError(error) {
  if (!error) return 'Não foi possível concluir a operação. Tente novamente.'
  if (errors[error.code]) return errors[error.code]
  if (safeMessages.has(error.message)) return error.message
  if (error.message?.includes('Invalid login credentials')) return errors.invalid_credentials
  if (error.message?.includes('Email not confirmed')) return errors.email_not_confirmed
  if (error.message?.includes('User already registered')) return errors.user_already_exists
  if (error.message?.includes('Failed to fetch') || error.message?.includes('NetworkError')) return 'Não foi possível conectar ao servidor. Confira sua conexão e tente novamente.'
  return 'Não foi possível concluir a operação. Tente novamente.'
}

export function ensureSupabase() {
  if (!supabase) throw new Error('O aplicativo ainda não está conectado ao Supabase.')
  return supabase
}
