import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/eula")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Condiciones de uso · TEAcoge" },
      {
        name: "description",
        content:
          "Condiciones de uso y licencia de TEAcoge: uso permitido, protección de datos de salud, responsabilidad y acceso compartido por invitación.",
      },
      { property: "og:title", content: "Condiciones de uso · TEAcoge" },
      {
        property: "og:description",
        content: "Licencia de uso, privacidad de los datos y responsabilidades en TEAcoge.",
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
    body: "TEAcoge es una herramienta de apoyo para registrar, por voz o manualmente, observaciones de conducta, descanso, alimentación, esfínteres y medicación de personas con TEA. También permite gestionar la pauta de medicación, consultar gráficos, exportar registros y compartir el acceso con otras personas. Al usar la aplicación aceptas estas condiciones.",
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
    body: "Los registros pueden incluir datos de salud, que son datos especialmente protegidos. Te comprometes a introducir solo la información necesaria y a tener el consentimiento de la familia o representante legal. Los datos se almacenan cifrados en tránsito y solo son visibles para quien tenga acceso concedido. La ubicación GPS se asocia a cada registro cuando el dispositivo lo permite, con tu consentimiento; puedes omitirla si lo prefieres.",
  },
  {
    title: "5. Roles y acceso compartido",
    body: "Al crear una cuenta eliges un rol: Madre, Padre, Terapeuta, Docente o Apoyo. Las personas con rol familiar (Madre o Padre) pueden crear personas y gestionar todos sus datos. Terapeutas, Docentes y Apoyo pueden registrar observaciones, pero no crear personas, ni modificar accesos, medicación o conductas. Quien crea una persona puede invitar a otras mediante un enlace enviado por correo; el acceso puede ser de Administración, Edición o Solo lectura. Eres responsable de a quién envías invitaciones y de retirar los accesos que ya no sean necesarios.",
  },
  {
    title: "6. Administración",
    body: "Las cuentas con rol de Administrador pueden consultar y gestionar usuarios, personas y permisos. El administrador con acceso limitado solo puede ver el nombre, apellidos y fecha de nacimiento de las personas que no haya creado, y editar los datos de cualquier usuario.",
  },
  {
    title: "7. Seguridad de tu cuenta",
    body: "Tu contraseña debe tener al menos 6 caracteres. Debes mantenerla en secreto y avisar si sospechas un uso indebido. Puedes recuperar el acceso mediante el enlace «He olvidado mi contraseña» en la pantalla de acceso.",
  },
  {
    title: "8. Voz e inteligencia artificial",
    body: "Las notas de voz se transcriben y clasifican automáticamente. La transcripción puede contener errores: revisa y corrige los registros antes de darlos por válidos.",
  },
  {
    title: "9. Fotografías e informes",
    body: "Puedes añadir una foto de la persona y de tu propio perfil, así como subir informes médicos en PDF. Las fotos de las personas se almacenan en un espacio privado al que solo acceden quienes tienen permiso. Los informes en PDF solo pueden subirlos la madre o el padre.",
  },
  {
    title: "10. Exportación de datos",
    body: "Los registros, la pauta de medicación y los listados de usuarios o personas pueden exportarse a Excel o PDF para uso profesional o personal. Eres responsable del tratamiento de los datos exportados fuera de la aplicación.",
  },
  {
    title: "11. Responsabilidad",
    body: "La aplicación se ofrece tal cual, sin garantía de disponibilidad continua. En la medida permitida por la ley, no se asume responsabilidad por pérdidas derivadas del uso o de la imposibilidad de uso.",
  },
  {
    title: "12. Cambios y baja",
    body: "Estas condiciones pueden actualizarse; los cambios relevantes se avisarán en la aplicación. Puedes solicitar la eliminación de tu cuenta y de tus datos en cualquier momento.",
  },
  {
    title: "13. Funciones de voz e inteligencia artificial",
    body: "Puedes dictar registros, pictogramas, secuencias e historias sociales. El texto dictado se procesa con un servicio de inteligencia artificial solo para proponer el contenido, que siempre puedes revisar antes de guardarlo. Las propuestas pueden contener errores y no sustituyen el criterio de la familia ni de los profesionales.",
  },
  {
    title: "14. Imágenes propias",
    body: "Las imágenes que subas para usarlas como pictogramas se guardan en un espacio privado de la persona y solo las ven quienes tienen acceso a ella. Sube solo imágenes sobre las que tengas derecho de uso.",
  },
  {
    title: "15. Ayuda y contacto",
    body: "Para dudas, incidencias o solicitudes sobre tus datos puedes escribir a teayudo@teacoge.org.",
  },
  {
    title: "16. Titularidad y derechos de autor",
    body: "Eulogio Gonzalez es el titular de los derechos de autor sobre los elementos originales de TEAcoge, incluidos su código, diseño y contenidos propios. © 2026 Eulogio Gonzalez. Todos los derechos reservados. La licencia de uso no transmite la propiedad intelectual de la aplicación. Los componentes, imágenes y pictogramas de terceros conservan sus respectivas licencias y atribuciones; en particular, los pictogramas proceden de Mulberry Symbols, © Steve Lee, con licencia Creative Commons Atribución-CompartirIgual (CC BY-SA 4.0), y se muestran con sus nombres traducidos al español. Esta titularidad no implica derechos de propiedad sobre los datos, fotografías o contenidos aportados por las personas usuarias.",
  },
];

function EulaPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 rounded-2xl bg-cream px-3 py-2 text-[13px] font-bold"
      >
        <ArrowLeft className="size-4" />
        Volver
      </Link>

      <h1 className="mt-5 text-3xl leading-tight">Condiciones de uso</h1>
      <p className="mt-2 text-[14px] text-ink-soft">
        Última actualización: 29 de noviembre de 2026. Léelas antes de registrar datos de otras personas.
      </p>
      <p className="mt-1 text-[13px] text-ink-soft">
        TEAcoge · teacoge.org
      </p>
      <p className="mt-1 text-[13px] text-ink-soft">
        © 2026 Eulogio Gonzalez. Todos los derechos reservados sobre los elementos originales de TEAcoge.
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
