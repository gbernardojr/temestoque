import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "OPTIONS, POST",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

const authOptions = { persistSession: false, autoRefreshToken: false };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class RequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function reject(status: number, message: string): never {
  throw new RequestError(status, message);
}

function requiredText(value: unknown, field: string, min: number, max: number) {
  if (typeof value !== "string") reject(400, `Informe ${field}.`);
  const text = value.trim();
  const length = [...text].length;
  if (length < min || length > max) {
    reject(400, `Campo ${field} deve conter entre ${min} e ${max} caracteres.`);
  }
  return text;
}

function validEmail(value: unknown) {
  if (typeof value !== "string") reject(400, "Informe um e-mail válido.");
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
    reject(400, "Informe um e-mail válido.");
  }
  return email.toLowerCase();
}

function validPassword(value: unknown) {
  if (typeof value !== "string" || [...value].length < 8 || [...value].length > 72) {
    reject(400, "A senha deve conter entre 8 e 72 caracteres.");
  }
  return value;
}

function validUuid(value: unknown) {
  if (typeof value !== "string") reject(400, "Informe o UUID do usuário.");
  const id = value.trim().toLowerCase();
  if (!uuidPattern.test(id)) reject(400, "UUID do usuário inválido.");
  return id;
}

function normalizeWhatsapp(value: unknown) {
  if (typeof value !== "string") reject(400, "Informe um WhatsApp válido.");
  const input = value.trim();
  if (!input || input.length > 40 || !/^\+?[0-9\s().-]+$/.test(input)) {
    reject(400, "Informe um WhatsApp com DDD ou código internacional.");
  }

  const digits = input.replace(/\D/g, "");
  let normalized: string;
  if (input.startsWith("+")) {
    normalized = `+${digits}`;
  } else if (digits.length === 10 || digits.length === 11) {
    normalized = `+55${digits}`;
  } else if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    normalized = `+${digits}`;
  } else {
    reject(400, "Informe um WhatsApp com DDD ou código internacional.");
  }

  if (!/^\+[1-9][0-9]{7,14}$/.test(normalized)) {
    reject(400, "Informe um WhatsApp com DDD ou código internacional.");
  }
  return normalized;
}

function readEnvironment() {
  const required = (name: string) => {
    const value = Deno.env.get(name)?.trim();
    if (!value) throw new Error("Configuração indisponível");
    return value;
  };

  const url = required("SUPABASE_URL");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Configuração inválida");
  }
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password
    || parsed.search || parsed.hash || (parsed.pathname !== "/" && parsed.pathname !== "")) {
    throw new Error("Configuração inválida");
  }

  return {
    url: parsed.origin,
    anonKey: required("SUPABASE_ANON_KEY"),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
  };
}

async function readBody(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    reject(400, "Requisição JSON inválida.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    reject(400, "Requisição JSON inválida.");
  }
  return body as Record<string, unknown>;
}

async function authenticateAdmin(request: Request, env: ReturnType<typeof readEnvironment>) {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) reject(401, "Não autorizado.");

  const anon = createClient(env.url, env.anonKey, { auth: authOptions });
  const { data, error } = await anon.auth.getUser(match[1].trim());
  if (error || !data.user) reject(401, "Não autorizado.");

  const admin = createClient(env.url, env.serviceRoleKey, { auth: authOptions });
  const { data: profile, error: profileError } = await admin.from("perfis")
    .select("id")
    .eq("id", data.user.id)
    .eq("role", "admin")
    .eq("ativo", true)
    .eq("bloqueado", false)
    .maybeSingle();

  if (profileError) reject(500, "Não foi possível verificar o acesso.");
  if (!profile) reject(403, "Acesso restrito a administradores ativos.");
  return admin;
}

async function createAdmin(admin: ReturnType<typeof createClient>, body: Record<string, unknown>) {
  const nome = requiredText(body.nome, "nome", 2, 120);
  const email = validEmail(body.email);
  const senha = validPassword(body.senha);
  const whatsapp = normalizeWhatsapp(body.whatsapp);
  const cidade = requiredText(body.cidade, "cidade", 2, 100);
  const bairro = requiredText(body.bairro, "bairro", 1, 100);

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { nome, whatsapp, cidade, bairro },
  });
  if (error || !data.user?.id) reject(500, "Não foi possível criar o administrador.");

  const id = data.user.id;
  const { data: profile, error: promotionError } = await admin.from("perfis")
    .update({ role: "admin", ativo: true, bloqueado: false })
    .eq("id", id)
    .select("id, nome")
    .single();

  if (promotionError || !profile) {
    try {
      await admin.auth.admin.deleteUser(id);
    } catch {
      reject(500, "Não foi possível concluir o cadastro do administrador.");
    }
    reject(500, "Não foi possível concluir o cadastro do administrador.");
  }

  return { id, email: data.user.email ?? email, nome: profile.nome };
}

async function changePassword(admin: ReturnType<typeof createClient>, body: Record<string, unknown>) {
  const id = validUuid(body.usuario_id);
  const senha = validPassword(body.senha);

  const { data: profile, error: profileError } = await admin.from("perfis")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (profileError) reject(500, "Não foi possível verificar o usuário.");
  if (!profile) reject(404, "Usuário não encontrado.");

  const { error } = await admin.auth.admin.updateUserById(id, { password: senha });
  if (error) reject(500, "Não foi possível alterar a senha.");
  return { message: "Senha alterada com sucesso." };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json(405, { error: "Método não permitido." }, { Allow: "OPTIONS, POST" });
  }

  try {
    const env = readEnvironment();
    const body = await readBody(request);
    const admin = await authenticateAdmin(request, env);

    switch (body.action) {
      case "create-admin":
        return json(201, await createAdmin(admin, body));
      case "change-password":
        return json(200, await changePassword(admin, body));
      default:
        reject(400, "Ação inválida.");
    }
  } catch (error) {
    if (error instanceof RequestError) {
      return json(error.status, { error: error.message });
    }
    return json(500, { error: "Não foi possível concluir a operação." });
  }
});
