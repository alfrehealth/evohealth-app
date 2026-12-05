import type { HormonalHombre, HormonalMujer, PlanHormonal, Respuestas } from "./types";

const AVISO =
  "Este plan trabaja con hábitos y estilo de vida. No diagnostica ni sustituye a tu médico. Si tienes síntomas que te preocupan o tomas medicación, revisa cualquier cambio con un profesional sanitario.";

// Palancas basadas en la guía de Alfre «Aumentar testosterona y optimizar la recuperación de forma natural».
const P_HOMBRE = {
  sol: { titulo: "☀️ Sol directo cada día", acciones: ["10 min al despertar, sin gafas de sol ni cristales", "20-30 min de luz directa a mediodía (piel y ojos), haciendo otras cosas", "10 min al atardecer"] },
  sueno: { titulo: "🛌 Sueño profundo", acciones: ["7-9 horas reales cada noche", "Oscuridad total y dormitorio a 18-20 °C", "Cero cafeína 8-10 h antes de dormir", "Sin pantallas la última hora; luz roja y respiración"] },
  fuerza: { titulo: "🏋️ Fuerza pesada + sprints", acciones: ["Básicos (sentadilla, peso muerto, presses, dominadas, remos) en 3-8 repeticiones", "Descansos de 2-3 min en los básicos", "1-2 veces por semana: 5-8 sprints de 6-10 s con recuperación completa", "Sin sobreentrenar: la recuperación es donde construyes"] },
  nutricion: { titulo: "🥩 Comer para fabricar hormonas", acciones: ["Proteína animal en cada comida: carne roja de pasto, pescado azul, huevos enteros", "Órganos (hígado) 1-2 veces por semana y marisco (ostras, mejillones) por zinc", "Grasa de calidad: AOVE, aguacate, yemas, mantequilla de pasto. Nada de dietas bajas en grasa", "Fuera aceites de semillas, azúcar industrial y alcohol frecuente"] },
  disruptores: { titulo: "☢️ Fuera disruptores endocrinos", acciones: ["Bebe en vidrio o acero y filtra el agua", "No calientes comida en plástico", "Cosmética y desodorante sin perfumes ni aluminio", "Ventila la casa a diario; menos ambientadores y limpiadores agresivos"] },
  estres: { titulo: "🧊 Estrés controlado a tu favor", acciones: ["Ducha fría al final (30 s → 2-3 min)", "Sauna o calor 2-3 veces por semana si tienes acceso", "5 min de respiración 4-6 al día para bajar cortisol"] },
};

function hombre(r: Respuestas, h: HormonalHombre): PlanHormonal {
  const escala = [h.energia, h.libido, h.recuperacion, h.animo, 6 - h.grasa_abdominal];
  const puntuacion = Math.round(((escala.reduce((a, b) => a + b, 0) - 5) / 20) * 100);
  // Orden de palancas según lo que más falla.
  const orden: (keyof typeof P_HOMBRE)[] = [];
  if (r.sueno_horas < 7 || r.sueno_calidad <= 3 || h.recuperacion <= 2) orden.push("sueno");
  if (r.luz_manana !== "diario") orden.push("sol");
  if (h.grasa_abdominal >= 4 || r.alcohol === "diario" || r.alcohol === "semanal") orden.push("nutricion");
  if (r.estres >= 7 || h.animo <= 2) orden.push("estres");
  (["fuerza", "sueno", "sol", "nutricion", "estres", "disruptores"] as const).forEach((k) => orden.includes(k) || orden.push(k));

  const perfil =
    puntuacion >= 70
      ? "Tu salud hormonal percibida es buena. El objetivo es protegerla y exprimir rendimiento."
      : puntuacion >= 45
        ? "Hay margen claro de mejora. Con sueño, sol, fuerza y comida real deberías notar energía y libido en 3-6 semanas."
        : "Tus respuestas apuntan a energía, libido o recuperación bajas. Empieza por las dos primeras palancas y valora una analítica con tu médico.";

  const vigilar = [
    "Energía, libido y calidad de las erecciones matutinas (1-5, cada semana)",
    "Recuperación entre entrenos y fuerza en los básicos",
    "Perímetro de cintura cada 2 semanas",
  ];
  if (puntuacion < 45) vigilar.push("Si tras 8 semanas aplicando el plan no mejora, consulta con tu médico.");
  return {
    perfil,
    puntuacion,
    palancas: orden.map((k) => P_HOMBRE[k]),
    vigilar,
    analiticas_recomendadas: ["Testosterona total y libre", "SHBG", "LH y FSH", "Estradiol", "Vitamina D (25-OH)", "Ferritina y hemograma", "TSH y T4 libre", "Glucosa en ayunas y HbA1c", "Perfil lipídico"],
    aviso: AVISO,
  };
}

const CICLO = [
  { fase: "Menstrual", dias: "Días 1-5", comer: "Más hierro (carne roja, hígado, mejillones) y alimentos calientes. Más hidratos si tienes hambre.", entrenar: "Baja intensidad si te sientes sin energía: técnica, movilidad y paseos. Si te encuentras bien, entrena normal." },
  { fase: "Folicular", dias: "Días 6-13", comer: "Tu mejor momento para tolerar hidratos alrededor del entreno.", entrenar: "Ventana de fuerza: sube cargas y busca récords." },
  { fase: "Ovulatoria", dias: "Días 14-16", comer: "Proteína alta y mucha verdura y fruta.", entrenar: "Máxima fuerza y potencia. Cuida el calentamiento: más laxitud ligamentosa." },
  { fase: "Lútea", dias: "Días 17-28", comer: "Sube 100-200 kcal si tienes más hambre (proteína y grasa). Magnesio de alimentos: cacao puro, frutos secos, verduras de hoja.", entrenar: "Mantén la fuerza con algo más de descanso. Final de fase: baja volumen si hay síntomas." },
];

function mujer(r: Respuestas, h: HormonalMujer): PlanHormonal {
  const palancas: PlanHormonal["palancas"] = [];
  let perfil: string;
  let ciclo: PlanHormonal["ciclo"];
  const vigilar = ["Energía y ánimo (1-5, cada semana)", "Calidad del sueño", "Perímetro de cintura cada 2 semanas"];

  if (h.etapa === "fertil" && h.ciclo === "regular" && !h.anticonceptivos) {
    perfil = "Ciclo regular: vamos a sincronizar comida y entreno con tus fases para rendir más y sufrir menos.";
    ciclo = CICLO;
    vigilar.unshift("Duración del ciclo y síntomas premenstruales (apúntalos en la app)");
  } else if (h.etapa === "fertil" && h.anticonceptivos) {
    perfil = "Con anticonceptivos hormonales no hay fases naturales que seguir: tu plan se centra en energía estable, fuerza y sueño.";
  } else if (h.etapa === "fertil") {
    perfil = "Ciclo irregular o ausente: la prioridad es comer lo suficiente, dormir y bajar estrés. Coméntalo con tu ginecólogo.";
    palancas.push({ titulo: "🍽️ Energía suficiente", acciones: ["Nada de déficits agresivos: tu plan ya lo tiene en cuenta", "Hidratos reales alrededor del entreno", "No hagas ayunos largos mientras el ciclo no sea regular"] });
    vigilar.unshift("Si llevas más de 3 meses sin regla, consulta con tu ginecólogo");
  } else if (h.etapa === "perimenopausia") {
    perfil = "Perimenopausia: la fuerza, la proteína y el sueño son tus tres palancas principales.";
  } else {
    perfil = "Menopausia: fuerza para hueso y músculo, proteína alta y sueño como base.";
  }

  palancas.push(
    { titulo: "🏋️ Fuerza como prioridad", acciones: ["2-4 sesiones de fuerza por semana con cargas progresivas", "Más músculo = mejor sensibilidad a la insulina y huesos más fuertes", ...(h.etapa !== "fertil" ? ["Impactos ligeros (saltos suaves) si no hay contraindicación, por la salud ósea"] : [])] },
    { titulo: "🥩 Proteína y densidad nutricional", acciones: ["Proteína animal en cada comida", "Hígado o mejillones 1-2 veces por semana (hierro, B12)", "Grasas de calidad: no recortes la grasa", "Lácteos de calidad o pescado pequeño con espina por el calcio"] },
    { titulo: "🛌 Sueño y luz", acciones: ["Luz solar al despertar", "7-9 h con horario regular", "Dormitorio fresco (clave si hay sofocos)", "Cafeína solo por la mañana"] },
    { titulo: "🧘 Estrés y cortisol", acciones: ["5 min de respiración al día", "Caminar al aire libre", "Si el estrés es alto, el frío extremo y los ayunos largos, mejor más adelante"] },
    { titulo: "☢️ Menos disruptores", acciones: ["Vidrio o acero para beber y calentar comida", "Cosmética sin perfumes", "Ventila la casa a diario"] },
  );
  if (h.etapa !== "fertil") {
    vigilar.push("Sofocos y despertares nocturnos: alcohol, cafeína tardía y cenas copiosas los empeoran");
  }
  if (h.sintomas_premenstruales >= 4) vigilar.push("Síntomas premenstruales intensos: coméntalo con tu ginecólogo");

  const puntuacion = Math.round(((h.energia + h.libido + (6 - h.sintomas_premenstruales) - 3) / 12) * 100);
  return {
    perfil,
    puntuacion,
    palancas,
    ciclo,
    vigilar,
    analiticas_recomendadas: ["Hemograma y ferritina", "Vitamina D (25-OH)", "TSH y T4 libre", "Glucosa en ayunas, insulina y HbA1c", "Perfil lipídico", ...(h.etapa === "fertil" && h.ciclo !== "regular" ? ["Hormonas sexuales (según indique tu ginecólogo)"] : [])],
    aviso: AVISO,
  };
}

export function planHormonal(r: Respuestas): PlanHormonal {
  return r.hormonal.tipo === "hombre" ? hombre(r, r.hormonal) : mujer(r, r.hormonal);
}
