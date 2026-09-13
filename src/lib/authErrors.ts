/** Traduce al español los mensajes de error que llegan del sistema de acceso. */
const MAP: { test: RegExp; text: string }[] = [
  { test: /invalid login credentials/i, text: "El correo o la contraseña no son correctos." },
  { test: /email not confirmed/i, text: "Tienes que confirmar tu correo antes de entrar." },
  { test: /already registered|already exists|user already/i, text: "Ya existe una cuenta con este correo." },
  { test: /password should be at least/i, text: "La contraseña debe tener al menos 6 caracteres." },
  { test: /unable to validate email|invalid email/i, text: "El correo no es válido." },
  { test: /email rate limit|too many requests|rate limit/i, text: "Demasiados intentos. Prueba de nuevo en unos minutos." },
  { test: /token has expired|invalid or has expired|expired/i, text: "El enlace ha caducado. Pide uno nuevo." },
  { test: /same password/i, text: "La contraseña nueva debe ser distinta de la anterior." },
  { test: /user not found/i, text: "No hay ninguna cuenta con ese correo." },
  { test: /network|fetch failed|failed to fetch/i, text: "No hay conexión. Revisa tu red e inténtalo otra vez." },
  { test: /unsupported provider/i, text: "Esta forma de acceso no está disponible." },
];

export function authErrorText(err: unknown, fallback: string) {
  const raw = err instanceof Error ? err.message : "";
  if (!raw) return fallback;
  const hit = MAP.find((m) => m.test.test(raw));
  if (hit) return hit.text;
  // Si el mensaje viene en inglés, mostramos el texto de respaldo en español.
  return /[áéíóúñ¿¡]/i.test(raw) || /^[^a-z]*$/i.test(raw) ? raw : /\s/.test(raw) && !/[a-z]/i.test(raw) ? raw : looksSpanish(raw) ? raw : fallback;
}

function looksSpanish(text: string) {
  return /\b(no|se|de|la|el|tu|con|para|correo|contraseña|cuenta|acceso|enlace)\b/i.test(text);
}
