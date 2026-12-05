// Genera un plan de ejemplo: npx tsx scripts/ejemplo.ts
import { generarPlan, type Respuestas } from "../src/engine";
const r: Respuestas = { nombre: "Carlos", sexo: "hombre", edad: 35, altura_cm: 180, peso_kg: 85, objetivo: "perder_grasa", comidas: 2, hora_despertar: "07:00", hora_dormir: "23:00", alergias: [], tiempo_cocina: "poco", nivel: "intermedio", dias_entreno: 4, lugar: "gimnasio", pasos: "5-8k", sueno_horas: 6.5, sueno_calidad: 3, luz_manana: "nunca", pantallas_noche: true, estres: 7, horas_sentado: 9, cafes: 3, alcohol: "semanal", tabaco: false, hormonal: { tipo: "hombre", energia: 2, libido: 3, recuperacion: 2, animo: 3, grasa_abdominal: 4 }, diagnosticos: [] };
const fase = (process.argv[2] as never) || "adherencia";
console.log(JSON.stringify(generarPlan(r, { fase }), null, 1));
