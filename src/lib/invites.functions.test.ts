import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), updateUser: vi.fn(), listUsers: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (data: unknown) => data;
    const builder = {
      middleware: () => builder,
      inputValidator: (fn: typeof validate) => { validate = fn; return builder; },
      handler: (fn: (input: unknown) => unknown) => (input: { data?: unknown; context?: unknown } = {}) => fn({ ...input, data: validate(input.data) }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: mocks.from, rpc: mocks.rpc,
  auth: { admin: { listUsers: mocks.listUsers, updateUserById: mocks.updateUser } },
} }));

import { activateInvite, claimMyInvites, redeemInvite, verifyInviteEmail } from "./invites.functions";

beforeEach(() => vi.resetAllMocks());

describe("invitaciones: protección de aceptación", () => {
  it("entrar en la app no acepta invitaciones pendientes", async () => {
    expect(await claimMyInvites({})).toEqual({ granted: 0 });
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("el camino antiguo de aceptación no concede acceso", async () => {
    await expect(redeemInvite({ data: { code: "123456" } })).rejects.toThrow("valida el código");
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("no modifica contraseñas si no existe prueba de validación", async () => {
    const chain = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockResolvedValue({ data: [{ email: "person@example.com", expires_at: "2099-01-01", accepted_at: null }] }) };
    mocks.from.mockReturnValue(chain);
    mocks.rpc.mockResolvedValue({ data: false });
    await expect(activateInvite({ data: { code: "a".repeat(64), proof: "b".repeat(64), password: "test-password" } })).rejects.toThrow("Valida de nuevo");
    expect(mocks.listUsers).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("un código incorrecto no devuelve prueba de validación", async () => {
    mocks.rpc.mockResolvedValue({ data: false });
    await expect(verifyInviteEmail({ data: { code: "a".repeat(64), email: "person@example.com", verificationCode: "000000" } })).rejects.toThrow("incorrectos");
  });
});