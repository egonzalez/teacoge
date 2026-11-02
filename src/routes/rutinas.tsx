import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/rutinas")({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: "/recordatorios", replace: true }); },
});
