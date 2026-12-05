// App del cliente: /p/<id>. Con «#coach» la abre el coach en solo lectura (vista «como el cliente»).
import { $, $$, esc, hoyISO, toast, accesos } from "/js/comun.js";

const id = location.pathname.split("/")[2];
const modoCoach = location.hash === "#coach";
const app = $("#app");
let D = null; // datos del servidor
let tab = sessionStorage.getItem("evo_tab") || "hoy";

const FASES = { reset: "Reset", adherencia: "Adherencia", asentamiento: "Asentamiento", estilo_de_vida: "Estilo de vida" };
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const diaHoy = () => (new Date().getDay() + 6) % 7; // 0 = lunes

function cabeceras() {
  return modoCoach ? { "x-coach": localStorage.getItem("evo_coach") || "" } : { "x-codigo": accesos.get(id) || "" };
}

async function cargar() {
  const res = await fetch(`/api/p/${id}`, { headers: cabeceras() });
  if (res.status === 401) return pedirAcceso();
  if (!res.ok) {
    app.innerHTML = `<section class="centro"><h2>No encontramos este plan</h2><p class="sub">Revisa el enlace.</p></section>`;
    return;
  }
  D = await res.json();
  if (!modoCoach) accesos.marcarUltimo(id);
  pintar();
}

function pedirAcceso() {
  const coach = modoCoach;
  app.innerHTML = `
    <header class="top"><img class="logo" src="/marca/logo.svg" alt="EvoHealth"></header>
    <section class="centro">
      <h2>${coach ? "Acceso de coach" : "Introduce tu código"}</h2>
      <p class="sub">${coach ? "Tu token de coach (solo se guarda en este navegador)." : "Lo recibiste al crear tu plan. Formato XXXX-XXXX."}</p>
      <input id="cod" type="${coach ? "password" : "text"}" autocomplete="off" autocapitalize="characters" placeholder="${coach ? "Token" : "XXXX-XXXX"}">
      <button class="btn full" id="entrar" style="margin-top:14px">Entrar</button>
    </section>`;
  const entrar = () => {
    const v = $("#cod").value.trim();
    if (!v) return;
    if (coach) localStorage.setItem("evo_coach", v);
    else accesos.set(id, v.toUpperCase());
    cargar();
  };
  $("#entrar").addEventListener("click", entrar);
  $("#cod").addEventListener("keydown", (e) => e.key === "Enter" && entrar());
}

// ---------- Registros ----------
const reg = (fecha, tipo, clave = "") => D.registros.find((r) => r.fecha === fecha && r.tipo === tipo && r.clave === clave)?.datos;
async function guardar(tipo, clave, datos, fecha = hoyISO()) {
  if (modoCoach) return toast("Vista de coach: solo lectura");
  const i = D.registros.findIndex((r) => r.fecha === fecha && r.tipo === tipo && r.clave === clave);
  if (i >= 0) D.registros[i].datos = datos;
  else D.registros.unshift({ fecha, tipo, clave, datos });
  const res = await fetch(`/api/p/${id}/registro`, { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify({ fecha, tipo, clave, datos }) });
  if (!res.ok) toast("No se ha guardado. Revisa tu conexión.");
}

// ---------- Pintado ----------
function pintar() {
  const P = D.plan;
  const tabs = [
    ["hoy", "🏠", "Hoy"],
    ["comida", "🥩", "Comida"],
    ["entreno", "🏋️", "Entreno"],
    ["bio", "🧬", "Biohacking"],
    ["horm", "⚖️", "Hormonal"],
  ];
  const vistas = { hoy, comida, entreno, bio, horm, perfil };
  app.innerHTML = `
    ${modoCoach ? `<div class="coach-banda">Vista de coach · así ve ${esc(D.cliente.nombre)} su app · solo lectura</div>` : ""}
    <div class="wrap">
      <header class="top">
        <img class="logo" src="/marca/logo.svg" alt="EvoHealth">
        <button class="chip" id="ir-perfil">${esc(D.cliente.nombre.split(" ")[0])} · Perfil</button>
      </header>
      ${P.avisos.map((a) => `<div class="card aviso">⚠️ ${esc(a)}</div>`).join("")}
      <div id="vista">${(vistas[tab] || hoy)(P)}</div>
    </div>
    <nav class="tabs"><div class="in">${tabs.map(([k, i, t]) => `<button data-tab="${k}" class="${tab === k ? "on" : ""}"><span class="ico">${i}</span>${t}</button>`).join("")}</div></nav>`;
  $$("[data-tab]").forEach((b) => b.addEventListener("click", () => irA(b.dataset.tab)));
  $("#ir-perfil").addEventListener("click", () => irA("perfil"));
  enlazar();
  if (modoCoach) $$("#vista input, #vista textarea").forEach((x) => (x.disabled = true));
}
function irA(t) {
  tab = t;
  sessionStorage.setItem("evo_tab", t);
  pintar();
  window.scrollTo(0, 0);
}

function sesionDeHoy(P) {
  const id = P.entrenamiento.semana[diaHoy()]?.sesion;
  return id ? P.entrenamiento.sesiones.find((s) => s.id === id) : null;
}

function hoy(P) {
  const r = P.resumen;
  const ses = sesionDeHoy(P);
  const hechos = reg(hoyISO(), "habitos") || {};
  const ck = reg(hoyISO(), "checkin") || {};
  const fase = FASES[D.cliente.fase] || D.cliente.fase;
  return `
    <section class="card hero">
      <p class="eyebrow">Semana ${D.cliente.semana} · Fase ${esc(fase)}</p>
      <h1>${esc(r.saludo)}</h1>
      <p class="sub">${esc(r.objetivo_texto)}</p>
      <div class="kpis">
        <div class="kpi"><b>${r.kcal}</b><span>kcal/día</span></div>
        <div class="kpi"><b>${r.proteina_g} g</b><span>proteína</span></div>
        <div class="kpi"><b>${(r.pasos_meta / 1000).toLocaleString("es-ES")}k</b><span>pasos</span></div>
      </div>
    </section>
    <section class="card">
      <p class="eyebrow">Tus 3 claves (el 20 % que da el 80 %)</p>
      <ol class="num">${r.claves.map((c) => `<li>${esc(c)}</li>`).join("")}</ol>
    </section>
    <section class="card">
      <p class="eyebrow">Hoy · ${DIAS[diaHoy()]}</p>
      ${ses ? `<h3>🏋️ ${esc(ses.nombre)}</h3><p class="sub">${esc(ses.enfoque)} · ${ses.duracion_min} min</p><button class="btn sec" data-ir="entreno">Ver sesión</button>` : `<h3>Descanso activo</h3><p class="sub">Camina, muévete y llega a tus pasos.</p>`}
      <ul class="lista" style="margin-top:12px">${P.alimentacion.comidas.map((c) => `<li class="macro"><span><b style="color:var(--ink)">${esc(c.hora)}</b> · ${esc(c.nombre)}</span><span>${c.macros.proteina_g} g prot.</span></li>`).join("")}</ul>
    </section>
    <section class="card">
      <p class="eyebrow">Tus hábitos de hoy</p>
      ${P.biohacking.top3.map((h) => `<label class="check"><input type="checkbox" data-habito="${esc(h.id)}" ${hechos[h.id] ? "checked" : ""}><span><b>${esc(h.titulo)}</b><br><span class="sub">${esc(h.como)}</span></span></label>`).join("")}
    </section>
    <section class="card">
      <p class="eyebrow">Check-in rápido</p>
      <div class="fila">
        <label class="campo" style="flex:1"><span>Peso (kg)</span><input type="number" inputmode="decimal" step="0.1" id="ck-peso" value="${ck.peso ?? ""}"></label>
        <label class="campo" style="flex:1"><span>Sueño (h)</span><input type="number" inputmode="decimal" step="0.5" id="ck-sueno" value="${ck.sueno ?? ""}"></label>
      </div>
      <span class="sub">Energía hoy</span>
      <div class="escala" id="ck-energia">${[1, 2, 3, 4, 5].map((n) => `<button class="${ck.energia === n ? "on" : ""}" data-n="${n}">${n}</button>`).join("")}</div>
      <button class="btn full" id="ck-guardar" style="margin-top:14px">Guardar check-in</button>
    </section>`;
}

function comida(P) {
  const A = P.alimentacion;
  return `
    <section class="card hero">
      <p class="eyebrow">Alimentación · Fase ${esc(FASES[P.fase] || P.fase)}</p>
      <h2>${A.macros.kcal} kcal al día</h2>
      <div class="kpis">
        <div class="kpi"><b>${A.macros.proteina_g} g</b><span>proteína</span></div>
        <div class="kpi"><b>${A.macros.grasa_g} g</b><span>grasa</span></div>
        <div class="kpi"><b>${A.macros.carbohidrato_g} g</b><span>hidratos</span></div>
      </div>
      <p class="sub" style="margin-top:12px">Ventana de comidas: ${esc(A.ventana)}</p>
    </section>
    ${A.comidas.map((c) => `
      <section class="card">
        <p class="eyebrow">${esc(c.hora)}</p>
        <h3>${esc(c.nombre)}</h3>
        <p class="macro"><span>${c.macros.kcal} kcal</span><span>P ${c.macros.proteina_g} · G ${c.macros.grasa_g} · H ${c.macros.carbohidrato_g}</span></p>
        <p class="tiny">Elige una opción. Todas cuadran con tu objetivo.</p>
        ${c.opciones.map((o, k) => `<details ${k === 0 ? "open" : ""}><summary>${esc(o.nombre)}</summary><ul class="lista">${o.ingredientes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p class="tiny">≈ ${o.proteina_g} g de proteína</p></details>`).join("")}
      </section>`).join("")}
    <section class="card"><p class="eyebrow">Reglas de oro</p><ol class="num">${A.reglas.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></section>
    <section class="card"><p class="eyebrow">Fuera de tu cocina</p><ul class="lista">${A.evitar.map((x) => `<li>❌ ${esc(x)}</li>`).join("")}</ul></section>
    <section class="card"><p class="eyebrow">Lista de la compra</p>${A.lista_compra.map((g) => `<details><summary>${esc(g.grupo)}</summary><ul class="lista">${g.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`).join("")}</section>`;
}

let sesionAbierta = null;
function entreno(P) {
  const E = P.entrenamiento;
  const hoyS = sesionDeHoy(P);
  const abierta = E.sesiones.find((s) => s.id === sesionAbierta) || hoyS || E.sesiones[0];
  return `
    <section class="card hero">
      <p class="eyebrow">Entrenamiento</p>
      <h2>${esc(E.split)}</h2>
      <p class="sub">${E.dias} días · meta ${E.pasos_meta.toLocaleString("es-ES")} pasos/día</p>
      <div class="semana">${E.semana.map((d, i) => `<div class="${d.sesion ? "ent" : ""} ${i === diaHoy() ? "hoy" : ""}">${d.dia.slice(0, 2)}${d.sesion ? `<br>${esc(E.sesiones.find((s) => s.id === d.sesion)?.nombre.split(" ")[0] || "")}` : ""}</div>`).join("")}</div>
    </section>
    <div class="chips">${E.sesiones.map((s) => `<button class="chip ${s.id === abierta.id ? "on" : ""}" data-sesion="${s.id}">${esc(s.nombre)}</button>`).join("")}</div>
    <section class="card">
      <h3>${esc(abierta.nombre)}</h3>
      <p class="sub">${esc(abierta.enfoque)} · ${abierta.duracion_min} min</p>
      <p class="tiny">Calentamiento: ${abierta.calentamiento.map(esc).join(" · ")}</p>
      ${abierta.ejercicios.map((e) => ejercicio(abierta, e)).join("")}
      ${abierta.final ? `<p style="margin-top:12px"><b>⚡ ${esc(abierta.final)}</b></p>` : ""}
    </section>
    <section class="card"><p class="eyebrow">Cómo progresar</p><ol class="num">${E.progresion.map((x) => `<li>${esc(x)}</li>`).join("")}</ol><p class="sub">${esc(E.cardio)}</p></section>`;
}

function ejercicio(s, e) {
  const clave = `${s.id}:${e.id}`;
  const hecho = reg(hoyISO(), "serie", clave)?.series || [];
  const previo = D.registros.find((r) => r.tipo === "serie" && r.clave === clave && r.fecha !== hoyISO());
  return `
    <div class="ej">
      <b>${esc(e.nombre)}</b>
      <div class="macro"><span class="dosis" style="color:var(--ink)">${e.series} × ${esc(e.reps)}</span><span>RIR ${esc(e.rir)} · descanso ${Math.round(e.descanso_s / 60 * 10) / 10} min</span></div>
      ${previo ? `<p class="tiny">Última vez (${esc(previo.fecha)}): ${previo.datos.series.filter((x) => x.kg || x.reps).map((x) => `${x.kg || "–"} kg × ${x.reps || "–"}`).join(" · ")}</p>` : ""}
      <details><summary>Técnica${e.video ? " y vídeo" : ""}</summary>
        ${e.video ? `<p><a href="${esc(e.video)}" target="_blank" rel="noopener">▶ Ver vídeo</a></p>` : ""}
        <ol class="num">${e.tecnica.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
      </details>
      <div class="series" data-clave="${esc(clave)}">
        ${Array.from({ length: e.series }, (_, k) => `<span class="tiny">Serie ${k + 1}</span><input type="number" inputmode="decimal" step="0.5" placeholder="kg" data-s="${k}" data-c="kg" value="${hecho[k]?.kg ?? ""}"><input type="number" inputmode="numeric" placeholder="reps" data-s="${k}" data-c="reps" value="${hecho[k]?.reps ?? ""}">`).join("")}
      </div>
    </div>`;
}

function bio(P) {
  const B = P.biohacking;
  const hechos = reg(hoyISO(), "habitos") || {};
  return `
    <section class="card hero"><p class="eyebrow">Biohacking</p><h2>Tus 3 palancas de más impacto</h2><p class="sub">Elegidas según tus respuestas. Domina estas antes de añadir nada más.</p></section>
    <section class="card">${B.top3.map((h, i) => `<label class="check"><input type="checkbox" data-habito="${esc(h.id)}" ${hechos[h.id] ? "checked" : ""}><span><span class="eyebrow">#${i + 1} · ${esc(h.pilar)}</span><br><b>${esc(h.titulo)}</b><br>${esc(h.como)}<br><span class="tiny">Por qué: ${esc(h.porque)}</span></span></label>`).join("")}</section>
    <section class="card"><p class="eyebrow">Rutina de mañana</p><ol class="num">${B.rutina_manana.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></section>
    <section class="card"><p class="eyebrow">Rutina de noche</p><ol class="num">${B.rutina_noche.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></section>
    <section class="card"><p class="eyebrow">Biblioteca de hábitos</p>${B.todos.slice(3).map((h) => `<details><summary>${esc(h.titulo)}</summary><p>${esc(h.como)}</p><p class="tiny">${esc(h.porque)}</p></details>`).join("")}</section>`;
}

function horm(P) {
  const H = P.hormonal;
  return `
    <section class="card hero">
      <p class="eyebrow">Plan hormonal · ${esc(D.cliente.sexo === "hombre" ? "Hombre" : "Mujer")}</p>
      <div class="fila" style="margin-top:8px">
        ${H.puntuacion !== undefined ? `<div class="anillo" style="--p:${H.puntuacion}"><b>${H.puntuacion}</b></div>` : ""}
        <p style="margin:0">${esc(H.perfil)}</p>
      </div>
      ${H.puntuacion !== undefined ? `<p class="tiny" style="color:inherit;opacity:.7">Puntuación de tu salud hormonal percibida (0-100), según tus respuestas.</p>` : ""}
    </section>
    ${H.palancas.map((p, i) => `<section class="card"><p class="eyebrow">Palanca ${i + 1}</p><h3>${esc(p.titulo)}</h3><ul class="lista">${p.acciones.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>`).join("")}
    ${H.ciclo ? `<section class="card"><p class="eyebrow">Tu plan según tu ciclo</p><table class="t"><tr><th>Fase</th><th>Comer</th><th>Entrenar</th></tr>${H.ciclo.map((c) => `<tr><td><b>${esc(c.fase)}</b><br><span class="tiny">${esc(c.dias)}</span></td><td>${esc(c.comer)}</td><td>${esc(c.entrenar)}</td></tr>`).join("")}</table></section>` : ""}
    <section class="card"><p class="eyebrow">Qué vigilar</p><ul class="lista">${H.vigilar.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>
    <section class="card"><p class="eyebrow">Analítica de referencia</p><p class="sub">Si vas a hacerte una analítica, pide a tu médico que valore estos marcadores:</p><div class="chips">${H.analiticas_recomendadas.map((x) => `<span class="chip">${esc(x)}</span>`).join("")}</div></section>
    <section class="card aviso"><p class="tiny" style="color:var(--ink)">${esc(H.aviso)}</p></section>`;
}

function perfil() {
  const codigo = accesos.get(id);
  return `
    <section class="card"><p class="eyebrow">Tu perfil</p><h2>${esc(D.cliente.nombre)}</h2><p class="sub">Empezaste el ${esc(new Date(D.cliente.inicio).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }))} · semana ${D.cliente.semana}</p></section>
    <section class="card">
      <p class="eyebrow">Tu acceso</p>
      <p class="tiny">Enlace</p><p style="word-break:break-all"><b>${esc(location.origin + "/p/" + id)}</b></p>
      ${!modoCoach && codigo ? `<p class="tiny">Código</p><p><b>${esc(codigo)}</b></p>` : ""}
    </section>
    <section class="card">
      <p class="eyebrow">¿Ha cambiado algo?</p>
      <p class="sub">Si cambias tu objetivo, tus comidas, tus días de entreno o tu situación, tu plan se rehace al momento.</p>
      ${modoCoach ? "" : `<a class="btn full" href="/empezar?editar=${esc(id)}">Editar mis respuestas</a>`}
    </section>
    <section class="card"><p class="eyebrow">Tus fases</p>
      <ul class="lista">${Object.entries(FASES).map(([k, v]) => `<li>${k === D.cliente.fase ? "▶ " : ""}<b>${esc(v)}</b> <span class="tiny">${{ reset: "semanas 1-2", adherencia: "semanas 3-6", asentamiento: "semanas 7-9", estilo_de_vida: "semana 10 en adelante" }[k]}</span></li>`).join("")}</ul>
      <p class="tiny">Tu plan se ajusta solo al cambiar de fase.</p>
    </section>`;
}

function enlazar() {
  $$("[data-ir]").forEach((b) => b.addEventListener("click", () => irA(b.dataset.ir)));
  $$("[data-sesion]").forEach((b) => b.addEventListener("click", () => {
    sesionAbierta = b.dataset.sesion;
    pintar();
  }));
  $$("[data-habito]").forEach((c) => c.addEventListener("change", () => {
    const actual = { ...(reg(hoyISO(), "habitos") || {}) };
    actual[c.dataset.habito] = c.checked;
    guardar("habitos", "", actual);
  }));
  $$(".series").forEach((caja) => caja.addEventListener("change", () => {
    const series = [];
    $$("input", caja).forEach((inp) => {
      const k = Number(inp.dataset.s);
      series[k] = series[k] || {};
      if (inp.value !== "") series[k][inp.dataset.c] = Number(inp.value);
    });
    guardar("serie", caja.dataset.clave, { series });
  }));
  const energia = $("#ck-energia");
  if (energia) {
    let n = (reg(hoyISO(), "checkin") || {}).energia;
    energia.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-n]");
      if (!b) return;
      n = Number(b.dataset.n);
      $$("button", energia).forEach((x) => x.classList.toggle("on", x === b));
    });
    $("#ck-guardar").addEventListener("click", async () => {
      const peso = $("#ck-peso").value, sueno = $("#ck-sueno").value;
      await guardar("checkin", "", { peso: peso ? Number(peso) : undefined, sueno: sueno ? Number(sueno) : undefined, energia: n });
      toast("Check-in guardado");
    });
  }
}

cargar();
