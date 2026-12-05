import type { Habito, PlanBiohacking, Respuestas } from "./types";

// Cada hábito puntúa según lo lejos que está la persona de él (más puntos = más impacto ahora).
// Pareto: la app enseña los 3 con más impacto como foco; el resto queda como biblioteca.
interface Def extends Omit<Habito, "prioridad"> {
  impacto: (r: Respuestas) => number;
}

const DEFS: Def[] = [
  {
    id: "sueno_horario",
    pilar: "sueño",
    titulo: "Misma hora de dormir y despertar",
    como: "Fija tu hora de acostarte antes de las 23:00 y respétala también el fin de semana (±30 min).",
    porque: "La regularidad sincroniza tu reloj interno: mejor sueño profundo, más energía y mejor perfil hormonal.",
    impacto: (r) => (r.sueno_horas < 7 ? 4 : 1) + (r.sueno_calidad <= 2 ? 3 : r.sueno_calidad === 3 ? 1 : 0) + (parseInt(r.hora_dormir) >= 0 && parseInt(r.hora_dormir) < 5 ? 3 : 0),
  },
  {
    id: "luz_manana",
    pilar: "luz",
    titulo: "Luz solar en los primeros 30 minutos",
    como: "Sal fuera 10 minutos nada más despertar, sin gafas de sol. Si puedes, otros 10 al atardecer.",
    porque: "La luz de la mañana pone en hora tu ritmo circadiano: más energía de día y mejor sueño de noche.",
    impacto: (r) => ({ nunca: 5, a_veces: 3, diario: 0 })[r.luz_manana],
  },
  {
    id: "pantallas",
    pilar: "sueño",
    titulo: "Sin pantallas 1 hora antes de dormir",
    como: "Móvil fuera del dormitorio. Luz cálida o roja a partir del atardecer. Lectura, ducha tibia o respiración.",
    porque: "La luz azul por la noche frena la melatonina y retrasa el sueño profundo.",
    impacto: (r) => (r.pantallas_noche ? 4 : 0) + (r.sueno_calidad <= 3 ? 1 : 0),
  },
  {
    id: "dormitorio",
    pilar: "entorno",
    titulo: "Dormitorio fresco, oscuro y en silencio",
    como: "17-20 °C, oscuridad total (persianas o antifaz) y wifi apagado por la noche.",
    porque: "El cuerpo necesita bajar temperatura para entrar en sueño profundo.",
    impacto: (r) => (r.sueno_calidad <= 2 ? 3 : r.sueno_calidad === 3 ? 2 : 0),
  },
  {
    id: "cafeina",
    pilar: "sueño",
    titulo: "Cafeína solo antes de las 13:00",
    como: "Máximo 2 cafés y siempre antes de mediodía. Espera 60-90 min tras despertar para el primero.",
    porque: "La cafeína dura 6-8 horas en sangre: un café a las 17:00 sigue activo a medianoche.",
    impacto: (r) => (r.cafes >= 4 ? 4 : r.cafes >= 3 ? 2 : 0) + (r.sueno_calidad <= 2 ? 1 : 0),
  },
  {
    id: "pasos",
    pilar: "movimiento",
    titulo: "Pasos diarios",
    como: "Camina después de cada comida 10 minutos y haz las llamadas andando.",
    porque: "Caminar es la herramienta de quema de grasa más infravalorada y mejora la glucosa tras comer.",
    impacto: (r) => ({ "<5k": 5, "5-8k": 3, "8-12k": 1, ">12k": 0 })[r.pasos] + (r.horas_sentado >= 8 ? 1 : 0),
  },
  {
    id: "pausas",
    pilar: "movimiento",
    titulo: "Rompe el sedentarismo cada hora",
    como: "Cada 60 minutos sentado, 2 minutos de pie: sentadillas, estiramientos o subir escaleras.",
    porque: "Pasar muchas horas seguidas sentado empeora la sensibilidad a la insulina aunque entrenes.",
    impacto: (r) => (r.horas_sentado >= 9 ? 4 : r.horas_sentado >= 7 ? 2 : 0),
  },
  {
    id: "respiracion",
    pilar: "estrés",
    titulo: "5 minutos de respiración al día",
    como: "Respiración 4-6 (inhala 4 s, exhala 6 s) durante 5 minutos. Antes de dormir o tras el trabajo.",
    porque: "Activa el sistema parasimpático y baja el cortisol, que sabotea grasa abdominal, sueño y hormonas.",
    impacto: (r) => (r.estres >= 8 ? 5 : r.estres >= 6 ? 3 : 1),
  },
  {
    id: "frio",
    pilar: "estrés",
    titulo: "Exposición al frío",
    como: "Termina la ducha con 30-60 s de agua fría. Sube poco a poco hasta 2-3 minutos.",
    porque: "Estrés controlado: entrena tu tolerancia al estrés, mejora el ánimo y la energía.",
    impacto: (r) => (r.estres >= 6 ? 2 : 1) + (r.hormonal.energia <= 2 ? 1 : 0),
  },
  {
    id: "alcohol",
    pilar: "nutrición",
    titulo: "Reduce el alcohol",
    como: "Alcohol solo en ocasiones especiales y nunca entre semana. Si bebes, vino tinto o destilado con agua.",
    porque: "El alcohol destroza el sueño profundo, frena la quema de grasa y baja la testosterona.",
    impacto: (r) => ({ nunca: 0, ocasional: 1, semanal: 3, diario: 5 })[r.alcohol],
  },
  {
    id: "tabaco",
    pilar: "entorno",
    titulo: "Plan para dejar el tabaco",
    como: "Habla con tu médico sobre un plan para dejarlo. Empieza retrasando el primer cigarro del día.",
    porque: "Ningún hábito de salud compensa el tabaco. Es la palanca con más impacto en tu salud a largo plazo.",
    impacto: (r) => (r.tabaco ? 6 : 0),
  },
  {
    id: "disruptores",
    pilar: "entorno",
    titulo: "Menos plásticos y químicos",
    como: "Bebe en vidrio o acero, no calientes comida en plástico y cambia a cosmética sin perfume.",
    porque: "BPA y ftalatos actúan como disruptores endocrinos y alteran tus hormonas.",
    impacto: () => 1,
  },
  {
    id: "masticar",
    pilar: "nutrición",
    titulo: "Come sin pantallas y despacio",
    como: "Siéntate a comer, sin móvil, y deja el cubierto entre bocados.",
    porque: "Comer despacio mejora la digestión y te ayuda a reconocer la saciedad real.",
    impacto: (r) => (r.objetivo === "perder_grasa" ? 2 : 1),
  },
];

export function planBiohacking(r: Respuestas): PlanBiohacking {
  const puntuados = DEFS.map((d) => ({ d, s: d.impacto(r) })).sort((a, b) => b.s - a.s);
  const todos: Habito[] = puntuados.map(({ d }, i) => {
    const { impacto: _i, ...h } = d;
    let como = h.como;
    if (h.id === "pasos") {
      const meta = { "<5k": 7000, "5-8k": 9000, "8-12k": 11000, ">12k": 12000 }[r.pasos];
      como = `Meta: ${meta.toLocaleString("es-ES")} pasos al día. ${como}`;
    }
    return { ...h, como, prioridad: i + 1 };
  });
  return {
    top3: todos.slice(0, 3),
    todos,
    rutina_manana: ["Agua con una pizca de sal al despertar", "10 min de luz solar fuera de casa", "Primer café 60-90 min después de despertar", "Desayuno con proteína (si haces 3 comidas)"],
    rutina_noche: ["Última comida 3 h antes de dormir", "Luces cálidas desde el atardecer", "Pantallas fuera 1 h antes", "Dormitorio a 17-20 °C y oscuro", `A la cama a las ${r.hora_dormir || "23:00"}`],
  };
}
