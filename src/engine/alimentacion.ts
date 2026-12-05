import type { Comida, Fase, Macros, Opcion, PlanAlimentacion, Respuestas } from "./types";

// ---------- Energía ----------

/** Metabolismo basal (Mifflin-St Jeor). */
export function tmb(r: Pick<Respuestas, "sexo" | "peso_kg" | "altura_cm" | "edad">): number {
  const base = 10 * r.peso_kg + 6.25 * r.altura_cm - 5 * r.edad;
  return Math.round(r.sexo === "hombre" ? base + 5 : base - 161);
}

/** Factor de actividad a partir de pasos y días de fuerza. */
export function factorActividad(r: Pick<Respuestas, "pasos" | "dias_entreno" | "horas_sentado">): number {
  const pasos = { "<5k": 1.2, "5-8k": 1.3, "8-12k": 1.4, ">12k": 1.5 }[r.pasos];
  const fuerza = r.dias_entreno * 0.025; // 3 días ≈ +0.075, 5 días ≈ +0.125
  const sentado = r.horas_sentado >= 9 ? -0.03 : 0;
  return Math.min(1.75, Math.max(1.2, pasos + fuerza + sentado));
}

/** Peso de referencia para la proteína: no inflarla en personas con mucho peso que perder. */
export function pesoReferencia(r: Respuestas): number {
  const imc = r.peso_kg / (r.altura_cm / 100) ** 2;
  if (r.objetivo === "perder_grasa" && r.peso_objetivo_kg && r.peso_objetivo_kg < r.peso_kg) return r.peso_objetivo_kg;
  if (imc > 30) return Math.round(25 * (r.altura_cm / 100) ** 2); // peso con IMC 25
  return r.peso_kg;
}

export function calcularMacros(r: Respuestas, fase: Fase, conservador: boolean): { macros: Macros; tmb: number; gasto: number } {
  const basal = tmb(r);
  const gasto = Math.round(basal * factorActividad(r));
  let ajuste = { perder_grasa: -0.2, ganar_musculo: 0.08, recomposicion: 0 }[r.objetivo];
  if (conservador && ajuste < 0) ajuste = -0.1; // déficit suave con banderas de seguridad
  if (r.sexo === "mujer" && r.objetivo === "perder_grasa" && !conservador) ajuste = -0.18;
  let kcal = Math.round((gasto * (1 + ajuste)) / 10) * 10;
  // Suelos de seguridad: nunca por debajo del basal ni de mínimos absolutos.
  kcal = Math.max(kcal, basal, r.sexo === "hombre" ? 1600 : 1300);

  const pref = pesoReferencia(r);
  const gkg = { perder_grasa: 2.0, ganar_musculo: 1.8, recomposicion: 2.1 }[r.objetivo];
  const proteina_g = Math.min(Math.round(pref * gkg), r.sexo === "hombre" ? 230 : 170);

  // Grasa: base del método (yema, AOVE, mantequilla). Más alta en Reset.
  const pctGrasa = fase === "reset" ? 0.45 : 0.33;
  let grasa_g = Math.round((kcal * pctGrasa) / 9);
  grasa_g = Math.max(grasa_g, Math.round(r.peso_kg * 0.8));

  let carbohidrato_g = Math.round((kcal - proteina_g * 4 - grasa_g * 9) / 4);
  if (fase === "reset") carbohidrato_g = Math.min(carbohidrato_g, r.objetivo === "ganar_musculo" ? 150 : 90);
  carbohidrato_g = Math.max(carbohidrato_g, 50);
  // Recalcula grasa para que cuadren las kcal tras topar carbohidratos.
  grasa_g = Math.max(grasa_g, Math.round((kcal - proteina_g * 4 - carbohidrato_g * 4) / 9));
  return { macros: { kcal, proteina_g, grasa_g, carbohidrato_g }, tmb: basal, gasto };
}

// ---------- Alimentos ----------

interface Alimento {
  nombre: string;
  p: number; // proteína por 100 g (o por unidad si unidad)
  c: number; // carbohidrato por 100 g / unidad
  unidad?: string; // "huevo", "pieza"
  tags: string[]; // alérgenos y familias
  fases?: Fase[]; // si se limita a ciertas fases
}

const PROTE: Record<string, Alimento> = {
  ternera: { nombre: "Ternera de pasto (filete o picada)", p: 21, c: 0, tags: ["carne"] },
  cordero: { nombre: "Cordero", p: 18, c: 0, tags: ["carne"] },
  pollo: { nombre: "Muslo de pollo campero", p: 19, c: 0, tags: ["carne"] },
  higado: { nombre: "Hígado de ternera", p: 20, c: 4, tags: ["carne", "organo"] },
  salmon: { nombre: "Salmón salvaje", p: 20, c: 0, tags: ["pescado"] },
  sardinas: { nombre: "Sardinas o caballa", p: 21, c: 0, tags: ["pescado"] },
  merluza: { nombre: "Merluza o bacalao fresco", p: 17, c: 0, tags: ["pescado"] },
  mejillones: { nombre: "Mejillones, gambas o almejas", p: 18, c: 3, tags: ["marisco"] },
  huevo: { nombre: "Huevos camperos", p: 6.5, c: 0.5, unidad: "huevo", tags: ["huevo"] },
  jamon: { nombre: "Jamón ibérico", p: 30, c: 0, tags: ["carne"] },
  yogur: { nombre: "Yogur griego entero", p: 9, c: 4, tags: ["lacteo"], fases: ["adherencia", "asentamiento", "estilo_de_vida"] },
  kefir: { nombre: "Kéfir natural", p: 3.5, c: 4, tags: ["lacteo"], fases: ["adherencia", "asentamiento", "estilo_de_vida"] },
  queso: { nombre: "Queso curado", p: 25, c: 0, tags: ["lacteo"] },
};

const CARBO: Record<string, Alimento> = {
  fruta: { nombre: "Fruta de temporada", p: 0.5, c: 20, unidad: "pieza", tags: [] },
  frutos_rojos: { nombre: "Frutos rojos", p: 1, c: 10, tags: [] },
  patata: { nombre: "Patata cocida o al horno", p: 2, c: 17, tags: [], fases: ["adherencia", "asentamiento", "estilo_de_vida"] },
  boniato: { nombre: "Boniato", p: 1.6, c: 20, tags: [], fases: ["adherencia", "asentamiento", "estilo_de_vida"] },
  arroz: { nombre: "Arroz (peso cocido)", p: 2.5, c: 28, tags: [], fases: ["asentamiento", "estilo_de_vida"] },
  miel: { nombre: "Miel cruda", p: 0, c: 80, tags: [], fases: ["adherencia", "asentamiento", "estilo_de_vida"] },
  pan: { nombre: "Pan de masa madre", p: 9, c: 48, tags: ["gluten"], fases: ["estilo_de_vida"] },
};

const CORTO: Record<string, string> = {
  "Fruta de temporada": "fruta",
  "Frutos rojos": "frutos rojos",
  "Patata cocida o al horno": "patata",
  "Boniato": "boniato",
  "Arroz (peso cocido)": "arroz",
  "Miel cruda": "miel",
  "Pan de masa madre": "pan de masa madre",
};

const GRASA = {
  aove: "Aceite de oliva virgen extra",
  aguacate: "Aguacate",
  mantequilla: "Mantequilla de pasto",
  aceitunas: "Aceitunas",
  nueces: "Nueces o macadamias",
};

// Platos: combinación proteína principal + carbohidrato + grasa + vegetal.
interface Plato {
  nombre: string;
  momento: ("desayuno" | "principal")[];
  prote: string[]; // claves de PROTE (la primera es la principal)
  carbo: string[]; // claves de CARBO por orden de preferencia
  grasa: (keyof typeof GRASA)[];
  extra?: string[];
  rapido?: boolean;
}

const PLATOS: Plato[] = [
  { nombre: "Huevos con jamón y fruta", momento: ["desayuno"], prote: ["huevo", "jamon"], carbo: ["fruta"], grasa: ["mantequilla"], rapido: true },
  { nombre: "Tortilla con aguacate y frutos rojos", momento: ["desayuno"], prote: ["huevo", "queso"], carbo: ["frutos_rojos"], grasa: ["aguacate"], rapido: true },
  { nombre: "Bol de yogur griego, fruta y miel", momento: ["desayuno"], prote: ["yogur", "huevo"], carbo: ["fruta", "miel"], grasa: ["nueces"], rapido: true },
  { nombre: "Revuelto de huevos con salmón", momento: ["desayuno"], prote: ["huevo", "salmon"], carbo: ["fruta"], grasa: ["aguacate"], rapido: true },
  { nombre: "Salmón ahumado con aguacate y fruta", momento: ["desayuno"], prote: ["salmon"], carbo: ["fruta"], grasa: ["aguacate"], rapido: true },
  { nombre: "Carne picada salteada con fruta", momento: ["desayuno"], prote: ["ternera"], carbo: ["fruta"], grasa: ["aove"], rapido: true },
  { nombre: "Jamón ibérico y queso curado con fruta", momento: ["desayuno"], prote: ["jamon", "queso"], carbo: ["fruta"], grasa: ["aceitunas"], rapido: true },
  { nombre: "Filete de ternera", momento: ["principal"], prote: ["ternera"], carbo: ["patata", "fruta"], grasa: ["aove"], extra: ["Ensalada de tomate y pepino"] },
  { nombre: "Salmón con verduras", momento: ["principal"], prote: ["salmon"], carbo: ["boniato", "fruta"], grasa: ["aove"], extra: ["Verduras de temporada salteadas"] },
  { nombre: "Muslos de pollo al horno", momento: ["principal"], prote: ["pollo"], carbo: ["arroz", "patata", "fruta"], grasa: ["aove"], extra: ["Calabacín y pimiento asados"] },
  { nombre: "Hamburguesas caseras de ternera", momento: ["principal"], prote: ["ternera"], carbo: ["patata", "fruta"], grasa: ["aguacate"], extra: ["Ensalada verde"], rapido: true },
  { nombre: "Sardinas o caballa con ensalada", momento: ["principal"], prote: ["sardinas"], carbo: ["patata", "fruta"], grasa: ["aove"], extra: ["Ensalada de tomate y cebolla"], rapido: true },
  { nombre: "Merluza a la plancha", momento: ["principal"], prote: ["merluza"], carbo: ["boniato", "fruta"], grasa: ["aove"], extra: ["Espárragos o judías verdes"] },
  { nombre: "Cordero al horno", momento: ["principal"], prote: ["cordero"], carbo: ["patata", "fruta"], grasa: ["aceitunas"], extra: ["Pimientos asados"] },
  { nombre: "Encebollado de hígado", momento: ["principal"], prote: ["higado"], carbo: ["arroz", "patata", "fruta"], grasa: ["mantequilla"], extra: ["Cebolla pochada"] },
  { nombre: "Mejillones o gambas al ajillo", momento: ["principal"], prote: ["mejillones"], carbo: ["patata", "fruta"], grasa: ["aove"], extra: ["Ensalada verde"], rapido: true },
];

const ALERGIA_TAGS: Record<string, string[]> = {
  lactosa: ["lacteo"],
  huevo: ["huevo"],
  marisco: ["marisco"],
  pescado: ["pescado"],
  gluten: ["gluten"],
  frutos_secos: ["frutos_secos"],
};

function permitido(a: Alimento, fase: Fase, vetados: Set<string>, noCome: string[]): boolean {
  if (a.fases && !a.fases.includes(fase)) return false;
  if (a.tags.some((t) => vetados.has(t))) return false;
  const n = a.nombre.toLowerCase();
  return !noCome.some((w) => w && n.includes(w));
}

const redondea = (x: number, paso: number) => Math.max(paso, Math.round(x / paso) * paso);

function construirOpcion(pl: Plato, objetivoP: number, objetivoC: number, fase: Fase, vetados: Set<string>, noCome: string[]): Opcion | null {
  // El plato se define por sus proteínas: si alguna no se permite, el plato entero se descarta.
  const proteinas = pl.prote.map((k) => PROTE[k]);
  if (proteinas.some((a) => !a || !permitido(a, fase, vetados, noCome))) return null;
  // Raciones grandes (1-2 comidas al día): se completa con huevos o queso curado para no comer 450 g de una sola pieza.
  if (proteinas.length === 1 && objetivoP > 55) {
    const extra = [PROTE.huevo, PROTE.queso].find((a) => a !== proteinas[0] && permitido(a, fase, vetados, noCome));
    if (extra) proteinas.push(extra);
  }
  const principal = proteinas[0];
  const ingredientes: string[] = [];
  let p = 0;
  // Proteína principal cubre ~85 % del objetivo; la secundaria, el resto.
  const pPrincipal = proteinas.length > 1 ? objetivoP * 0.72 : objetivoP * 0.9;
  if (principal.unidad) {
    const n = Math.min(4, Math.max(2, Math.round(pPrincipal / principal.p)));
    ingredientes.push(`${n} ${principal.unidad}s · ${principal.nombre}`);
    p += n * principal.p;
  } else {
    const g = Math.min(350, redondea((pPrincipal / principal.p) * 100, 10));
    ingredientes.push(`${g} g · ${principal.nombre}`);
    p += (g * principal.p) / 100;
  }
  const sec = proteinas[1];
  if (sec && objetivoP - p > 6) {
    if (sec.unidad) {
      const n = Math.min(4, Math.max(1, Math.round((objetivoP - p) / sec.p)));
      ingredientes.push(`${n} ${sec.unidad}${n > 1 ? "s" : ""} · ${sec.nombre}`);
      p += n * sec.p;
    } else {
      const g = Math.min(sec.tags.includes("lacteo") ? 80 : 200, redondea(((objetivoP - p) / sec.p) * 100, 10));
      ingredientes.push(`${g} g · ${sec.nombre}`);
      p += (g * sec.p) / 100;
    }
  }
  // Carbohidrato: primero el preferido que se permita en la fase.
  const carb = pl.carbo.map((k) => CARBO[k]).find((a) => a && permitido(a, fase, vetados, noCome));
  if (carb && objetivoC >= 10) {
    if (carb.unidad) {
      const n = Math.min(3, Math.max(1, Math.round(objetivoC / carb.c)));
      ingredientes.push(`${n} ${carb.unidad}${n > 1 ? "s" : ""} · ${carb.nombre}`);
    } else {
      const tope = carb.c > 50 ? 30 : carb.c <= 10 ? 250 : 400;
      const g = Math.min(tope, redondea((objetivoC / carb.c) * 100, carb.c > 50 ? 5 : 25));
      ingredientes.push(`${g} g · ${carb.nombre}`);
    }
  }
  const grasa = pl.grasa.find((g) => !(g === "mantequilla" && vetados.has("lacteo")) && !(g === "nueces" && vetados.has("frutos_secos")));
  if (grasa) ingredientes.push(grasa === "aguacate" ? "½ aguacate" : grasa === "aceitunas" ? "Un puñado de aceitunas" : grasa === "nueces" ? "15 g · Nueces o macadamias" : `1 cda · ${GRASA[grasa]}`);
  (pl.extra || []).forEach((e) => ingredientes.push(fase === "reset" ? e.replace("Verduras de temporada salteadas", "Tomate y pepino") : e));
  // En platos principales el nombre dice el acompañamiento elegido (que cambia con la fase).
  const nombre = pl.momento.includes("principal") && carb && objetivoC >= 10 ? `${pl.nombre} + ${CORTO[carb.nombre] || carb.nombre.toLowerCase()}` : pl.nombre;
  return { nombre, ingredientes, proteina_g: Math.round(p) };
}

function hhmm(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
const aMin = (h: string) => {
  const [a, b] = h.split(":").map(Number);
  return a * 60 + (b || 0);
};

export function planAlimentacion(r: Respuestas, fase: Fase, conservador: boolean): PlanAlimentacion {
  const { macros, tmb: basal, gasto } = calcularMacros(r, fase, conservador);
  const vetados = new Set(r.alergias.flatMap((a) => ALERGIA_TAGS[a] || []));
  const noCome = (r.no_come || "").toLowerCase().split(/[,;\n]/).map((s) => s.trim()).filter((s) => s.length > 2);

  // 1 comida solo si no hay banderas; si las hay, mínimo 2.
  const n = conservador && r.comidas === 1 ? 2 : r.comidas;
  const despertar = aMin(r.hora_despertar || "07:30");
  const dormir = aMin(r.hora_dormir || "23:00") + (aMin(r.hora_dormir || "23:00") < despertar ? 1440 : 0);
  const ultima = dormir - 180; // última comida 3 h antes de dormir
  const reparto: { id: string; nombre: string; pct: number; hora: number; momento: "desayuno" | "principal" }[] =
    n === 1
      ? [{ id: "unica", nombre: "Comida única", pct: 1, hora: Math.min(despertar + 360, ultima), momento: "principal" }]
      : n === 2
        ? [
            { id: "comida", nombre: "Primera comida", pct: 0.45, hora: despertar + 240, momento: "principal" },
            { id: "cena", nombre: "Cena", pct: 0.55, hora: ultima, momento: "principal" },
          ]
        : [
            { id: "desayuno", nombre: "Desayuno", pct: 0.3, hora: despertar + 45, momento: "desayuno" },
            { id: "comida", nombre: "Comida", pct: 0.4, hora: despertar + 360, momento: "principal" },
            { id: "cena", nombre: "Cena", pct: 0.3, hora: ultima, momento: "principal" },
          ];

  const usados = new Set<string>();
  const comidas: Comida[] = reparto.map((m) => {
    const mac: Macros = {
      kcal: Math.round((macros.kcal * m.pct) / 10) * 10,
      proteina_g: Math.round(macros.proteina_g * m.pct),
      grasa_g: Math.round(macros.grasa_g * m.pct),
      carbohidrato_g: Math.round(macros.carbohidrato_g * m.pct),
    };
    let candidatos = PLATOS.filter((p) => p.momento.includes(m.momento));
    if (r.tiempo_cocina === "poco") candidatos = [...candidatos.filter((p) => p.rapido), ...candidatos.filter((p) => !p.rapido)];
    const opciones: Opcion[] = [];
    for (const pl of candidatos) {
      if (opciones.length >= 4) break;
      if (usados.has(pl.nombre) && candidatos.length > 6) continue;
      const o = construirOpcion(pl, mac.proteina_g, mac.carbohidrato_g, fase, vetados, noCome);
      if (o) {
        opciones.push(o);
        usados.add(pl.nombre);
      }
    }
    return { id: m.id, nombre: m.nombre, hora: hhmm(m.hora), macros: mac, opciones };
  });

  const reglas = [
    "Proteína animal en cada comida: es lo primero que va al plato.",
    "Comida real: si tiene más de 5 ingredientes o viene en un paquete con reclamos, fuera.",
    "Última comida 3 horas antes de dormir.",
    "Come sin pantallas y despacio. Para cuando estés lleno al 80 %.",
    fase === "reset"
      ? "Fase Reset (2 semanas): sin pan, pasta, cereales, legumbres, tubérculos, lácteos (salvo queso curado), frutos secos ni dulces."
      : "Carbohidrato real (patata, boniato, fruta, miel) alrededor del entreno.",
  ];
  if (n === 1) reglas.push("Con una sola comida, la proteína manda: no la recortes nunca para que quepa otra cosa.");

  const evitar = [
    "Aceites de semillas (girasol, soja, canola, maíz)",
    "Ultraprocesados, bollería y comida rápida",
    "Refrescos, zumos envasados y edulcorantes",
    "Productos «light» o «0 %»",
    "Alcohol frecuente",
  ];

  const lista = (grupo: string, items: Alimento[]) => ({ grupo, items: items.filter((a) => permitido(a, fase, vetados, noCome)).map((a) => a.nombre) });
  const lista_compra = [
    lista("Proteína", Object.values(PROTE)),
    lista("Carbohidrato real", Object.values(CARBO)),
    { grupo: "Grasas", items: Object.entries(GRASA).filter(([k]) => !(k === "mantequilla" && vetados.has("lacteo")) && !(k === "nueces" && (vetados.has("frutos_secos") || fase === "reset"))).map(([, v]) => v) },
    { grupo: "Vegetales", items: fase === "reset" ? ["Tomate", "Pepino"] : ["Verduras de temporada", "Hojas verdes", "Cebolla y ajo", "Tomate", "Pepino"] },
  ];

  const primera = comidas[0]?.hora || hhmm(despertar);
  return { macros, tmb: basal, gasto, ventana: `${primera} – ${comidas[comidas.length - 1]?.hora}`, comidas, reglas, evitar, lista_compra };
}
