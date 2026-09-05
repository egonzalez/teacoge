# Pantalla de Invitaciones

Nueva pantalla dedicada a invitar personas y ver quién ha aceptado.

## Qué verás

- En el menú de tu cuenta aparece "Invitaciones", que abre una pantalla propia.
- Arriba, un formulario para enviar una invitación:
  - Correo de la persona (obligatorio).
  - Rol: Madre/Padre o tutor/a legal, Terapeuta o Docente.
  - Lista de tus personas registradas con tres opciones cada una: sin acceso, solo ver, puede editar.
  - Al enviar se genera un enlace con un código de 6 dígitos, que puedes copiar para hacérselo llegar.
- Debajo, la lista de invitaciones enviadas. Cada fila muestra:
  - Correo y rol.
  - Personas incluidas y su nivel de permiso.
  - Estado: pendiente, aceptada o caducada, con la fecha de aceptación cuando corresponda.
  - Acciones: copiar el enlace, copiar el código y anular la invitación.
- Solo quien tiene perfil de madre, padre o tutor/a legal (o un administrador) ve el formulario de envío; el resto solo consulta.

## Detalles técnicos

- Nueva ruta `src/routes/invitaciones.tsx` con `head()` propio (título y descripción específicos), envuelta en el shell existente, reutilizando el patrón de `src/routes/pacientes.tsx`.
- Entrada nueva en `src/components/UserMenu.tsx` apuntando a `/invitaciones` (icono `MailPlus`).
- `src/lib/invites.functions.ts`:
  - `listInvites` amplía `InviteGroup` con `role`, `created_at` y `accepted_by`, y resuelve el nombre de quien aceptó vía `profiles`.
  - `createInvite` pasa a exigir `email` no vacío en el validador Zod y comprueba en servidor que el llamante creó cada `patient_id` o es `ADMIN` (`has_platform_role`).
- El formulario de la pantalla reutiliza la lógica de selección por persona de `ShareAccess.tsx`, extraída a un componente compartido `InviteForm`; `ShareAccess` (modal desde el menú) sigue funcionando con el mismo componente.
- El estado (pendiente / aceptada / caducada) se calcula en cliente a partir de `accepted_at` y `expires_at`.
- Sin cambios de esquema en la base de datos.
