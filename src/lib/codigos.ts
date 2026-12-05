// Enlaces, códigos de acceso y firmas. Solo Web Crypto (funciona igual en Cloudflare y en tests).

const ALFABETO_ID = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
// Sin 0/O, 1/I/L para que el código se dicte y se teclee sin errores.
const ALFABETO_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function aleatorio(alfabeto: string, n: number): string {
  const limite = Math.floor(256 / alfabeto.length) * alfabeto.length; // rechazo para no sesgar
  let s = "";
  while (s.length < n) {
    for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) {
      if (b < limite && s.length < n) s += alfabeto[b % alfabeto.length];
    }
  }
  return s;
}

/** Id del cliente para su enlace: e-<22 caracteres>. */
export const idCliente = () => "e-" + aleatorio(ALFABETO_ID, 22);

/** Código de acceso XXXX-XXXX. */
export const codigoAcceso = () => `${aleatorio(ALFABETO_CODIGO, 4)}-${aleatorio(ALFABETO_CODIGO, 4)}`;

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function hashCodigo(id: string, codigo: string, sal = ""): Promise<string> {
  const datos = new TextEncoder().encode(`${sal}:${id}:${codigo.trim().toUpperCase()}`);
  return hex(await crypto.subtle.digest("SHA-256", datos));
}

/** Comparación en tiempo constante. */
export function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function firmar(cuerpo: string, secreto: string): Promise<string> {
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(cuerpo)));
}
