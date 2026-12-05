// Onboarding de EvoHealth: una pregunta por pantalla. Al terminar crea la cuenta y el plan al momento.
import { $, esc, accesos, toast } from "/js/comun.js";

const B = { base: "Sobre ti", obj: "Tu objetivo", comida: "Alimentación", entreno: "Entrenamiento", vida: "Estilo de vida", horm: "Tu salud hormonal", seg: "Tu seguridad" };

const PREGUNTAS = [
  // 1 · Datos base
  { id: "nombre", b: B.base, tipo: "texto", t: "¿Cómo te llamas?", ph: "Tu nombre" },
  { id: "email", b: B.base, tipo: "email", t: "¿Tu email?", d: "Para enviarte novedades de tu plan. Opcional.", opcional: true, ph: "tu@email.com" },
  { id: "sexo", b: B.base, tipo: "opciones", t: "Sexo", d: "Cambia tu alimentación, tu entreno y tu plan hormonal.", ops: [{ v: "hombre", t: "Hombre" }, { v: "mujer", t: "Mujer" }] },
  { id: "edad", b: B.base, tipo: "numero", t: "¿Qué edad tienes?", min: 14, max: 95, unidad: "años" },
  { id: "altura_cm", b: B.base, tipo: "numero", t: "¿Cuánto mides?", min: 120, max: 230, unidad: "cm" },
  { id: "peso_kg", b: B.base, tipo: "numero", t: "¿Cuánto pesas ahora?", min: 35, max: 300, unidad: "kg", paso: 0.1 },
  { id: "cintura_cm", b: B.base, tipo: "numero", t: "Perímetro de cintura", d: "A la altura del ombligo. Opcional, pero es la mejor medida de tu progreso.", min: 40, max: 200, unidad: "cm", opcional: true },
  // 2 · Objetivo
  { id: "objetivo", b: B.obj, tipo: "opciones", t: "¿Cuál es tu objetivo principal?", ops: [
    { v: "perder_grasa", t: "Perder grasa", d: "Bajar grasa manteniendo el músculo" },
    { v: "ganar_musculo", t: "Ganar músculo", d: "Construir músculo con la mínima grasa" },
    { v: "recomposicion", t: "Recomposición corporal", d: "Perder grasa y ganar músculo a la vez" },
  ] },
  { id: "peso_objetivo_kg", b: B.obj, tipo: "numero", t: "¿Tienes un peso objetivo?", d: "Opcional.", min: 35, max: 300, unidad: "kg", paso: 0.1, opcional: true },
  { id: "plazo_semanas", b: B.obj, tipo: "opciones", t: "¿En qué plazo te gustaría verlo?", ops: [{ v: 8, t: "8 semanas" }, { v: 12, t: "12 semanas", d: "Lo más habitual" }, { v: 16, t: "16 semanas o más" }] },
  // 3 · Alimentación
  { id: "comidas", b: B.comida, tipo: "opciones", t: "¿Cuántas comidas al día quieres hacer?", ops: [
    { v: 3, t: "3 comidas", d: "Desayuno, comida y cena" },
    { v: 2, t: "2 comidas", d: "Primera comida a media mañana y cena" },
    { v: 1, t: "1 comida", d: "Solo si ya tienes experiencia comiendo así" },
  ] },
  { id: "hora_despertar", b: B.comida, tipo: "hora", t: "¿A qué hora te despiertas normalmente?", def: "07:00" },
  { id: "hora_dormir", b: B.comida, tipo: "hora", t: "¿Y a qué hora te acuestas?", def: "23:00" },
  { id: "alergias", b: B.comida, tipo: "multi", t: "¿Alergias o intolerancias?", ninguno: "ninguna", ops: [
    { v: "ninguna", t: "Ninguna" }, { v: "lactosa", t: "Lactosa" }, { v: "gluten", t: "Gluten" }, { v: "huevo", t: "Huevo" },
    { v: "pescado", t: "Pescado" }, { v: "marisco", t: "Marisco" }, { v: "frutos_secos", t: "Frutos secos" },
  ] },
  { id: "no_come", b: B.comida, tipo: "area", t: "¿Hay algo que no comas?", d: "Sepáralo con comas. Ej.: hígado, cordero. Opcional.", opcional: true },
  { id: "tiempo_cocina", b: B.comida, tipo: "opciones", t: "¿Cuánto tiempo tienes para cocinar?", ops: [{ v: "poco", t: "Poco", d: "Platos de 15 minutos" }, { v: "medio", t: "Normal" }, { v: "mucho", t: "Me gusta cocinar" }] },
  // 4 · Entrenamiento
  { id: "nivel", b: B.entreno, tipo: "opciones", t: "¿Cuál es tu nivel entrenando fuerza?", ops: [
    { v: "principiante", t: "Principiante", d: "Menos de 6 meses entrenando con constancia" },
    { v: "intermedio", t: "Intermedio", d: "6 meses a 2 años" },
    { v: "avanzado", t: "Avanzado", d: "Más de 2 años con técnica sólida" },
  ] },
  { id: "dias_entreno", b: B.entreno, tipo: "opciones", t: "¿Cuántos días a la semana puedes entrenar?", ops: [
    { v: 3, t: "3 días" }, { v: 4, t: "4 días", d: "Lo recomendado por el Método" }, { v: 5, t: "5 días", d: "Para intermedios y avanzados" },
  ], bloqueadas: (a) => (a.nivel === "principiante" ? [5] : []) },
  { id: "lugar", b: B.entreno, tipo: "opciones", t: "¿Dónde vas a entrenar?", ops: [
    { v: "gimnasio", t: "Gimnasio completo" }, { v: "casa_material", t: "En casa con material", d: "Mancuernas, gomas, barra de dominadas…" }, { v: "sin_material", t: "Sin material", d: "Peso corporal (y unas gomas)" },
  ] },
  { id: "lesiones", b: B.entreno, tipo: "area", t: "¿Lesiones o molestias?", d: "Ej.: rodilla operada, dolor lumbar. Opcional.", opcional: true },
  { id: "pasos", b: B.entreno, tipo: "opciones", t: "¿Cuántos pasos das al día?", ops: [{ v: "<5k", t: "Menos de 5.000" }, { v: "5-8k", t: "5.000 – 8.000" }, { v: "8-12k", t: "8.000 – 12.000" }, { v: ">12k", t: "Más de 12.000" }] },
  // 5 · Estilo de vida
  { id: "sueno_horas", b: B.vida, tipo: "numero", t: "¿Cuántas horas duermes de media?", min: 3, max: 12, unidad: "horas", paso: 0.5 },
  { id: "sueno_calidad", b: B.vida, tipo: "escala", t: "¿Qué tal duermes?", ext: ["Fatal", "Genial"] },
  { id: "luz_manana", b: B.vida, tipo: "opciones", t: "¿Te da la luz del sol por la mañana?", ops: [{ v: "nunca", t: "Casi nunca" }, { v: "a_veces", t: "A veces" }, { v: "diario", t: "Cada día" }] },
  { id: "pantallas_noche", b: B.vida, tipo: "sino", t: "¿Usas pantallas la última hora antes de dormir?" },
  { id: "estres", b: B.vida, tipo: "escala", max: 10, t: "¿Qué nivel de estrés tienes?", ext: ["Ninguno", "Máximo"] },
  { id: "horas_sentado", b: B.vida, tipo: "numero", t: "¿Cuántas horas pasas sentado al día?", min: 0, max: 18, unidad: "horas" },
  { id: "cafes", b: B.vida, tipo: "numero", t: "¿Cuántos cafés o bebidas con cafeína tomas al día?", min: 0, max: 15, unidad: "al día" },
  { id: "alcohol", b: B.vida, tipo: "opciones", t: "¿Bebes alcohol?", ops: [{ v: "nunca", t: "Nunca" }, { v: "ocasional", t: "Ocasionalmente" }, { v: "semanal", t: "Cada semana" }, { v: "diario", t: "Casi a diario" }] },
  { id: "tabaco", b: B.vida, tipo: "sino", t: "¿Fumas?" },
  // 6 · Hormonal (hombre)
  { id: "h_energia", b: B.horm, tipo: "escala", t: "Tu energía durante el día", ext: ["Muy baja", "Muy alta"], si: (a) => a.sexo === "hombre" },
  { id: "h_libido", b: B.horm, tipo: "escala", t: "Tu libido", ext: ["Muy baja", "Muy alta"], si: (a) => a.sexo === "hombre" },
  { id: "h_recuperacion", b: B.horm, tipo: "escala", t: "¿Cómo te recuperas tras entrenar?", ext: ["Fatal", "Perfecto"], si: (a) => a.sexo === "hombre" },
  { id: "h_animo", b: B.horm, tipo: "escala", t: "Tu estado de ánimo general", ext: ["Muy bajo", "Muy bueno"], si: (a) => a.sexo === "hombre" },
  { id: "h_grasa", b: B.horm, tipo: "escala", t: "¿Cuánta grasa acumulas en la tripa?", ext: ["Muy poca", "Mucha"], si: (a) => a.sexo === "hombre" },
  // 6 · Hormonal (mujer)
  { id: "m_etapa", b: B.horm, tipo: "opciones", t: "¿En qué etapa estás?", ops: [{ v: "fertil", t: "Edad fértil" }, { v: "perimenopausia", t: "Perimenopausia", d: "Ciclos cambiantes, primeros síntomas" }, { v: "menopausia", t: "Menopausia", d: "Más de 12 meses sin regla" }], si: (a) => a.sexo === "mujer" },
  { id: "m_ciclo", b: B.horm, tipo: "opciones", t: "¿Cómo es tu ciclo?", ops: [{ v: "regular", t: "Regular" }, { v: "irregular", t: "Irregular" }, { v: "sin_ciclo", t: "No tengo regla" }], si: (a) => a.sexo === "mujer" && a.m_etapa !== "menopausia" },
  { id: "m_anticonceptivos", b: B.horm, tipo: "sino", t: "¿Tomas anticonceptivos hormonales?", si: (a) => a.sexo === "mujer" && a.m_etapa === "fertil" },
  { id: "m_spm", b: B.horm, tipo: "escala", t: "Síntomas premenstruales", ext: ["Ninguno", "Muy intensos"], si: (a) => a.sexo === "mujer" && a.m_etapa !== "menopausia" },
  { id: "m_energia", b: B.horm, tipo: "escala", t: "Tu energía durante el día", ext: ["Muy baja", "Muy alta"], si: (a) => a.sexo === "mujer" },
  { id: "m_libido", b: B.horm, tipo: "escala", t: "Tu libido", ext: ["Muy baja", "Muy alta"], si: (a) => a.sexo === "mujer" },
  // 7 · Seguridad
  { id: "embarazo_lactancia", b: B.seg, tipo: "sino", t: "¿Estás embarazada o en lactancia?", si: (a) => a.sexo === "mujer" && a.m_etapa === "fertil" },
  { id: "medicacion", b: B.seg, tipo: "sino", t: "¿Tomas alguna medicación de forma habitual?" },
  { id: "medicacion_detalle", b: B.seg, tipo: "area", t: "¿Cuál?", opcional: true, si: (a) => a.medicacion === true },
  { id: "diagnosticos", b: B.seg, tipo: "multi", t: "¿Te han diagnosticado alguna de estas?", ninguno: "ninguno", ops: [
    { v: "ninguno", t: "Ninguna" }, { v: "diabetes", t: "Diabetes" }, { v: "tiroides", t: "Problemas de tiroides" }, { v: "tca", t: "Trastorno de la conducta alimentaria" },
    { v: "cardiovascular", t: "Enfermedad cardiovascular" }, { v: "hipertension", t: "Hipertensión" },
  ] },
];

const CLAVE = "evo_onboarding";
const params = new URLSearchParams(location.search);
const editarId = params.get("editar");
let a = editarId ? {} : JSON.parse(localStorage.getItem(CLAVE) || "{}");
let i = editarId ? 0 : Number(localStorage.getItem(CLAVE + "_i") || 0);
const app = $("#app");

const visibles = () => PREGUNTAS.filter((q) => !q.si || q.si(a));
const guardar = () => {
  if (editarId) return;
  localStorage.setItem(CLAVE, JSON.stringify(a));
  localStorage.setItem(CLAVE + "_i", String(i));
};

function respondida(q) {
  const v = a[q.id];
  if (q.opcional) return true;
  if (q.tipo === "multi") return Array.isArray(v) && v.length > 0;
  if (q.tipo === "texto") return typeof v === "string" && v.trim().length > 0;
  if (q.tipo === "numero") return typeof v === "number" && v >= q.min && v <= q.max;
  return v !== undefined && v !== null && v !== "";
}

function pintar() {
  const qs = visibles();
  if (i >= qs.length) return resumen();
  const q = qs[i];
  if (q.tipo === "hora" && a[q.id] === undefined) a[q.id] = q.def;
  const bloques = Object.values(B);
  const nb = bloques.indexOf(q.b) + 1;
  const pct = Math.round((i / qs.length) * 100);
  app.innerHTML = `
    <header class="top"><img class="logo" src="/marca/logo.svg" alt="EvoHealth"><span class="tiny">${nb}/${bloques.length} · ${esc(q.b)}</span></header>
    <div class="progreso" aria-hidden="true"><i style="width:${pct}%"></i></div>
    <section style="margin-top:28px">
      <h2>${esc(q.t)}</h2>
      ${q.d ? `<p class="sub">${esc(q.d)}</p>` : ""}
      <div id="campo">${campo(q)}</div>
      <div style="display:flex;gap:10px;margin-top:24px">
        ${i > 0 ? `<button class="btn sec" id="atras">Atrás</button>` : ""}
        <button class="btn" style="flex:1" id="sig" ${respondida(q) ? "" : "disabled"}>${q.opcional && !a[q.id] ? "Saltar" : "Siguiente"}</button>
      </div>
    </section>`;
  enlazar(q);
}

function campo(q) {
  const v = a[q.id];
  switch (q.tipo) {
    case "texto":
    case "email":
      return `<input id="in" type="${q.tipo === "email" ? "email" : "text"}" autocomplete="${q.tipo === "email" ? "email" : "given-name"}" placeholder="${esc(q.ph || "")}" value="${esc(v || "")}">`;
    case "area":
      return `<textarea id="in" placeholder="${esc(q.ph || "")}">${esc(v || "")}</textarea>`;
    case "numero":
      return `<div class="fila"><input id="in" type="number" inputmode="decimal" min="${q.min}" max="${q.max}" step="${q.paso || 1}" value="${v ?? ""}"><span class="sub">${esc(q.unidad || "")}</span></div>`;
    case "hora":
      return `<input id="in" type="time" value="${esc(v || q.def)}">`;
    case "opciones": {
      const bloq = q.bloqueadas ? q.bloqueadas(a) : [];
      return `<div class="opciones">${q.ops.map((o) => `<button class="opcion ${v === o.v ? "on" : ""}" data-v="${esc(JSON.stringify(o.v))}" ${bloq.includes(o.v) ? "disabled" : ""}><b>${esc(o.t)}</b>${o.d ? `<small>${esc(o.d)}</small>` : ""}${bloq.includes(o.v) ? `<small> · Disponible cuando lleves unos meses</small>` : ""}</button>`).join("")}</div>`;
    }
    case "multi":
      return `<div class="chips" style="margin-top:14px">${q.ops.map((o) => `<button class="chip ${(v || []).includes(o.v) ? "on" : ""}" data-v="${esc(o.v)}">${esc(o.t)}</button>`).join("")}</div>`;
    case "escala": {
      const max = q.max || 5;
      const nums = Array.from({ length: max }, (_, k) => k + 1);
      return `<div class="escala ${max > 5 ? "diez" : ""}">${nums.map((n) => `<button class="${v === n ? "on" : ""}" data-v="${n}">${n}</button>`).join("")}</div><div class="extremos"><span>${esc(q.ext?.[0] || "")}</span><span>${esc(q.ext?.[1] || "")}</span></div>`;
    }
    case "sino":
      return `<div class="opciones"><button class="opcion ${v === true ? "on" : ""}" data-v="true"><b>Sí</b></button><button class="opcion ${v === false ? "on" : ""}" data-v="false"><b>No</b></button></div>`;
  }
  return "";
}

function enlazar(q) {
  const sig = $("#sig");
  const refrescar = () => {
    sig.disabled = !respondida(q);
    sig.textContent = q.opcional && (a[q.id] === undefined || a[q.id] === "") ? "Saltar" : "Siguiente";
    guardar();
  };
  const input = $("#in");
  if (input) {
    input.focus();
    input.addEventListener("input", () => {
      if (q.tipo === "numero") a[q.id] = input.value === "" ? undefined : Number(String(input.value).replace(",", "."));
      else a[q.id] = input.value;
      refrescar();
    });
    input.addEventListener("keydown", (e) => e.key === "Enter" && q.tipo !== "area" && !sig.disabled && avanzar());
  }
  $("#campo").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b || b.disabled) return;
    const v = q.tipo === "multi" ? b.dataset.v : JSON.parse(b.dataset.v);
    if (q.tipo === "multi") {
      let sel = a[q.id] || [];
      if (v === q.ninguno) sel = [v];
      else {
        sel = sel.filter((x) => x !== q.ninguno);
        sel = sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v];
      }
      a[q.id] = sel;
      $("#campo").innerHTML = campo(q);
      refrescar();
      return;
    }
    a[q.id] = v;
    // Si cambia el nivel a principiante con 5 días ya elegidos, se baja a 4.
    if (q.id === "nivel" && v === "principiante" && a.dias_entreno === 5) a.dias_entreno = 4;
    refrescar();
    $("#campo").innerHTML = campo(q);
    setTimeout(avanzar, 180); // en preguntas de un toque, avanza solo
  });
  sig.addEventListener("click", avanzar);
  $("#atras")?.addEventListener("click", () => {
    i = Math.max(0, i - 1);
    guardar();
    pintar();
  });
}

function avanzar() {
  const q = visibles()[i];
  if (q && !respondida(q)) return;
  i++;
  guardar();
  pintar();
  window.scrollTo(0, 0);
}

/** Convierte las respuestas planas al formato del motor. */
function aRespuestas() {
  const lista = (v, ninguno) => (v || []).filter((x) => x !== ninguno);
  const r = {
    nombre: (a.nombre || "").trim(),
    email: a.email?.trim() || undefined,
    sexo: a.sexo,
    edad: a.edad,
    altura_cm: a.altura_cm,
    peso_kg: a.peso_kg,
    cintura_cm: a.cintura_cm || undefined,
    objetivo: a.objetivo,
    peso_objetivo_kg: a.peso_objetivo_kg || undefined,
    plazo_semanas: a.plazo_semanas,
    comidas: a.comidas,
    hora_despertar: a.hora_despertar,
    hora_dormir: a.hora_dormir,
    alergias: lista(a.alergias, "ninguna"),
    no_come: a.no_come || undefined,
    tiempo_cocina: a.tiempo_cocina,
    nivel: a.nivel,
    dias_entreno: a.dias_entreno,
    lugar: a.lugar,
    lesiones: a.lesiones || undefined,
    pasos: a.pasos,
    sueno_horas: a.sueno_horas,
    sueno_calidad: a.sueno_calidad,
    luz_manana: a.luz_manana,
    pantallas_noche: a.pantallas_noche,
    estres: a.estres,
    horas_sentado: a.horas_sentado,
    cafes: a.cafes,
    alcohol: a.alcohol,
    tabaco: a.tabaco,
    embarazo_lactancia: a.sexo === "mujer" && a.m_etapa === "fertil" ? !!a.embarazo_lactancia : false,
    medicacion: !!a.medicacion,
    medicacion_detalle: a.medicacion ? a.medicacion_detalle || undefined : undefined,
    diagnosticos: lista(a.diagnosticos, "ninguno"),
    hormonal:
      a.sexo === "hombre"
        ? { tipo: "hombre", energia: a.h_energia, libido: a.h_libido, recuperacion: a.h_recuperacion, animo: a.h_animo, grasa_abdominal: a.h_grasa }
        : {
            tipo: "mujer",
            etapa: a.m_etapa,
            ciclo: a.m_etapa === "menopausia" ? "sin_ciclo" : a.m_ciclo,
            anticonceptivos: a.m_etapa === "fertil" ? !!a.m_anticonceptivos : false,
            sintomas_premenstruales: a.m_etapa === "menopausia" ? 1 : a.m_spm,
            energia: a.m_energia,
            libido: a.m_libido,
          },
  };
  return r;
}

/** Inverso de aRespuestas, para editar. */
function desdeRespuestas(r) {
  const h = r.hormonal || {};
  return {
    ...r,
    alergias: r.alergias?.length ? r.alergias : ["ninguna"],
    diagnosticos: r.diagnosticos?.length ? r.diagnosticos : ["ninguno"],
    ...(h.tipo === "hombre"
      ? { h_energia: h.energia, h_libido: h.libido, h_recuperacion: h.recuperacion, h_animo: h.animo, h_grasa: h.grasa_abdominal }
      : { m_etapa: h.etapa, m_ciclo: h.ciclo, m_anticonceptivos: h.anticonceptivos, m_spm: h.sintomas_premenstruales, m_energia: h.energia, m_libido: h.libido }),
  };
}

function resumen() {
  const etiqueta = (q) => {
    const v = a[q.id];
    if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) return "—";
    if (q.tipo === "sino") return v ? "Sí" : "No";
    if (q.ops) return [].concat(v).map((x) => q.ops.find((o) => o.v === x)?.t ?? x).join(", ");
    return `${v}${q.unidad ? " " + q.unidad : ""}`;
  };
  const qs = visibles();
  app.innerHTML = `
    <header class="top"><img class="logo" src="/marca/logo.svg" alt="EvoHealth"></header>
    <h2>Revisa tus respuestas</h2>
    <p class="sub">Toca cualquiera para cambiarla.</p>
    <div class="card"><ul class="lista">${qs.map((q, k) => `<li><button class="link" data-k="${k}" style="text-decoration:none;color:inherit;text-align:left;width:100%"><span class="tiny">${esc(q.t)}</span><br><b>${esc(etiqueta(q))}</b></button></li>`).join("")}</ul></div>
    <button class="btn full" id="crear">${editarId ? "Guardar y actualizar mi plan" : "Generar mi plan"}</button>
    <p class="tiny" style="text-align:center;margin-top:10px">Tu plan es orientativo y no sustituye el consejo de tu médico.</p>`;
  app.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => {
    i = Number(b.dataset.k);
    pintar();
  }));
  $("#crear").addEventListener("click", enviar);
}

async function enviar() {
  const boton = $("#crear");
  boton.disabled = true;
  app.innerHTML = `<section class="centro" style="text-align:center"><p class="eyebrow">Un momento</p><h2>Creando tu plan…</h2><p class="sub" id="paso">Calculando tu energía y tus macros</p><div class="progreso" style="margin-top:18px"><i id="barra" style="width:10%"></i></div></section>`;
  const pasos = ["Calculando tu energía y tus macros", "Eligiendo tus comidas", "Montando tu semana de entreno", "Priorizando tus hábitos de biohacking", "Ajustando tu plan hormonal"];
  let k = 0;
  const t = setInterval(() => {
    k = Math.min(k + 1, pasos.length - 1);
    $("#paso").textContent = pasos[k];
    $("#barra").style.width = `${20 + k * 18}%`;
  }, 650);
  try {
    const respuestas = aRespuestas();
    const res = editarId
      ? await fetch(`/api/p/${editarId}/respuestas`, { method: "PUT", headers: { "content-type": "application/json", "x-codigo": accesos.get(editarId) || "" }, body: JSON.stringify({ respuestas }) })
      : await fetch("/api/alta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ respuestas }) });
    const datos = await res.json();
    await new Promise((ok) => setTimeout(ok, Math.max(0, 3300 - k * 650)));
    clearInterval(t);
    if (!res.ok) throw new Error(datos.detalles?.join(", ") || datos.error || "Error");
    if (editarId) {
      toast("Plan actualizado");
      location.replace(`/p/${editarId}`);
      return;
    }
    accesos.set(datos.id, datos.codigo);
    accesos.marcarUltimo(datos.id);
    localStorage.removeItem(CLAVE);
    localStorage.removeItem(CLAVE + "_i");
    listo(datos);
  } catch (e) {
    clearInterval(t);
    app.innerHTML = `<section class="centro"><h2>No se ha podido crear tu plan</h2><p class="sub">${esc(e.message)}</p><button class="btn" id="otra">Volver a intentarlo</button></section>`;
    $("#otra").addEventListener("click", resumen);
  }
}

function listo({ id, codigo }) {
  const enlace = `${location.origin}/p/${id}`;
  app.innerHTML = `
    <header class="top"><img class="logo" src="/marca/logo.svg" alt="EvoHealth"></header>
    <section class="centro">
      <p class="eyebrow">Tu plan está listo</p>
      <h1>${a.sexo === "mujer" ? "Bienvenida" : "Bienvenido"} a EvoHealth, ${esc((a.nombre || "").split(" ")[0])}.</h1>
      <div class="card">
        <p><b>Guarda estos dos datos.</b> Son tu llave para entrar desde cualquier móvil.</p>
        <p class="tiny">Tu enlace</p><p style="word-break:break-all"><b>${esc(enlace)}</b></p>
        <p class="tiny">Tu código de acceso</p><p class="display" style="font-size:28px;letter-spacing:.08em">${esc(codigo)}</p>
        <button class="btn sec full" id="copiar">Copiar enlace y código</button>
      </div>
      <a class="btn full" href="/p/${esc(id)}">Abrir mi app</a>
      <p class="tiny" style="margin-top:12px">Consejo: en el móvil, pulsa «Compartir» → «Añadir a pantalla de inicio» para tenerla como una app.</p>
    </section>`;
  $("#copiar").addEventListener("click", async () => {
    await navigator.clipboard?.writeText(`Mi plan EvoHealth: ${enlace}\nCódigo: ${codigo}`);
    toast("Copiado");
  });
}

async function iniciar() {
  if (editarId) {
    const res = await fetch(`/api/p/${editarId}/respuestas`, { headers: { "x-codigo": accesos.get(editarId) || "" } });
    if (!res.ok) {
      app.innerHTML = `<section class="centro"><h2>No hemos podido cargar tus respuestas</h2><p class="sub">Abre tu plan primero en este móvil.</p><a class="btn" href="/p/${esc(editarId)}">Ir a mi plan</a></section>`;
      return;
    }
    a = desdeRespuestas((await res.json()).respuestas);
    return resumen();
  }
  pintar();
}
iniciar();
