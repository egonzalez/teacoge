import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/eula")({
  head: () => ({
    meta: [
      { title: "Condiciones de uso · TEA ABALog" },
      {
        name: "description",
        content:
          "Condiciones de uso y licencia de TEA ABALog: uso permitido, protección de datos de salud, responsabilidad y acceso compartido por invitación.",
      },
      { property: "og:title", content: "Condiciones de uso · TEA ABALog" },
      {
        property: "og:description",
        content: "Licencia de uso, privacidad de los datos y responsabilidades en TEA ABALog.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EulaPage,
});

const sections = [
  {
    title: "1. Objeto",
    body: "TEA ABALog es una herramienta de apoyo para registrar por voz observaciones de conducta, descanso, alimentación, esfínteres y medicación de personas con TEA. Al usar la aplicación aceptas estas condiciones.",
  },
  {
    title: "2. Licencia de uso",
    body: "Se concede una licencia personal, revocable y no transferible para usar la aplicación con las personas a las que acompañas o para las que tienes acceso concedido. No se permite revender, copiar ni redistribuir la aplicación.",
  },
  {
    title: "3. No es un producto sanitario",
    body: "La aplicación no diagnostica, no trata ni sustituye el criterio de profesionales sanitarios o educativos. Las decisiones clínicas o terapéuticas son siempre responsabilidad de las personas profesionales que acompañan el caso.",
  },
  {
    title: "4. Datos y privacidad",
    body: "Los registros pueden incluir datos de salud, que son datos especialmente protegidos. Te comprometes a introducir solo la información necesaria y a tener el consentimiento de la familia o representante legal. Los datos se almacenan cifrados en tránsito y solo son visibles para quien tenga acceso concedido.",
  },
  {
    title: "5. Acceso compartido",
    body: "Al compartir acceso mediante una invitación concedes, persona a persona, permiso de solo lectura o de edición. Eres responsable de a quién envías los códigos y de retirar los accesos que ya no sean necesarios.",
  },
  {
    title: "6. Seguridad de tu cuenta",
    body: "Tu contraseña debe tener al menos 8 caracteres, con mayúsculas, minúsculas y números, y no puede repetir ninguna de las últimas 5 utilizadas. Debes mantenerla en secreto y avisar si sospechas un uso indebido.",
  },
  {
    title: "7. Voz e inteligencia artificial",
    body: "Las notas de voz se transcriben y clasifican automáticamente. La transcripción puede contener errores: revisa y corrige los registros antes de darlos por válidos.",
  },
  {
    title: "8. Responsabilidad",
    body: "La aplicación se ofrece tal cual, sin garantía de disponibilidad continua. En la medida permitida por la ley, no se asume responsabilidad por pérdidas derivadas del uso o de la imposibilidad de uso.",
  },
  {
    title: "9. Cambios y baja",
    body: "Estas condiciones pueden actualizarse; los cambios relevantes se avisarán en la aplicación. Puedes solicitar la eliminación de tu cuenta y de tus datos en cualquier momento.",
  },
];

function EulaPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-ink/10 bg-cream px-3 py-2 text-[13px] font-bold"
      >
        <ArrowLeft className="size-4" />
        Volver
      </Link>

      <h1 className="mt-5 text-3xl leading-tight">Condiciones de uso</h1>
      <p className="mt-2 text-[14px] text-ink-soft">
        Última actualización: septiembre de 2026. Léelas antes de registrar datos de otras personas.
      </p>

      <div className="mt-5 grid gap-3">
        {sections.map((s) => (
          <section key={s.title} className="card-note p-4">
            <h2 className="font-display text-[17px]">{s.title}</h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">{s.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
