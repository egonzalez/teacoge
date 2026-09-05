import { supabase } from "@/integrations/supabase/client";

export type Payload = Record<string, unknown>;
type Res = { error: { message: string } | null };

interface Builder {
  insert(values: Payload): PromiseLike<Res>;
  update(values: Payload): { eq(column: string, value: string): PromiseLike<Res> };
  delete(): { eq(column: string, value: string): PromiseLike<Res> };
}

const from = (table: string): Builder =>
  (supabase as unknown as { from: (t: string) => Builder }).from(table);

export async function insertLog(table: string, values: Payload) {
  const { error } = await from(table).insert(values);
  if (error) throw new Error(error.message);
}

export async function updateLog(table: string, id: string, values: Payload) {
  const { error } = await from(table).update(values).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteLog(table: string, id: string) {
  const { error } = await from(table).delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export function toInputValue(iso: unknown) {
  if (typeof iso !== "string" || !iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromInputValue(value: string) {
  return value ? new Date(value).toISOString() : null;
}
