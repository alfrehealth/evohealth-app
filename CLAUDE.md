# CLAUDE.md · App EvoHealth

Instrucciones para cualquier sesión de Claude que trabaje en este repositorio.
Alfre (Alfre.Health) no es programador: háblale en español sencillo, directo y sin tecnicismos innecesarios.

## Qué es
App 100% automática: onboarding → plan de Alimentación, Entrenamiento, Biohacking y Plan hormonal.
Mismo concepto que la app de Método Health (repo `alfrehealth/metodo-health-app`), pero sin coach en medio:
el plan lo genera el motor de reglas (`src/engine/`), no una IA libre.

## Cómo está montado
- Cloudflare Worker (`src/worker.ts`) + base D1 (`migrations/`) + web estática (`public/`, JS sin framework).
- Motor puro en TypeScript (`src/engine/`), con tests en `test/` (`npm test`). Pásalos antes de proponer publicar.
- Marca: SOLO `public/theme.css` y `public/marca/`. Nunca colores escritos a mano en pantallas.

## Reglas (no negociables)
- **Nunca publicar sin «sí, publica» de Alfre.** Publicar = fusionar en `main` o lanzar «Desplegar». Trabaja en una rama y abre un PR.
- **Claves nunca en el repo ni por chat**: secretos de Cloudflare (`wrangler secret put`) o de GitHub. Nunca subir `.dev.vars`.
- **Datos de salud de clientes nunca en GitHub** (ni en tests ni en ejemplos con nombres reales).
- **Sin consejo médico**: el plan hormonal y el biohacking son estilo de vida. Siempre el aviso médico y el modo conservador con banderas.
- **Principios del Método**: Pareto, comida real (sin aceites de semillas ni ultraprocesados), proteína animal en cada comida,
  fuerza como base, sueño y luz. Fases Reset → Adherencia → Asentamiento → Estilo de vida.
- El cliente recibe el enlace y el código por separado; el código nunca va en la URL.
