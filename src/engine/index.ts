import { planAlimentacion } from "./alimentacion";
import { planBiohacking } from "./biohacking";
import { planEntrenamiento } from "./entrenamiento";
import { planHormonal } from "./hormonal";
import type { Fase, Plan, Respuestas } from "./types";

export * from "./types";
export const VERSION_MOTOR = "1.0.0";

const DIAGNOSTICOS_ROJOS = ["diabetes", "tiroides", "tca", "cardiovascular", "hipertension"];

/** Fase del método según las semanas desde el inicio: Reset 2 · Adherencia 4 · Asentamiento 3 · Estilo de vida. */
export function faseDesde(inicioISO: string, hoy = new Date()): { fase: Fase; semana: number } {
  const dias = Math.floor((hoy.getTime() - new Date(inicioISO).getTime()) / 864e5);
  const semana = Math.max(1, Math.floor(dias / 7) + 1);
  const fase: Fase = semana <= 2 ? "reset" : semana <= 6 ? "adherencia" : semana <= 9 ? "asentamiento" : "estilo_de_vida";
  return { fase, semana };
}

export function banderasSeguridad(r: Respuestas): string[] {
  const b: string[] = [];
  if (r.embarazo_lactancia) b.push("embarazo_lactancia");
  if (r.medicacion) b.push("medicacion");
  r.diagnosticos.filter((d) => DIAGNOSTICOS_ROJOS.includes(d)).forEach((d) => b.push(d));
  const imc = r.peso_kg / (r.altura_cm / 100) ** 2;
  if (imc < 18.5) b.push("imc_bajo");
  if (r.edad < 18) b.push("menor_de_edad");
  return b;
}

/** Comprueba que las respuestas son coherentes. Devuelve la lista de errores (vacía = válidas). */
export function validarRespuestas(r: Partial<Respuestas>): string[] {
  const e: string[] = [];
  const num = (v: unknown, min: number, max: number, campo: string) => {
    if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) e.push(`${campo} fuera de rango (${min}-${max})`);
  };
  if (!r.nombre || !String(r.nombre).trim()) e.push("nombre obligatorio");
  if (r.sexo !== "hombre" && r.sexo !== "mujer") e.push("sexo obligatorio");
  num(r.edad, 14, 95, "edad");
  num(r.altura_cm, 120, 230, "altura");
  num(r.peso_kg, 35, 300, "peso");
  if (!["perder_grasa", "ganar_musculo", "recomposicion"].includes(r.objetivo as string)) e.push("objetivo obligatorio");
  if (![1, 2, 3].includes(r.comidas as number)) e.push("comidas debe ser 1, 2 o 3");
  if (![3, 4, 5].includes(r.dias_entreno as number)) e.push("días de entreno debe ser 3, 4 o 5");
  if (!["principiante", "intermedio", "avanzado"].includes(r.nivel as string)) e.push("nivel obligatorio");
  if (!["gimnasio", "casa_material", "sin_material"].includes(r.lugar as string)) e.push("lugar obligatorio");
  if (!r.hormonal || r.hormonal.tipo !== r.sexo) e.push("bloque hormonal no coincide con el sexo");
  if (!Array.isArray(r.diagnosticos)) e.push("diagnósticos obligatorio");
  if (!Array.isArray(r.alergias)) e.push("alergias obligatorio");
  return e;
}

const OBJ_TXT = {
  perder_grasa: "Perder grasa manteniendo músculo",
  ganar_musculo: "Ganar músculo con la mínima grasa",
  recomposicion: "Recomposición: menos grasa y más músculo a la vez",
};

export function generarPlan(r: Respuestas, opciones: { fase?: Fase; hoy?: Date } = {}): Plan {
  const errores = validarRespuestas(r);
  if (errores.length) throw new Error("Respuestas no válidas: " + errores.join("; "));
  const fase = opciones.fase || "reset";
  const banderas = banderasSeguridad(r);
  const conservador = banderas.length > 0;

  const alimentacion = planAlimentacion(r, fase, conservador);
  const entrenamiento = planEntrenamiento(r, fase, conservador);
  const biohacking = planBiohacking(r);
  const hormonal = planHormonal(r);

  const avisos: string[] = [];
  if (conservador) avisos.push("Has marcado alguna situación de salud: tu plan está en modo conservador. Revísalo con tu médico antes de empezar.");
  if (r.embarazo_lactancia) avisos.push("Durante el embarazo o la lactancia no se aplica déficit calórico ni ayunos. Sigue las indicaciones de tu matrona o ginecólogo.");
  if (r.comidas === 1 && conservador) avisos.push("Por tu situación de salud te proponemos 2 comidas en lugar de 1.");

  const nombre = r.nombre.trim().split(/\s+/)[0];
  const claves = [
    `${alimentacion.macros.proteina_g} g de proteína al día, repartidos en ${alimentacion.comidas.length} ${alimentacion.comidas.length === 1 ? "comida" : "comidas"}`,
    `${entrenamiento.dias} entrenos de fuerza a la semana (${entrenamiento.split})`,
    biohacking.top3[0].titulo,
  ];

  return {
    version: VERSION_MOTOR,
    creado: (opciones.hoy || new Date()).toISOString(),
    fase,
    modo_conservador: conservador,
    avisos,
    resumen: {
      saludo: `${nombre}, este es tu plan EvoHealth.`,
      objetivo_texto: OBJ_TXT[r.objetivo],
      claves,
      kcal: alimentacion.macros.kcal,
      proteina_g: alimentacion.macros.proteina_g,
      comidas: alimentacion.comidas.length,
      dias_entreno: entrenamiento.dias,
      pasos_meta: entrenamiento.pasos_meta,
    },
    alimentacion: embarazoSinDeficit(r, alimentacion),
    entrenamiento,
    biohacking,
    hormonal,
  };
}

function embarazoSinDeficit(r: Respuestas, a: ReturnType<typeof planAlimentacion>) {
  if (!r.embarazo_lactancia) return a;
  // Sin déficit: kcal al menos el gasto estimado.
  const extra = Math.max(0, a.gasto - a.macros.kcal);
  if (!extra) return a;
  return { ...a, macros: { ...a.macros, kcal: a.gasto, carbohidrato_g: a.macros.carbohidrato_g + Math.round(extra / 4) } };
}
