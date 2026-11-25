import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Supports } from "@/components/VisualSupports";

export const Route = createFileRoute("/apoyos")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Apoyos visuales · TEAcoge" },
      {
        name: "description",
        content:
          "Pictogramas de comunicación, secuencias paso a paso, historias sociales y temporizadores visuales para personas con TEA.",
      },
      { property: "og:title", content: "Apoyos visuales · TEAcoge" },
      {
        property: "og:description",
        content: "Apoyos visuales para anticipar y acompañar a personas con TEA.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SupportsPage,
});

function SupportsPage() {
  return (
    <AppShell>
      {({ patient, canWrite }) => (
        <Supports key={patient.id} patientId={patient.id} patientName={patient.first_name} canWrite={canWrite} />
      )}
    </AppShell>
  );
}
