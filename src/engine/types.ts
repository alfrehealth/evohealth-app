// Contrato del onboarding y del plan. Todo lo que pinta la app sale de aquí.

export type Sexo = "hombre" | "mujer";
export type Objetivo = "perder_grasa" | "ganar_musculo" | "recomposicion";
export type Nivel = "principiante" | "intermedio" | "avanzado";
export type Lugar = "gimnasio" | "casa_material" | "sin_material";
export type Fase = "reset" | "adherencia" | "asentamiento" | "estilo_de_vida";

export interface Respuestas {
  // Bloque 1 · Datos base
  nombre: string;
  email?: string;
  sexo: Sexo;
  edad: number;
  altura_cm: number;
  peso_kg: number;
  cintura_cm?: number;
  // Bloque 2 · Objetivo
  objetivo: Objetivo;
  peso_objetivo_kg?: number;
  plazo_semanas?: 8 | 12 | 16;
  // Bloque 3 · Alimentación
  comidas: 1 | 2 | 3;
  hora_despertar: string; // "07:00"
  hora_dormir: string; // "23:00"
  alergias: string[]; // lactosa, gluten, frutos_secos, marisco, huevo, pescado
  no_come?: string;
  tiempo_cocina: "poco" | "medio" | "mucho";
  // Bloque 4 · Entrenamiento
  nivel: Nivel;
  dias_entreno: 3 | 4 | 5;
  lugar: Lugar;
  lesiones?: string;
  pasos: "<5k" | "5-8k" | "8-12k" | ">12k";
  // Bloque 5 · Estilo de vida
  sueno_horas: number;
  sueno_calidad: 1 | 2 | 3 | 4 | 5;
  luz_manana: "nunca" | "a_veces" | "diario";
  pantallas_noche: boolean;
  estres: number; // 1-10
  horas_sentado: number;
  cafes: number;
  alcohol: "nunca" | "ocasional" | "semanal" | "diario";
  tabaco: boolean;
  // Bloque 6 · Hormonal
  hormonal: HormonalHombre | HormonalMujer;
  // Bloque 7 · Seguridad
  embarazo_lactancia?: boolean;
  medicacion?: boolean;
  medicacion_detalle?: string;
  diagnosticos: string[]; // diabetes, tiroides, tca, cardiovascular, hipertension
}

export interface HormonalHombre {
  tipo: "hombre";
  energia: number; // 1-5
  libido: number;
  recuperacion: number;
  animo: number;
  grasa_abdominal: number; // 1 = poca, 5 = mucha
}

export interface HormonalMujer {
  tipo: "mujer";
  ciclo: "regular" | "irregular" | "sin_ciclo";
  anticonceptivos: boolean;
  etapa: "fertil" | "perimenopausia" | "menopausia";
  sintomas_premenstruales: number; // 1-5
  energia: number;
  libido: number;
}

// ---------- Plan ----------

export interface Plan {
  version: string; // versión del motor
  creado: string; // ISO
  fase: Fase;
  modo_conservador: boolean;
  avisos: string[]; // para el cliente (p. ej. "revísalo con tu médico")
  resumen: Resumen;
  alimentacion: PlanAlimentacion;
  entrenamiento: PlanEntreno;
  biohacking: PlanBiohacking;
  hormonal: PlanHormonal;
}

export interface Resumen {
  saludo: string;
  objetivo_texto: string;
  claves: string[]; // 3 claves del plan (Pareto)
  kcal: number;
  proteina_g: number;
  comidas: number;
  dias_entreno: number;
  pasos_meta: number;
}

export interface Macros {
  kcal: number;
  proteina_g: number;
  grasa_g: number;
  carbohidrato_g: number;
}

export interface Opcion {
  nombre: string;
  ingredientes: string[]; // con cantidades
  proteina_g: number;
}

export interface Comida {
  id: string; // "desayuno" | "comida" | "cena" | "unica"
  nombre: string;
  hora: string;
  macros: Macros;
  opciones: Opcion[];
}

export interface PlanAlimentacion {
  macros: Macros;
  tmb: number;
  gasto: number;
  ventana: string; // "08:00 – 20:00"
  comidas: Comida[];
  reglas: string[]; // las 5 reglas de oro
  evitar: string[];
  lista_compra: { grupo: string; items: string[] }[];
}

export interface EjercicioPlan {
  id: string;
  nombre: string;
  series: number;
  reps: string;
  descanso_s: number;
  rir: string;
  video?: string | null;
  tecnica: string[];
  nota?: string;
}

export interface Sesion {
  id: string; // "s1"
  nombre: string; // "Torso A"
  enfoque: string;
  duracion_min: number;
  calentamiento: string[];
  ejercicios: EjercicioPlan[];
  final?: string; // sprints, core, etc.
}

export interface PlanEntreno {
  split: string;
  dias: number;
  semana: { dia: string; sesion: string | null }[]; // lunes..domingo
  sesiones: Sesion[];
  progresion: string[];
  pasos_meta: number;
  cardio: string;
}

export interface Habito {
  id: string;
  titulo: string;
  como: string;
  porque: string;
  pilar: "sueño" | "luz" | "movimiento" | "estrés" | "entorno" | "nutrición";
  prioridad: number; // 1 = máxima
}

export interface PlanBiohacking {
  top3: Habito[];
  todos: Habito[];
  rutina_manana: string[];
  rutina_noche: string[];
}

export interface PlanHormonal {
  perfil: string; // texto breve del perfil
  puntuacion?: number; // 0-100 (salud hormonal percibida)
  palancas: { titulo: string; acciones: string[] }[];
  ciclo?: { fase: string; dias: string; comer: string; entrenar: string }[];
  vigilar: string[];
  analiticas_recomendadas: string[];
  aviso: string;
}
