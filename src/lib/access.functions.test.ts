import { describe, expect, it, vi, beforeEach } from "vitest";
const mocks = vi.hoisted(() => ({ from: vi.fn(), send: vi.fn(), userFrom: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (data: unknown) => data;
  const b = { middleware: () => b, inputValidator: (v: typeof validate) => { validate = v; return b; }, handler: (f: (i: unknown) => unknown) => (i: { data?: unknown }) => f({ ...i, data: validate(i.data), context: { userId: "owner", supabase: { from: mocks.userFrom } } }) };
  return b;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: mocks.send }));
import { shareAccess } from "./access.functions";

beforeEach(() => vi.resetAllMocks());
describe("parentesco de la invitación guardada", () => {
  it.each(["MOTHER", "FATHER"] as const)("guarda %s sin cambiar FAMILY ni el permiso", async (relation) => {
    const patientId = "12345678-1234-4234-8234-123456789012";
    const insert = vi.fn().mockResolvedValue({ error: null });
    const adminChain = { delete: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), ilike: vi.fn().mockResolvedValue({ error: null }), insert, select: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { first_name: "Persona" } }) };
    mocks.from.mockReturnValue(adminChain);
    mocks.send.mockResolvedValue({ sent: true });
    const ownerChain = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { id: patientId, created_by: "owner" } }) };
    mocks.userFrom.mockReturnValue(ownerChain);
    await shareAccess({ data: { patientId, email: "person@example.org", name: "Persona", surname: "Ejemplo", role: "FAMILY", relation, canWrite: false } });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ role: "FAMILY", relation, can_write: false, patient_id: patientId }));
  });
});