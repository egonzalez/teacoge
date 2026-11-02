import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PictogramBoard } from "@/components/PictogramBoard";

export const Route = createFileRoute("/pictogramas")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Pictogramas del tablero · TEAcoge" },
      {
        name: "description",
        content:
          "Elige qué pictogramas de ARASAAC aparecen en el tablero de comunicación de cada persona y personaliza su nombre y su frase.",
      },
      { property: "og:title", content: "Pictogramas del tablero · TEAcoge" },
      {
        property: "og:description",
        content: "El equipo decide qué pictogramas de ARASAAC ve la persona en su tablero.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PictogramSettingsPage,
});

function PictogramSettingsPage() {
  return (
    <AppShell>
      {({ patient, canWrite }) => (
        <PictogramBoard patientId={patient.id} patientName={patient.first_name} canWrite={canWrite} />
      )}
    </AppShell>
  );
}
