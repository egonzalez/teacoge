import { createFileRoute } from "@tanstack/react-router";

import { AuthForm } from "@/components/AuthForm";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Entrar · TEAcoge" },
      {
        name: "description",
        content:
          "Accede a TEAcoge con tu correo para registrar por voz descanso, alimentación, esfínteres y conductas ABC.",
      },
      { property: "og:title", content: "Entrar · TEAcoge" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content:
          "Registro por voz de conductas, descanso, alimentación, esfínteres y medicación para personas con TEA.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  return <AuthForm />;
}
