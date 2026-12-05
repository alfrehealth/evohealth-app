// Utilidades compartidas por todas las pantallas.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
export const logo = () => `<img class="logo" src="/marca/logo.svg" alt="EvoHealth">`;
// Guardado local de accesos (un móvil puede tener más de un plan: p. ej. el coach probando).
export const accesos = {
  todos: () => JSON.parse(localStorage.getItem("evo_accesos") || "{}"),
  get: (id) => accesos.todos()[id],
  set: (id, codigo) => localStorage.setItem("evo_accesos", JSON.stringify({ ...accesos.todos(), [id]: codigo })),
  ultimo: () => localStorage.getItem("evo_ultimo"),
  marcarUltimo: (id) => localStorage.setItem("evo_ultimo", id),
};
