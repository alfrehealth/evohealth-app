import { describe, expect, it } from "vitest";
import { faseDesde, generarPlan, validarRespuestas, type Respuestas } from "../src/engine";
import { calcularMacros, tmb } from "../src/engine/alimentacion";

const base: Respuestas = {
  nombre: "Carlos Prueba",
  sexo: "hombre",
  edad: 35,
  altura_cm: 180,
  peso_kg: 85,
  objetivo: "perder_grasa",
  comidas: 3,
  hora_despertar: "07:00",
  hora_dormir: "23:00",
  alergias: [],
  tiempo_cocina: "medio",
  nivel: "intermedio",
  dias_entreno: 4,
  lugar: "gimnasio",
  pasos: "5-8k",
  sueno_horas: 6.5,
  sueno_calidad: 3,
  luz_manana: "nunca",
  pantallas_noche: true,
  estres: 7,
  horas_sentado: 9,
  cafes: 3,
  alcohol: "semanal",
  tabaco: false,
  hormonal: { tipo: "hombre", energia: 2, libido: 3, recuperacion: 2, animo: 3, grasa_abdominal: 4 },
  diagnosticos: [],
};

const mujer: Respuestas = {
  ...base,
  nombre: "Lucía Prueba",
  sexo: "mujer",
  edad: 32,
  altura_cm: 165,
  peso_kg: 62,
  objetivo: "recomposicion",
  hormonal: { tipo: "mujer", ciclo: "regular", anticonceptivos: false, etapa: "fertil", sintomas_premenstruales: 3, energia: 3, libido: 3 },
};

describe("validación", () => {
  it("acepta respuestas completas", () => expect(validarRespuestas(base)).toEqual([]));
  it("rechaza sexo y bloque hormonal que no cuadran", () => {
    expect(validarRespuestas({ ...base, sexo: "mujer" })).toContain("bloque hormonal no coincide con el sexo");
  });
  it("rechaza días de entreno fuera de 3-5", () => {
    expect(validarRespuestas({ ...base, dias_entreno: 6 as never }).length).toBeGreaterThan(0);
  });
});

describe("energía y macros", () => {
  it("Mifflin-St Jeor", () => {
    expect(tmb(base)).toBe(1805); // 850 + 1125 - 175 + 5
    expect(tmb(mujer)).toBe(1330); // 620 + 1031.25 - 160 - 161
  });
  it("déficit para perder grasa, superávit para ganar músculo", () => {
    const perder = calcularMacros(base, "adherencia", false);
    const ganar = calcularMacros({ ...base, objetivo: "ganar_musculo" }, "adherencia", false);
    expect(perder.macros.kcal).toBeLessThan(perder.gasto);
    expect(ganar.macros.kcal).toBeGreaterThan(ganar.gasto);
  });
  it("nunca por debajo del metabolismo basal", () => {
    const m = calcularMacros({ ...mujer, peso_kg: 48, altura_cm: 155, objetivo: "perder_grasa", pasos: "<5k" }, "reset", false);
    expect(m.macros.kcal).toBeGreaterThanOrEqual(m.tmb);
  });
  it("modo conservador suaviza el déficit", () => {
    const normal = calcularMacros(base, "adherencia", false);
    const cons = calcularMacros(base, "adherencia", true);
    expect(cons.macros.kcal).toBeGreaterThan(normal.macros.kcal);
  });
  it("las kcal cuadran con los macros (±60)", () => {
    for (const r of [base, mujer, { ...base, objetivo: "ganar_musculo" as const }]) {
      for (const f of ["reset", "adherencia"] as const) {
        const { macros: m } = calcularMacros(r, f, false);
        expect(Math.abs(m.proteina_g * 4 + m.grasa_g * 9 + m.carbohidrato_g * 4 - m.kcal)).toBeLessThanOrEqual(60);
      }
    }
  });
});

describe("plan de alimentación", () => {
  it.each([1, 2, 3] as const)("%i comidas → %i bloques con opciones", (n) => {
    const p = generarPlan({ ...base, comidas: n }, { fase: "adherencia" });
    expect(p.alimentacion.comidas).toHaveLength(n);
    p.alimentacion.comidas.forEach((c) => expect(c.opciones.length).toBeGreaterThanOrEqual(2));
  });
  it("Reset: sin patata, arroz, miel, pan ni yogur", () => {
    const p = generarPlan(base, { fase: "reset" });
    const texto = JSON.stringify(p.alimentacion.comidas).toLowerCase();
    for (const x of ["patata", "arroz", "miel", "masa madre", "yogur", "kéfir"]) expect(texto).not.toContain(x);
  });
  it("respeta alergias (huevo, lactosa, pescado)", () => {
    const p = generarPlan({ ...base, alergias: ["huevo", "lactosa", "pescado"] }, { fase: "adherencia" });
    const texto = JSON.stringify(p.alimentacion).toLowerCase();
    for (const x of ["huevo", "yogur", "queso", "salmón", "sardinas", "merluza", "mantequilla"]) expect(texto).not.toContain(x);
  });
  it("respeta lo que no come", () => {
    const p = generarPlan({ ...base, no_come: "hígado, cordero" }, { fase: "adherencia" });
    const texto = JSON.stringify(p.alimentacion).toLowerCase();
    expect(texto).not.toContain("hígado");
    expect(texto).not.toContain("cordero");
  });
  it("nunca aceites de semillas", () => {
    const texto = JSON.stringify(generarPlan(base, { fase: "estilo_de_vida" }).alimentacion.comidas).toLowerCase();
    for (const x of ["girasol", "canola", "soja", "margarina"]) expect(texto).not.toContain(x);
  });
  it("con banderas de seguridad, 1 comida pasa a 2", () => {
    const p = generarPlan({ ...base, comidas: 1, diagnosticos: ["diabetes"] }, { fase: "adherencia" });
    expect(p.alimentacion.comidas).toHaveLength(2);
    expect(p.modo_conservador).toBe(true);
  });
});

describe("plan de entrenamiento", () => {
  it.each([3, 4, 5] as const)("%i días → %i sesiones", (d) => {
    const p = generarPlan({ ...base, dias_entreno: d });
    expect(p.entrenamiento.sesiones).toHaveLength(d);
    expect(p.entrenamiento.semana.filter((x) => x.sesion)).toHaveLength(d);
    p.entrenamiento.sesiones.forEach((s) => expect(s.ejercicios.length).toBeGreaterThanOrEqual(4));
  });
  it("principiante con 5 días empieza con 4", () => {
    expect(generarPlan({ ...base, nivel: "principiante", dias_entreno: 5 }).entrenamiento.dias).toBe(4);
  });
  it("sin material: solo peso corporal y gomas, y todo con vídeo", () => {
    const p = generarPlan({ ...base, lugar: "sin_material" });
    p.entrenamiento.sesiones.forEach((s) => s.ejercicios.forEach((e) => expect(e.video).toBeTruthy()));
    const ids = p.entrenamiento.sesiones.flatMap((s) => s.ejercicios.map((e) => e.id)).join(" ");
    expect(ids).not.toMatch(/barra|mancuerna|maquina|polea/);
  });
  it("lesión de rodilla: sin saltos ni zancadas", () => {
    const p = generarPlan({ ...base, lesiones: "Me operé la rodilla", dias_entreno: 5 });
    const ids = p.entrenamiento.sesiones.flatMap((s) => s.ejercicios.map((e) => e.id)).join(" ");
    expect(ids).not.toMatch(/salto|zancada|pistol/);
  });
  it("no repite ejercicios dentro de una sesión", () => {
    const p = generarPlan({ ...base, dias_entreno: 5, lugar: "casa_material" });
    p.entrenamiento.sesiones.forEach((s) => {
      const ids = s.ejercicios.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });
});

describe("biohacking y hormonal", () => {
  it("top 3 prioriza lo que más falla", () => {
    const p = generarPlan({ ...base, tabaco: true });
    expect(p.biohacking.top3).toHaveLength(3);
    expect(p.biohacking.top3[0].id).toBe("tabaco");
  });
  it("hombre: palancas de la guía de testosterona", () => {
    const p = generarPlan(base);
    expect(p.hormonal.palancas.map((x) => x.titulo).join(" ")).toMatch(/Sol/);
    expect(p.hormonal.ciclo).toBeUndefined();
  });
  it("mujer con ciclo regular: plan por fases del ciclo", () => {
    const p = generarPlan(mujer);
    expect(p.hormonal.ciclo).toHaveLength(4);
  });
  it("mujer con anticonceptivos: sin plan por fases", () => {
    const p = generarPlan({ ...mujer, hormonal: { ...(mujer.hormonal as import("../src/engine").HormonalMujer), anticonceptivos: true } });
    expect(p.hormonal.ciclo).toBeUndefined();
  });
  it("siempre lleva el aviso médico", () => {
    expect(generarPlan(mujer).hormonal.aviso).toMatch(/médico/);
  });
});

describe("fases", () => {
  it("Reset 2 semanas, Adherencia 4, Asentamiento 3, luego Estilo de vida", () => {
    const ini = "2026-01-05T00:00:00Z";
    const en = (d: number) => faseDesde(ini, new Date(Date.parse(ini) + d * 864e5)).fase;
    expect(en(0)).toBe("reset");
    expect(en(13)).toBe("reset");
    expect(en(14)).toBe("adherencia");
    expect(en(41)).toBe("adherencia");
    expect(en(42)).toBe("asentamiento");
    expect(en(63)).toBe("estilo_de_vida");
  });
});
