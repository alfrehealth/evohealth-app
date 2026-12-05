import { banderasSeguridad, faseDesde, generarPlan, validarRespuestas, type Plan, type Respuestas } from "./engine";
import { codigoAcceso, hashCodigo, idCliente, iguales, firmar } from "./lib/codigos";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  MARCA: string;
  COACH_TOKEN?: string; // acceso de coach (panel y «ver como cliente»)
  CODIGO_SAL?: string; // sal para el hash de los códigos
  PANEL_WEBHOOK_URL?: string; // tu panel recibe cada plan nuevo
  PANEL_WEBHOOK_SECRET?: string;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const error = (msg: string, status = 400) => json({ error: msg }, status);

const TXT: Record<string, string> = {
  perder_grasa: "perder grasa", ganar_musculo: "ganar músculo", recomposicion: "recomposición",
  embarazo_lactancia: "embarazo o lactancia", medicacion: "medicación habitual", diabetes: "diabetes", tiroides: "tiroides",
  tca: "trastorno de la conducta alimentaria", cardiovascular: "enfermedad cardiovascular", hipertension: "hipertensión",
  imc_bajo: "IMC bajo", menor_de_edad: "menor de edad",
};
const txt = (k: string) => TXT[k] || k;

const ID_RE = /^e-[A-Za-z0-9_-]{16,32}$/;
const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIPOS_REGISTRO = new Set(["checkin", "habitos", "serie", "comida"]);

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      // ---- Páginas ----
      if (p.startsWith("/p/") && req.method === "GET") return pagina(env, req, "/app.html");
      if (p === "/coach" || p.startsWith("/coach/")) return pagina(env, req, "/coach.html");

      // ---- API pública: alta desde el onboarding ----
      if (p === "/api/alta" && req.method === "POST") return alta(req, env, ctx);

      // ---- API del cliente ----
      const m = p.match(/^\/api\/p\/([^/]+)(\/[a-z]+)?$/);
      if (m) {
        const id = m[1];
        if (!ID_RE.test(id)) return error("Enlace no válido", 404);
        const acceso = await autorizar(req, env, id);
        if (!acceso) return error("Código incorrecto", 401);
        const accion = m[2] || "";
        if (accion === "" && req.method === "GET") return verPlan(env, ctx, id, acceso);
        if (accion === "/respuestas" && req.method === "GET") return verRespuestas(env, id);
        if (accion === "/respuestas" && req.method === "PUT") {
          if (acceso === "coach-lectura") return error("Vista de coach: solo lectura", 403);
          return cambiarRespuestas(req, env, ctx, id);
        }
        if (accion === "/registro" && req.method === "POST") {
          if (acceso === "coach-lectura") return error("Vista de coach: solo lectura", 403);
          return guardarRegistro(req, env, id);
        }
        return error("No encontrado", 404);
      }

      // ---- API del coach (para tu panel) ----
      if (p.startsWith("/api/coach/")) {
        if (!esCoach(req, env)) return error("No autorizado", 401);
        if (p === "/api/coach/clientes" && req.method === "GET") return listarClientes(env, url);
        const c = p.match(/^\/api\/coach\/clientes\/([^/]+)$/);
        if (c && req.method === "GET") return fichaCliente(env, c[1]);
        if (p === "/api/coach/alertas" && req.method === "GET") return listarAlertas(env);
        return error("No encontrado", 404);
      }

      if (p.startsWith("/api/")) return error("No encontrado", 404);
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(e);
      return error("Algo ha fallado. Inténtalo de nuevo en un momento.", 500);
    }
  },
} satisfies ExportedHandler<Env>;

function pagina(env: Env, req: Request, ruta: string): Promise<Response> {
  const u = new URL(req.url);
  u.pathname = ruta;
  u.search = "";
  return env.ASSETS.fetch(new Request(u.toString(), { headers: req.headers }));
}

function esCoach(req: Request, env: Env): boolean {
  const t = req.headers.get("x-coach") || "";
  return !!env.COACH_TOKEN && t.length > 0 && iguales(t, env.COACH_TOKEN);
}

/** El cliente entra con su código (cabecera x-codigo). El coach entra en solo lectura con su token. */
async function autorizar(req: Request, env: Env, id: string): Promise<"cliente" | "coach-lectura" | null> {
  if (esCoach(req, env)) return "coach-lectura";
  const codigo = (req.headers.get("x-codigo") || "").trim().toUpperCase();
  if (!codigo) return null;
  const fila = await env.DB.prepare("SELECT codigo_hash FROM clientes WHERE id = ? AND estado = 'activo'").bind(id).first<{ codigo_hash: string }>();
  if (!fila) return null;
  const h = await hashCodigo(id, codigo, env.CODIGO_SAL);
  return iguales(h, fila.codigo_hash) ? "cliente" : null;
}

// ---------- Alta ----------

async function alta(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cuerpo = await req.json<{ respuestas?: Respuestas }>().catch(() => ({}) as { respuestas?: Respuestas });
  const r = cuerpo.respuestas;
  if (!r) return error("Faltan las respuestas");
  const errores = validarRespuestas(r);
  if (errores.length) return json({ error: "Revisa tus respuestas", detalles: errores }, 422);

  const id = idCliente();
  const codigo = codigoAcceso();
  const inicio = new Date().toISOString().slice(0, 10);
  const banderas = banderasSeguridad(r);
  const plan = generarPlan(r, { fase: "reset" });

  const stmts = [
    env.DB.prepare("INSERT INTO clientes (id, codigo_hash, nombre, email, sexo, objetivo, inicio, fase, banderas) VALUES (?, ?, ?, ?, ?, ?, ?, 'reset', ?)").bind(
      id,
      await hashCodigo(id, codigo, env.CODIGO_SAL),
      r.nombre.trim().slice(0, 80),
      r.email?.trim().slice(0, 120) || null,
      r.sexo,
      r.objetivo,
      inicio,
      JSON.stringify(banderas),
    ),
    env.DB.prepare("INSERT INTO respuestas (cliente_id, version, datos) VALUES (?, 1, ?)").bind(id, JSON.stringify(r)),
    env.DB.prepare("INSERT INTO planes (cliente_id, version, fase, motivo, datos) VALUES (?, 1, 'reset', 'alta', ?)").bind(id, JSON.stringify(plan)),
  ];
  if (banderas.length) {
    stmts.push(env.DB.prepare("INSERT INTO alertas (cliente_id, tipo, detalle) VALUES (?, 'seguridad', ?)").bind(id, `Ha marcado: ${banderas.map(txt).join(", ")}. Plan en modo conservador.`));
  }
  await env.DB.batch(stmts);
  ctx.waitUntil(avisarPanel(env, { evento: "plan_nuevo", cliente_id: id, nombre: r.nombre, plan, banderas }));
  return json({ id, codigo, url: `/p/${id}` }, 201);
}

// ---------- Plan del cliente ----------

interface FilaCliente {
  id: string;
  nombre: string;
  sexo: string;
  objetivo: string;
  inicio: string;
  fase: string;
  banderas: string;
}

async function verPlan(env: Env, ctx: ExecutionContext, id: string, acceso: string): Promise<Response> {
  const c = await env.DB.prepare("SELECT id, nombre, sexo, objetivo, inicio, fase, banderas FROM clientes WHERE id = ?").bind(id).first<FilaCliente>();
  if (!c) return error("No encontrado", 404);
  let fila = await env.DB.prepare("SELECT version, fase, datos, revisado_coach FROM planes WHERE cliente_id = ? ORDER BY version DESC LIMIT 1").bind(id).first<{ version: number; fase: string; datos: string; revisado_coach: number }>();
  const { fase, semana } = faseDesde(c.inicio);

  // Cambio de fase: el plan se regenera solo (salvo que el coach lo haya retocado a mano).
  if (fila && fila.fase !== fase && !fila.revisado_coach) {
    const r = await ultimasRespuestas(env, id);
    if (r) {
      const plan = generarPlan(r, { fase });
      const version = fila.version + 1;
      await env.DB.batch([
        env.DB.prepare("INSERT OR IGNORE INTO planes (cliente_id, version, fase, motivo, datos) VALUES (?, ?, ?, 'cambio_fase', ?)").bind(id, version, fase, JSON.stringify(plan)),
        env.DB.prepare("UPDATE clientes SET fase = ?, actualizado = datetime('now') WHERE id = ?").bind(fase, id),
      ]);
      ctx.waitUntil(avisarPanel(env, { evento: "cambio_fase", cliente_id: id, nombre: c.nombre, plan }));
      fila = { version, fase, datos: JSON.stringify(plan), revisado_coach: 0 };
    }
  }
  if (!fila) return error("Plan no encontrado", 404);

  const desde = new Date(Date.now() - 35 * 864e5).toISOString().slice(0, 10);
  const { results } = await env.DB.prepare("SELECT fecha, tipo, clave, datos FROM registros WHERE cliente_id = ? AND fecha >= ? ORDER BY fecha DESC").bind(id, desde).all<{ fecha: string; tipo: string; clave: string; datos: string }>();
  return json({
    cliente: { id: c.id, nombre: c.nombre, sexo: c.sexo, inicio: c.inicio, semana, fase },
    plan: JSON.parse(fila.datos) as Plan,
    plan_version: fila.version,
    revisado_coach: !!fila.revisado_coach,
    registros: results.map((x) => ({ ...x, datos: JSON.parse(x.datos) })),
    modo: acceso,
  });
}

async function ultimasRespuestas(env: Env, id: string): Promise<Respuestas | null> {
  const f = await env.DB.prepare("SELECT datos FROM respuestas WHERE cliente_id = ? ORDER BY version DESC LIMIT 1").bind(id).first<{ datos: string }>();
  return f ? (JSON.parse(f.datos) as Respuestas) : null;
}

async function verRespuestas(env: Env, id: string): Promise<Response> {
  const r = await ultimasRespuestas(env, id);
  return r ? json({ respuestas: r }) : error("No encontrado", 404);
}

async function cambiarRespuestas(req: Request, env: Env, ctx: ExecutionContext, id: string): Promise<Response> {
  const cuerpo = await req.json<{ respuestas?: Respuestas }>().catch(() => ({}) as { respuestas?: Respuestas });
  const r = cuerpo.respuestas;
  if (!r) return error("Faltan las respuestas");
  const errores = validarRespuestas(r);
  if (errores.length) return json({ error: "Revisa tus respuestas", detalles: errores }, 422);
  const c = await env.DB.prepare("SELECT inicio, objetivo, nombre FROM clientes WHERE id = ?").bind(id).first<{ inicio: string; objetivo: string; nombre: string }>();
  if (!c) return error("No encontrado", 404);
  const v = await env.DB.prepare("SELECT COALESCE(MAX(version), 0) AS v FROM respuestas WHERE cliente_id = ?").bind(id).first<{ v: number }>();
  const vp = await env.DB.prepare("SELECT COALESCE(MAX(version), 0) AS v FROM planes WHERE cliente_id = ?").bind(id).first<{ v: number }>();
  const { fase } = faseDesde(c.inicio);
  const plan = generarPlan(r, { fase });
  const banderas = banderasSeguridad(r);
  const stmts = [
    env.DB.prepare("INSERT INTO respuestas (cliente_id, version, datos) VALUES (?, ?, ?)").bind(id, (v?.v || 0) + 1, JSON.stringify(r)),
    env.DB.prepare("INSERT INTO planes (cliente_id, version, fase, motivo, datos) VALUES (?, ?, ?, 'cambio_respuestas', ?)").bind(id, (vp?.v || 0) + 1, fase, JSON.stringify(plan)),
    env.DB.prepare("UPDATE clientes SET nombre = ?, objetivo = ?, banderas = ?, fase = ?, actualizado = datetime('now') WHERE id = ?").bind(r.nombre.trim().slice(0, 80), r.objetivo, JSON.stringify(banderas), fase, id),
  ];
  if (c.objetivo !== r.objetivo) stmts.push(env.DB.prepare("INSERT INTO alertas (cliente_id, tipo, detalle) VALUES (?, 'cambio_objetivo', ?)").bind(id, `Ha cambiado su objetivo: ${txt(c.objetivo)} → ${txt(r.objetivo)}`));
  if (banderas.length) stmts.push(env.DB.prepare("INSERT INTO alertas (cliente_id, tipo, detalle) VALUES (?, 'seguridad', ?)").bind(id, `Ha marcado: ${banderas.map(txt).join(", ")}.`));
  await env.DB.batch(stmts);
  ctx.waitUntil(avisarPanel(env, { evento: "plan_actualizado", cliente_id: id, nombre: r.nombre, plan, banderas }));
  return json({ ok: true, plan });
}

async function guardarRegistro(req: Request, env: Env, id: string): Promise<Response> {
  const b = await req.json<{ fecha?: string; tipo?: string; clave?: string; datos?: unknown }>().catch(() => ({}) as Record<string, never>);
  if (!b.fecha || !FECHA_RE.test(b.fecha)) return error("Fecha no válida");
  if (!b.tipo || !TIPOS_REGISTRO.has(b.tipo)) return error("Tipo no válido");
  const datos = JSON.stringify(b.datos ?? {});
  if (datos.length > 8000) return error("Demasiados datos");
  await env.DB.prepare(
    "INSERT INTO registros (cliente_id, fecha, tipo, clave, datos) VALUES (?, ?, ?, ?, ?) ON CONFLICT (cliente_id, fecha, tipo, clave) DO UPDATE SET datos = excluded.datos, actualizado = datetime('now')",
  )
    .bind(id, b.fecha, b.tipo, String(b.clave || "").slice(0, 120), datos)
    .run();
  return json({ ok: true });
}

// ---------- Coach ----------

async function listarClientes(env: Env, url: URL): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.nombre, c.email, c.sexo, c.objetivo, c.inicio, c.fase, c.banderas, c.estado, c.creado,
            p.datos AS plan, p.version AS plan_version,
            (SELECT MAX(fecha) FROM registros r WHERE r.cliente_id = c.id) AS ultimo_registro
       FROM clientes c
       LEFT JOIN planes p ON p.cliente_id = c.id AND p.version = (SELECT MAX(version) FROM planes WHERE cliente_id = c.id)
      ORDER BY c.creado DESC LIMIT 500`,
  ).all<Record<string, string>>();
  const base = `${url.protocol}//${url.host}`;
  return json({
    clientes: results.map((c) => {
      const plan = c.plan ? (JSON.parse(c.plan) as Plan) : null;
      return {
        id: c.id,
        nombre: c.nombre,
        email: c.email,
        sexo: c.sexo,
        objetivo: c.objetivo,
        inicio: c.inicio,
        fase: faseDesde(c.inicio).fase,
        semana: faseDesde(c.inicio).semana,
        banderas: JSON.parse(c.banderas || "[]"),
        estado: c.estado,
        ultimo_registro: c.ultimo_registro,
        plan_version: c.plan_version,
        resumen: plan?.resumen ?? null,
        modo_conservador: plan?.modo_conservador ?? false,
        url_cliente: `${base}/p/${c.id}`,
        // El panel abre esto con el token de coach: ve la app exactamente como el cliente, en solo lectura.
        url_ver_como_cliente: `${base}/p/${c.id}#coach`,
      };
    }),
  });
}

async function fichaCliente(env: Env, id: string): Promise<Response> {
  if (!ID_RE.test(id)) return error("No encontrado", 404);
  const c = await env.DB.prepare("SELECT id, nombre, email, sexo, objetivo, inicio, fase, banderas, estado, creado FROM clientes WHERE id = ?").bind(id).first<Record<string, string>>();
  if (!c) return error("No encontrado", 404);
  const r = await ultimasRespuestas(env, id);
  const { results: planes } = await env.DB.prepare("SELECT version, fase, motivo, revisado_coach, creado FROM planes WHERE cliente_id = ? ORDER BY version DESC").bind(id).all();
  const plan = await env.DB.prepare("SELECT datos FROM planes WHERE cliente_id = ? ORDER BY version DESC LIMIT 1").bind(id).first<{ datos: string }>();
  const { results: alertas } = await env.DB.prepare("SELECT tipo, detalle, leida, creado FROM alertas WHERE cliente_id = ? ORDER BY creado DESC LIMIT 50").bind(id).all();
  return json({ cliente: { ...c, banderas: JSON.parse(c.banderas || "[]") }, respuestas: r, plan: plan ? JSON.parse(plan.datos) : null, historial_planes: planes, alertas });
}

async function listarAlertas(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT a.id, a.cliente_id, c.nombre, a.tipo, a.detalle, a.creado FROM alertas a JOIN clientes c ON c.id = a.cliente_id WHERE a.leida = 0 ORDER BY a.creado DESC LIMIT 200",
  ).all();
  return json({ alertas: results });
}

/** Envía el plan a tu panel (si PANEL_WEBHOOK_URL está configurado). Firma HMAC-SHA256 en «x-evohealth-firma». */
async function avisarPanel(env: Env, datos: Record<string, unknown>): Promise<void> {
  if (!env.PANEL_WEBHOOK_URL) return;
  const cuerpo = JSON.stringify({ ...datos, enviado: new Date().toISOString() });
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (env.PANEL_WEBHOOK_SECRET) headers["x-evohealth-firma"] = await firmar(cuerpo, env.PANEL_WEBHOOK_SECRET);
  try {
    await fetch(env.PANEL_WEBHOOK_URL, { method: "POST", headers, body: cuerpo });
  } catch (e) {
    console.error("webhook panel", e);
  }
}
