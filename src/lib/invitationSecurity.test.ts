import { describe, expect, it } from "vitest";
import { hashInvitationSecret, invitationActivation, invitationCredentials, randomInvitationToken, randomVerificationCode } from "./invitationSecurity";

describe("validación de invitaciones", () => {
  it("usa enlace y código independientes en el mismo correo", async () => {
    const token = randomInvitationToken();
    const code = randomVerificationCode();
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(code).toMatch(/^\d{6}$/);
    expect(token).not.toContain(code);
    expect(await hashInvitationSecret(`${token}:${code}`)).not.toBe(code);
  });
  it("exige correo y código para verificar", () => {
    const token = "a".repeat(64);
    expect(invitationCredentials.safeParse({ code: token, email: "persona@example.com" }).success).toBe(false);
    expect(invitationCredentials.safeParse({ code: token, email: "otro", verificationCode: "123456" }).success).toBe(false);
    expect(invitationCredentials.parse({ code: token, email: "PERSONA@example.com", verificationCode: "123456" }).email).toBe("persona@example.com");
  });
  it("exige prueba de verificación y contraseña incluso para cuentas existentes", () => {
    const code = "a".repeat(64);
    expect(invitationActivation.safeParse({ code, password: "valid-password" }).success).toBe(false);
    expect(invitationActivation.safeParse({ code, proof: "b".repeat(64), password: "123" }).success).toBe(false);
    expect(invitationActivation.safeParse({ code, proof: "b".repeat(64), password: "valid-password" }).success).toBe(true);
  });
});