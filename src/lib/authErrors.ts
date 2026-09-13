/** Traduce al español los mensajes de error que llegan del sistema de acceso. */
const MAP: { test: RegExp; text: string }[] = [
  { test: /invalid login credentials/i, text: "El correo o la contraseña no son correctos." },
  { test: /email not confirmed/i, text: "Tienes que confirmar tu correo antes de entrar." },
  { test: /already registered|already exists|user already/i, text: "Ya existe una cuenta con este correo." },
  { test: /password should be at least/i, text: "La contraseña debe tener al menos 6 caracteres." },
  { test: /unable to validate email|invalid email/i, text: "El correo no es válido." },
  { test: /rate limit|too many requests/i, text: "Demasiados intentos. Prueba de nuevo en unos minutos." },
  { test: /expired/i, text: "El enlace ha caducado. Pide uno nuevo." },
  { test: /same password/i, text: "La contraseña nueva debe ser distinta de la anterior." },
  { test: /user not found/i, text: "No hay ninguna cuenta con ese correo." },
  { test: /network|failed to fetch|fetch failed/i, text: "No hay conexión. Revisa tu red e inténtalo otra vez." },
  { test: /unsupported provider/i, text: "Esta forma de acceso no está disponible." },
];

/** Palabras que indican que el mensaje ya está escrito en español. */
const SPANISH = /[áéíóúñ¿¡]|\b(no|se|de|la|el|tu|con|para|correo|contraseña|cuenta|acceso|enlace|persona|usuario)\b/i;

export function authErrorText(err: unknown, fallback: string) {
  const raw = err instanceof Error ? err.message.trim() : "";
  if (!raw) return fallback;
  const hit = MAP.find((m) => m.test.test(raw));
  if (hit) return hit.text;
  return SPANISH.test(raw) ? raw : fallback;
}
