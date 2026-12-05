import catalogo from "./data/ejercicios.json";
import type { EjercicioPlan, Fase, PlanEntreno, Respuestas, Sesion } from "./types";

interface Ej {
  id: string;
  nombre: string;
  grupos: string[];
  patron: string | null;
  equipo: string[];
  video?: string | null;
  tecnica: string[];
}
const CATALOGO = catalogo as Ej[];

const EQUIPO: Record<Respuestas["lugar"], Set<string> | null> = {
  gimnasio: null, // todo
  casa_material: new Set(["peso corporal", "gomas", "mancuernas", "barra de dominadas", "banco", "kettlebell", "comba", "cajón"]),
  // Sin material: peso corporal + unas gomas de resistencia (sin ellas no hay ejercicios de tirón en casa).
  sin_material: new Set(["peso corporal", "gomas"]),
};

// Ejercicios que no se dan a principiantes.
const AVANZADOS = /una-mano|lastre|pistol|palmada|dragon|toes-to-bar|anillas|sissy|murph|nordico|colgando|con-peso-adicional/;

// Lesiones → patrones/ids que se evitan.
const LESIONES: { clave: RegExp; evita: RegExp; nota: string }[] = [
  { clave: /rodilla|menisco|ligamento|lca/i, evita: /salto|zancada|pliometr|pistol|sissy|caidas|burpee/, nota: "Sin impactos ni zancadas por tu rodilla." },
  { clave: /hombro|manguito|clav[ií]cula/i, evita: /press-militar|fondos|pike|flexiones-con-palmada|landmine/, nota: "Sin press por encima de la cabeza ni fondos por tu hombro." },
  { clave: /espalda|lumbar|hernia|ci[aá]tica|disco/i, evita: /peso-muerto|good-morning|remo-con-barra|sentadilla-profunda-con-barra|swings/, nota: "Sin carga axial ni bisagra pesada por tu espalda." },
  { clave: /mu[nñ]eca/i, evita: /flexiones|plancha|burpee/, nota: "Sin apoyos sobre la muñeca." },
];

type Slot = { patron: string; alt?: string[]; principal?: boolean };

const SESIONES: Record<string, { nombre: string; enfoque: string; slots: Slot[]; final?: string }> = {
  fbA: { nombre: "Full body A", enfoque: "Fuerza básica de todo el cuerpo", slots: [{ patron: "sentadilla", principal: true }, { patron: "empuje horizontal", principal: true }, { patron: "tirón horizontal" }, { patron: "bisagra de cadera" }, { patron: "core" }] },
  fbB: { nombre: "Full body B", enfoque: "Cadena posterior y tirón", slots: [{ patron: "bisagra de cadera", principal: true }, { patron: "tirón vertical", principal: true }, { patron: "empuje vertical" }, { patron: "zancada y unilateral de pierna" }, { patron: "core" }] },
  fbC: { nombre: "Full body C", enfoque: "Unilateral + potencia", slots: [{ patron: "zancada y unilateral de pierna", principal: true }, { patron: "empuje horizontal" }, { patron: "tirón horizontal" }, { patron: "glúteo" }, { patron: "core" }], final: "sprints" },
  torsoA: { nombre: "Torso A", enfoque: "Empuje + tracción (superseries)", slots: [{ patron: "empuje horizontal", principal: true }, { patron: "tirón vertical", principal: true }, { patron: "empuje vertical" }, { patron: "tirón horizontal" }, { patron: "bíceps" }, { patron: "tríceps" }] },
  piernaA: { nombre: "Pierna A", enfoque: "Sentadilla, hip thrust y peso muerto rumano", slots: [{ patron: "sentadilla", principal: true }, { patron: "glúteo", principal: true }, { patron: "bisagra de cadera" }, { patron: "gemelo" }, { patron: "core" }] },
  torsoB: { nombre: "Torso B", enfoque: "Core, brazos y superseries", slots: [{ patron: "tirón horizontal", principal: true }, { patron: "empuje horizontal", principal: true }, { patron: "tirón vertical" }, { patron: "hombro (aislamiento)", alt: ["empuje vertical"] }, { patron: "bíceps" }, { patron: "core" }] },
  piernaB: { nombre: "Pierna B + potencia", enfoque: "Bisagra, unilateral y potencia", slots: [{ patron: "bisagra de cadera", principal: true }, { patron: "zancada y unilateral de pierna", principal: true }, { patron: "glúteo" }, { patron: "pliometría y cardio" }, { patron: "core" }], final: "sprints" },
  empuje: { nombre: "Empuje", enfoque: "Pecho, hombro y tríceps", slots: [{ patron: "empuje horizontal", principal: true }, { patron: "empuje vertical", principal: true }, { patron: "empuje horizontal" }, { patron: "hombro (aislamiento)", alt: ["empuje vertical"] }, { patron: "tríceps" }] },
  tiron: { nombre: "Tirón", enfoque: "Espalda y bíceps", slots: [{ patron: "tirón vertical", principal: true }, { patron: "tirón horizontal", principal: true }, { patron: "tirón vertical" }, { patron: "bíceps" }, { patron: "core" }] },
};

const SPLITS: Record<3 | 4 | 5, { nombre: string; sesiones: string[]; dias: number[] }> = {
  3: { nombre: "Full body × 3", sesiones: ["fbA", "fbB", "fbC"], dias: [0, 2, 4] },
  4: { nombre: "Torso / Pierna × 2", sesiones: ["torsoA", "piernaA", "torsoB", "piernaB"], dias: [0, 1, 3, 4] },
  5: { nombre: "Torso / Pierna + Empuje / Tirón / Pierna", sesiones: ["torsoA", "piernaA", "empuje", "tiron", "piernaB"], dias: [0, 1, 2, 4, 5] },
};

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

function disponibles(r: Respuestas): { lista: Ej[]; notas: string[] } {
  const eq = EQUIPO[r.lugar];
  const lesiones = LESIONES.filter((l) => r.lesiones && l.clave.test(r.lesiones));
  const lista = CATALOGO.filter((e) => {
    if (!e.patron) return false;
    if (eq && !e.equipo.every((x) => eq.has(x))) return false;
    if (r.nivel === "principiante" && AVANZADOS.test(e.id)) return false;
    if (lesiones.some((l) => l.evita.test(e.id))) return false;
    return true;
  });
  return { lista, notas: lesiones.map((l) => l.nota) };
}

const PREF_EQUIPO: Record<Respuestas["lugar"], Record<string, number>> = {
  gimnasio: { "barra y rack": 5, barra: 5, mancuernas: 4, máquina: 4, polea: 4, "barra de dominadas": 4, banco: 3, kettlebell: 3, lastre: 2, discos: 2, "peso corporal": 1, gomas: 0 },
  casa_material: { mancuernas: 4, kettlebell: 4, "barra de dominadas": 4, banco: 3, gomas: 2, "peso corporal": 1 },
  sin_material: { "peso corporal": 2, gomas: 1 },
};
const BASICOS = /sentadilla-(profunda|goblet|bulgara)|peso-muerto-(con-barra|rumano-con|con-barra-hexagonal)|press-banca|press-militar|dominadas-(normales|agarre|con-goma|negativas)|remo-con-barra|remo-unilateral-con-mancuerna|puente-de-gluteo-con-(barra|mancuerna)|zancada-con-barra|flexiones-con-peso-corporal|flexiones-inclinadas|flexiones-rodillas|jalon|sentadillas-bulgaras|sentadilla-peso-corporal|remo-peso-corporal|peso-muerto-rumano-peso/;
const RAROS = /isometric|sissy|tibiales|aperturas|dragon|caidas|mariposa|escapulares|supermanes/;

function puntuar(e: Ej, r: Respuestas, principal: boolean): number {
  const pref = PREF_EQUIPO[r.lugar];
  let s = Math.max(...e.equipo.map((x) => pref[x] ?? 0));
  if (BASICOS.test(e.id)) s += principal ? 4 : 1;
  if (RAROS.test(e.id)) s -= principal ? 4 : 1;
  if (r.nivel === "principiante" && /rodillas-apoyadas|inclinadas|con-goma|negativas|peso-corporal/.test(e.id)) s += 1;
  return s;
}

function dosis(r: Respuestas, principal: boolean, patron: string): Pick<EjercicioPlan, "series" | "reps" | "descanso_s" | "rir"> {
  const series = r.nivel === "principiante" ? 3 : principal && r.nivel === "avanzado" ? 4 : 3;
  if (patron === "core") return { series: 3, reps: "30-45 s o 10-15", descanso_s: 45, rir: "—" };
  if (patron === "pliometría y cardio") return { series: 4, reps: "20-30 s", descanso_s: 60, rir: "—" };
  if (principal && r.nivel !== "principiante") {
    // Fuerza en básicos (6-8; 4-6 en avanzados que ganan músculo/recomp).
    const reps = r.nivel === "avanzado" && r.objetivo !== "perder_grasa" ? "4-6" : "6-8";
    return { series, reps, descanso_s: 150, rir: "1-2" };
  }
  const reps = r.objetivo === "perder_grasa" ? "10-12" : "8-12";
  return { series, reps, descanso_s: principal ? 120 : 75, rir: r.nivel === "principiante" ? "2-3" : "1-2" };
}

export function planEntrenamiento(r: Respuestas, fase: Fase, conservador: boolean): PlanEntreno {
  // 5 días solo para intermedio/avanzado.
  const dias = (r.nivel === "principiante" && r.dias_entreno === 5 ? 4 : r.dias_entreno) as 3 | 4 | 5;
  const split = SPLITS[dias];
  const { lista, notas } = disponibles(r);
  const usados = new Set<string>();

  const sesiones: Sesion[] = split.sesiones.map((clave, i) => {
    const def = SESIONES[clave];
    const ejercicios: EjercicioPlan[] = [];
    def.slots.forEach((slot, j) => {
      const patrones = [slot.patron, ...(slot.alt || [])];
      const candidatos = lista.filter((e) => patrones.includes(e.patron!));
      if (!candidatos.length) return;
      // Mejor ejercicio disponible para su material y su nivel; variedad entre sesiones sin azar.
      const orden = [...candidatos].sort((a, b) => puntuar(b, r, !!slot.principal) - puntuar(a, r, !!slot.principal) || a.id.localeCompare(b.id));
      const elegido = orden.find((e) => !usados.has(e.id) && !ejercicios.some((x) => x.id === e.id)) || orden.find((e) => !ejercicios.some((x) => x.id === e.id)) || orden[0];
      usados.add(elegido.id);
      ejercicios.push({
        id: elegido.id,
        nombre: elegido.nombre,
        ...dosis(r, !!slot.principal, elegido.patron!),
        video: elegido.video,
        tecnica: elegido.tecnica,
      });
    });
    let final: string | undefined;
    if (def.final === "sprints" && !conservador && !(r.lesiones && /rodilla|tobillo/i.test(r.lesiones))) {
      final = r.nivel === "principiante" ? "Final: 5 sprints de 8 s en cuesta o bici, recuperando 90 s." : "Final: 6-8 sprints de 6-10 s a tope, recuperación completa (60-90 s).";
    } else if (def.final === "sprints") {
      final = "Final: 10 min de caminata rápida en cuesta.";
    }
    return {
      id: `s${i + 1}`,
      nombre: def.nombre,
      enfoque: def.enfoque,
      duracion_min: r.nivel === "principiante" ? 40 : 50,
      calentamiento: ["5 min de movilidad articular (cadera, hombros, tobillos)", "2 series ligeras del primer ejercicio"],
      ejercicios,
      final,
    };
  });

  const semana = DIAS.map((dia, d) => {
    const idx = split.dias.indexOf(d);
    return { dia, sesion: idx >= 0 ? sesiones[idx].id : null };
  });

  const pasos_meta = fase === "reset" ? 12000 : conservador ? 8000 : 10000;
  return {
    split: split.nombre,
    dias,
    semana,
    sesiones,
    progresion: [
      "Apunta peso y repeticiones de cada serie.",
      "Cuando llegues al tope del rango en todas las series con buena técnica, sube 2,5-5 % la carga.",
      "Deja 1-3 repeticiones en reserva (RIR): no vayas al fallo en cada serie.",
      "Cada 4 semanas, una semana de descarga: mismas series con 30 % menos de carga.",
      ...notas,
      ...(r.lugar === "sin_material" ? ["Material mínimo: un juego de gomas de resistencia (15-25 €). Con ellas tienes todos los ejercicios de tirón."] : []),
      ...(r.nivel === "principiante" && r.dias_entreno === 5 ? ["Empiezas con 4 días: cuando lleves 8 semanas constante, pasamos a 5."] : []),
    ],
    pasos_meta,
    cardio: "El cardio es complemento, no el eje: los pasos diarios hacen el trabajo. Nada de cardio lento interminable a diario.",
  };
}
