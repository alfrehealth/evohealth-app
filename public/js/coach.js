// Vista mínima de coach: lista de clientes con su plan y botón «Ver como cliente».
// No sustituye a tu panel: es la referencia de lo que tu panel puede leer de /api/coach/*.
import { $, $$, esc } from "/js/comun.js";

const app = $("#app");
const OBJ = { perder_grasa: "Perder grasa", ganar_musculo: "Ganar músculo", recomposicion: "Recomposición" };
const FASES = { reset: "Reset", adherencia: "Adherencia", asentamiento: "Asentamiento", estilo_de_vida: "Estilo de vida" };
const token = () => localStorage.getItem("evo_coach") || "";

async function api(ruta) {
  const r = await fetch(ruta, { headers: { "x-coach": token() } });
  if (r.status === 401) throw new Error("401");
  return r.json();
}

function login() {
  app.innerHTML = `<header class="top"><img class="logo" src="/marca/logo.svg" alt="EvoHealth"></header>
    <section class="centro" style="max-width:420px"><h2>Acceso de coach</h2><input id="t" type="password" placeholder="Token de coach"><button class="btn full" id="ok" style="margin-top:12px">Entrar</button></section>`;
  $("#ok").addEventListener("click", () => {
    localStorage.setItem("evo_coach", $("#t").value.trim());
    iniciar();
  });
}

async function iniciar() {
  try {
    const [{ clientes }, { alertas }] = await Promise.all([api("/api/coach/clientes"), api("/api/coach/alertas")]);
    app.innerHTML = `
      <header class="top"><img class="logo" src="/marca/logo.svg" alt="EvoHealth"><span class="tiny">${clientes.length} clientes</span></header>
      ${alertas.length ? `<section class="card aviso"><p class="eyebrow">Alertas</p><ul class="lista">${alertas.map((a) => `<li><b>${esc(a.nombre)}</b> · ${esc(a.detalle)} <span class="tiny">${esc(a.creado)}</span></li>`).join("")}</ul></section>` : ""}
      <div class="grid">${clientes.map((c) => `
        <article class="card">
          <p class="eyebrow">${esc(FASES[c.fase] || c.fase)} · semana ${c.semana}</p>
          <h3>${esc(c.nombre)} ${c.modo_conservador ? "⚠️" : ""}</h3>
          <p class="sub">${esc(c.sexo)} · ${esc(OBJ[c.objetivo] || c.objetivo)}</p>
          ${c.resumen ? `<p class="tiny">${c.resumen.kcal} kcal · ${c.resumen.proteina_g} g prot. · ${c.resumen.comidas} comidas · ${c.resumen.dias_entreno} días</p>` : ""}
          <p class="tiny">Último registro: ${esc(c.ultimo_registro || "—")}</p>
          <a class="btn sec full" href="/p/${esc(c.id)}#coach" target="_blank" rel="noopener">Ver como cliente</a>
        </article>`).join("")}</div>`;
  } catch (e) {
    if (e.message === "401") return login();
    app.innerHTML = `<p>Error: ${esc(e.message)}</p>`;
  }
}
token() ? iniciar() : login();
