import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { roleIdentity } from "@/lib/roles";
import { useAuth } from "@/hooks/useAuth";
import { useIsGuardian } from "@/hooks/useRole";


/** Buscador de madres y padres para terapeutas, docentes y administradores. */
export function FamilySearch({
  patients,
  isAdmin,
  value,
  onChange,
}: {
  patients: { id: string; created_by: string }[];
  isAdmin: boolean;
  value: string;
  onChange: (ownerId: string, patientIds: Set<string> | null) => void;
}) {
  const [term, setTerm] = useState("");
  const { user } = useAuth();
  const { isGuardian, loading: guardianLoading } = useIsGuardian(user?.id);
  const patientIds = patients.map((p) => p.id);

  const query = useQuery({
    queryKey: ["family-access", patientIds.slice().sort().join(","), isAdmin],
    enabled: patientIds.length > 0 && !guardianLoading && !isGuardian,
    queryFn: async () => {
      const accessByOwner = new Map<string, Set<string>>();
      const add = (uid: string, pid: string) => {
        if (!accessByOwner.has(uid)) accessByOwner.set(uid, new Set());
        accessByOwner.get(uid)!.add(pid);
      };
      // Quien creó la persona tiene acceso implícito.
      for (const p of patients) add(p.created_by, p.id);
      const { data: access, error } = await supabase
        .from("patient_access")
        .select("patient_id, user_id")
        .in("patient_id", patientIds);
      if (error) throw new Error(error.message);
      for (const row of access ?? []) add(row.user_id, row.patient_id);

      let q = supabase
        .from("profiles")
        .select("id, full_name, surname, relation, role")
        .eq("role", "FAMILY");
      if (!isAdmin) q = q.in("id", [...accessByOwner.keys()]);
      const { data: profs, error: pErr } = await q;
      if (pErr) throw new Error(pErr.message);

      const { data: me } = await supabase.auth.getUser();
      const myId = me.user?.id ?? null;

      const families = (profs ?? [])
        // Incluye la propia familia solo si tiene personas asociadas.
        .filter((p) => (isAdmin || accessByOwner.has(p.id)) && (p.id !== myId || accessByOwner.has(p.id)))
        .map((p) => ({
          id: p.id,
          sortKey: [p.surname, p.full_name].filter(Boolean).join(" ").trim().toLowerCase(),
          label:
            [
              roleIdentity(p.role, p.relation).label,
              [p.surname, p.full_name].filter(Boolean).join(", ").trim(),
            ]
              .filter(Boolean)
              .join(" · ") + (p.id === myId ? " (tu familia)" : "") || "Familia",
        }))
        .sort((a, b) => a.sortKey.localeCompare(b.sortKey, "es"));

      return { families, accessByOwner };
    },
  });

  const data = query.data;
  const accessByOwner = data?.accessByOwner;

  // Si cambian los datos, refresca el conjunto de personas de la familia elegida.
  useEffect(() => {
    if (!isGuardian && !guardianLoading && value !== "all" && accessByOwner) {
      onChange(value, accessByOwner.get(value) ?? new Set());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessByOwner, value, isGuardian, guardianLoading]);

  const list = (data?.families ?? []).filter(
    (f) => !term.trim() || f.label.toLowerCase().includes(term.trim().toLowerCase()),
  );

  if (guardianLoading || isGuardian) return null;

  return (
    <div className="mb-3 grid gap-2">
      <div className="flex items-center gap-2 rounded-md bg-cream px-3 py-2.5">
        <Search className="size-4 shrink-0 text-ink-soft" />
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Buscar madre o padre"
          placeholder="Buscar madre o padre…"
          className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft"
        />
      </div>
      <label className="flex items-center gap-2 rounded-md bg-cream px-3 py-2.5">
        <Users className="size-4 shrink-0 text-ink-soft" />
        <span className="shrink-0 text-[13px] font-bold text-ink-soft">Familia</span>
        <select
          value={value}
          onChange={(e) => {
            const id = e.target.value;
            onChange(id, id === "all" ? null : (accessByOwner?.get(id) ?? new Set()));
          }}
          aria-label="Elegir familia"
          className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none"
        >
          <option value="all">Todas las familias</option>
          {list.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
