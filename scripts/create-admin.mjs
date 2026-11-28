import { createClient } from "@supabase/supabase-js";

class BootstrapError extends Error {}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new BootstrapError(`Variável ${name} é obrigatória.`);
  return value;
}

function validText(value, field, min, max) {
  if (typeof value !== "string") throw new BootstrapError(`Informe ${field}.`);
  const text = value.trim();
  const length = [...text].length;
  if (length < min || length > max) {
    throw new BootstrapError(`Campo ${field} deve conter entre ${min} e ${max} caracteres.`);
  }
  return text;
}

function validEmail(value) {
  if (typeof value !== "string") throw new BootstrapError("Informe ADMIN_EMAIL válido.");
  const email = value.trim();
  const at = email.indexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const labels = domain.split(".");
  const validLocal = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)
    && !local.startsWith(".") && !local.endsWith(".") && !local.includes("..");
  const validDomain = at > 0 && at === email.lastIndexOf("@") && labels.length >= 2
    && labels.every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));

  if (email.length > 254 || [...local].length > 64 || !validLocal || !validDomain) {
    throw new BootstrapError("Informe ADMIN_EMAIL válido.");
  }
  return email.toLowerCase();
}

function validPassword(value) {
  if (typeof value !== "string" || [...value].length < 8 || [...value].length > 72) {
    throw new BootstrapError("ADMIN_PASSWORD deve conter entre 8 e 72 caracteres.");
  }
  return value;
}

function validUuid(value) {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new BootstrapError("O identificador retornado pela Auth é inválido.");
  }
  return value.toLowerCase();
}

function normalizeWhatsapp(value) {
  if (typeof value !== "string") throw new BootstrapError("Informe ADMIN_WHATSAPP válido.");
  const input = value.trim();
  if (!input || input.length > 40 || !/^\+?[0-9\s().-]+$/.test(input)) {
    throw new BootstrapError("Informe ADMIN_WHATSAPP com DDD ou código internacional.");
  }

  const digits = input.replace(/\D/g, "");
  let normalized;
  if (input.startsWith("+")) {
    normalized = `+${digits}`;
  } else if (digits.length === 10 || digits.length === 11) {
    normalized = `+55${digits}`;
  } else if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    normalized = `+${digits}`;
  } else {
    throw new BootstrapError("Informe ADMIN_WHATSAPP com DDD ou código internacional.");
  }

  if (!/^\+[1-9][0-9]{7,14}$/.test(normalized)) {
    throw new BootstrapError("Informe ADMIN_WHATSAPP com DDD ou código internacional.");
  }
  return normalized;
}

function projectConfig() {
  const value = process.env.SUPABASE_URL?.trim() || requiredEnv("VITE_SUPABASE_URL");
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new BootstrapError("SUPABASE_URL é inválida.");
  }
  const match = url.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password
    || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "") || !match) {
    throw new BootstrapError("SUPABASE_URL deve ser a URL de um projeto Supabase.");
  }
  return { baseUrl: url.origin, ref: match[1].toLowerCase() };
}

async function findUserByEmail(admin, email) {
  const perPage = 100;
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error || !Array.isArray(data?.users)) {
      throw new BootstrapError("Não foi possível consultar os usuários na Auth.");
    }
    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < perPage) return null;
  }
}

async function promoteAdmin(ref, accessToken, userId) {
  const query = `update public.perfis
    set role = 'admin', ativo = true, bloqueado = false
    where id = '${userId}'
    returning id, role, ativo, bloqueado;`;

  let response;
  try {
    response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new BootstrapError("Não foi possível acessar a Management API.");
  }
  if (!response.ok) {
    throw new BootstrapError("Não foi possível promover o perfil para administrador.");
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new BootstrapError("Não foi possível confirmar a promoção do perfil.");
  }
  const rows = Array.isArray(result) ? result : result?.result;
  const profile = rows?.[0];
  if (!Array.isArray(rows) || rows.length !== 1 || !profile || profile.id !== userId
    || profile.role !== "admin" || profile.ativo !== true || profile.bloqueado !== false) {
    throw new BootstrapError("Perfil não encontrado ou promoção não confirmada.");
  }
}

async function main() {
  const { baseUrl, ref } = projectConfig();
  const accessToken = requiredEnv("SUPABASE_ACCESS_TOKEN");
  const secretKey = requiredEnv("SUPABASE_SECRET_KEY");
  const email = validEmail(process.env.ADMIN_EMAIL);
  const password = validPassword(process.env.ADMIN_PASSWORD);
  const admin = createClient(baseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const existing = await findUserByEmail(admin, email);
  let userId;
  if (existing) {
    userId = validUuid(existing.id);
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) throw new BootstrapError("Não foi possível atualizar a senha do administrador.");
  } else {
    const metadata = {
      nome: validText(process.env.ADMIN_NAME, "nome", 2, 120),
      whatsapp: normalizeWhatsapp(process.env.ADMIN_WHATSAPP),
      cidade: validText(process.env.ADMIN_CITY, "cidade", 2, 100),
      bairro: validText(process.env.ADMIN_NEIGHBORHOOD, "bairro", 1, 100),
    };
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: metadata,
    });
    if (error || !data.user?.id) {
      throw new BootstrapError("Não foi possível criar o administrador na Auth.");
    }
    userId = validUuid(data.user.id);
  }

  await promoteAdmin(ref, accessToken, userId);
  console.log(existing
    ? "Senha do administrador atualizada e perfil promovido com sucesso."
    : "Administrador criado e perfil promovido com sucesso.");
}

main().catch((error) => {
  const message = error instanceof BootstrapError
    ? error.message
    : "Não foi possível concluir o bootstrap do administrador.";
  console.error(`Erro: ${message}`);
  process.exitCode = 1;
});
