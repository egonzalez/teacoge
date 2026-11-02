import { z } from "zod";

export const invitationToken = z.string().regex(/^[a-f0-9]{64}$/, "El enlace no es válido; pide una nueva invitación.");
export const invitationCredentials = z.object({
  code: invitationToken,
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  verificationCode: z.string().regex(/^\d{6}$/, "Introduce el código de 6 cifras."),
});
export const invitationActivation = z.object({
  code: invitationToken,
  proof: invitationToken,
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres").max(128),
});

export function randomInvitationToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function randomVerificationCode() {
  // Rejection sampling avoids modulo bias.
  let number: number;
  do {
    number = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  } while (number >= 4294000000);
  return String(number % 1000000).padStart(6, "0");
}

export async function hashInvitationSecret(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}