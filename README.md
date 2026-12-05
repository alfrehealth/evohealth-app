# App EvoHealth

App de salud y fitness 100% automática, basada en el Método Health.
El cliente abre la app, responde el onboarding (~5 min) y recibe al momento su plan de
**Alimentación**, **Entrenamiento**, **Biohacking** y **Plan hormonal**. Todo en la nube (Cloudflare).

---

## Cómo funciona

```
Cliente ── /empezar (7 bloques de preguntas) ──► POST /api/alta ──► Motor de reglas ──► Base D1
                                                                         │                 │
                                                        plantillas del Método Health        ├─► /p/<id>  (su app, con código)
                                                        + catálogo de 173 ejercicios        └─► /api/coach/* + webhook ─► tu panel
```

- **Enlace + código** (como en Método Health): cada cliente tiene `/p/<id>` y un código `XXXX-XXXX`.
  El código se guarda en su móvil; si entra desde otro, se lo pide.
- **Fases automáticas**: Reset (semanas 1-2) → Adherencia (3-6) → Asentamiento (7-9) → Estilo de vida.
  Al cambiar de fase el plan se regenera solo.
- **Si edita sus respuestas** (objetivo, comidas, días…) el plan se rehace al momento y te llega una alerta.
- **Modo conservador**: si marca embarazo/lactancia, medicación o un diagnóstico, el déficit se suaviza,
  1 comida pasa a 2, no hay sprints y se le recomienda revisar el plan con su médico. Te llega una alerta.

## El motor (`src/engine/`)

| Archivo | Qué decide |
|---|---|
| `alimentacion.ts` | Kcal (Mifflin-St Jeor × actividad ± objetivo), macros, reparto en 1/2/3 comidas, 4 opciones por comida, lista de la compra. Reset sin tubérculos, cereales, lácteos (salvo curado) ni frutos secos. Respeta alergias y lo que no come. |
| `entrenamiento.ts` | Split por días (3 = Full body, 4 = Torso/Pierna, 5 = Torso/Pierna + Empuje/Tirón/Pierna), ejercicios del catálogo según material, nivel y lesiones, series/reps/RIR por objetivo, sprints finales. |
| `biohacking.ts` | Puntúa 13 hábitos según sus respuestas y elige los 3 de más impacto (Pareto). |
| `hormonal.ts` | Hombre: palancas de la guía de testosterona (sol, sueño, fuerza + sprints, nutrición, disruptores, frío/calor), ordenadas por lo que más falla. Mujer: según etapa, ciclo y anticonceptivos; plan por fases del ciclo si es regular. |
| `index.ts` | Validación, banderas de seguridad, fases y montaje del plan. |
| `data/ejercicios.json` | Copia del catálogo de ejercicios de Método Health (vídeo + técnica). |

Los valores (déficit, proteína, reparto…) son de partida: **ajústalos tú** y los tests dirán si algo se rompe.

## Tu panel

No hay panel nuevo. Tu panel lee estos endpoints con la cabecera `x-coach: <COACH_TOKEN>`:

| Endpoint | Devuelve |
|---|---|
| `GET /api/coach/clientes` | Todos los clientes con fase, semana, resumen del plan, alertas de seguridad, último registro y `url_ver_como_cliente`. |
| `GET /api/coach/clientes/<id>` | Ficha: respuestas del onboarding, plan completo, historial de versiones y alertas. |
| `GET /api/coach/alertas` | Alertas sin leer (seguridad, cambio de objetivo). |

- **Ver como cliente**: abre `/p/<id>#coach`. Ves exactamente su app, en solo lectura (banda amarilla arriba).
  La primera vez pide el token de coach y lo guarda en ese navegador.
- **Webhook**: si configuras `PANEL_WEBHOOK_URL`, cada plan nuevo, actualizado o con cambio de fase se envía
  ahí en JSON, firmado con HMAC-SHA256 en la cabecera `x-evohealth-firma` (secreto `PANEL_WEBHOOK_SECRET`).
- Mientras tanto, `/coach` es una vista mínima de referencia con la lista de clientes y alertas.

## Marca

Todo el aspecto sale de **`public/theme.css`** (colores y tipografías) y **`public/marca/`** (logo e iconos).
Ninguna pantalla tiene colores escritos a mano. Con el kit de EvoHealth: cambia las variables, sustituye
`logo.svg` e `icono-*.png`, deja las fuentes en `public/fuentes/` y descomenta los `@font-face`.

---

## Puesta en marcha (una vez)

1. **Cloudflare** (la misma cuenta de Método Health):
   - `npx wrangler d1 create evohealth` → copia el `database_id` en `wrangler.jsonc`.
   - Secretos: `npx wrangler secret put COACH_TOKEN` (una frase larga), `CODIGO_SAL` (otra), y si quieres
     el webhook, `PANEL_WEBHOOK_URL` y `PANEL_WEBHOOK_SECRET`.
2. **GitHub** → Settings → Secrets → Actions: `CLOUDFLARE_API_TOKEN` (permisos Workers Scripts y D1: Editar)
   y `CLOUDFLARE_ACCOUNT_ID`.
3. **Publicar**: GitHub → Actions → «Desplegar» → Run workflow (aplica migraciones y publica).
4. **Dominio** (opcional): en Cloudflare, Workers → evohealth → Settings → Domains → p. ej. `app.evohealth.es`.

## Desarrollo

```bash
npm ci
npm test                 # motor (29 tests)
npm run typecheck
npm run db:local         # base de datos local
npx wrangler dev         # http://localhost:8787  (crea .dev.vars con COACH_TOKEN=… para probar /coach)
npx tsx scripts/ejemplo.ts adherencia   # imprime un plan de ejemplo
```

## Pendiente (siguientes PR)

- Kit de marca de EvoHealth (colores, tipografías, logo).
- Subir fotos de progreso y analíticas (R2) y resumen de analíticas con IA.
- Textos personalizados con Claude (bienvenida, explicación del plan) dentro de los límites del motor.
- Conexión real con tu panel de Método Health (tarjeta «EvoHealth» leyendo `/api/coach/clientes`).
- Pagos (Stripe) si la app es de pago, y versión en App Store / Google Play (Capacitor).
- Datos cifrados en reposo, como en Método Health.
