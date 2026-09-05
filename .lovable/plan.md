# Azul, micrófono verde e invitaciones por correo

## 1. Nuevo color: azul en lugar del rojizo

- El color principal pasa de coral/rojizo a azul en toda la app: botones, chips de filtro, resaltados, enlaces y bordes activos.
- El logotipo se rehace en azul más oscuro (burbuja de voz con onda de sonido) y se actualiza también como icono de la app y favicon.
- El botón del micrófono pasa a verde, con su halo y animación en verde, para distinguirlo del resto de acciones.
- El modo claro y el oscuro mantienen contrastes altos con la nueva paleta.

## 2. Quién manda sobre cada persona registrada

- Solo quien tiene perfil de madre, padre o tutor/a legal y creó la ficha puede: editar la ficha, borrarla, invitar a otras personas y quitarles el acceso.
- Un administrador de la plataforma también puede hacerlo todo.
- Terapeutas y docentes nunca ven las opciones de invitar, editar ni borrar: solo consultan o registran según el permiso que se les haya dado.
- Una misma persona invitada puede tener acceso a varias personas registradas de familias distintas; cada acceso conserva su nivel (solo ver / puede editar) y se muestra agrupado por familia.

## 3. Invitaciones solo por correo, con confirmación

- El correo pasa a ser obligatorio al invitar: sin dirección no se crea la invitación.
- La app envía el correo automáticamente (ya no se abre tu programa de correo). El mensaje incluye el enlace de acceso, el código de 6 dígitos y la lista de personas con el nivel de permiso concedido.
- Para entrar, la persona invitada abre el enlace y escribe el código de 6 dígitos; si no tiene cuenta, la crea en ese momento con su nombre y apellido.
- El acceso solo queda activo tras esa confirmación. En "Compartir acceso" verás el estado de cada invitación: pendiente, aceptada o caducada, con opción de reenviar el correo o anularla.
- Cuando alguien acepta, quien invitó recibe un correo de aviso.

## 4. Requisito previo: dominio de correo

Para que la app envíe los correos por sí sola hace falta configurar un dominio propio de envío (por ejemplo `abalog.org`, que ya mencionaste). Hasta que esté verificado, la app crea la invitación pero avisa de que el envío está pendiente. Te mostraré el asistente de configuración de correo al empezar.

## 5. Pantalla de invitaciones


- Nueva pantalla "Invitaciones" en el menú de tu cuenta, con la lista completa de invitaciones enviadas.
- Desde ahí envías un enlace indicando el correo, el rol (Terapeuta o Docente) y las personas con su nivel (solo ver / puede editar).
- Cada fila muestra el correo, el rol, las personas incluidas, el estado (pendiente, aceptada, caducada) y, si fue aceptada, quién la aceptó y cuándo.
- Acciones por invitación: reenviar el correo, copiar el enlace y anular.

## 6. Comprobación con una cuenta de Terapeuta

Crearé una segunda cuenta de prueba con rol Terapeuta, le asignaré solo una de las personas y comprobaré, entrando con esa cuenta, que únicamente ve esa persona y sus registros (y que no puede invitar, editar la ficha ni borrarla). Te contaré el resultado.



## Detalles técnicos

- `src/styles.css`: renombrar/redefinir los tokens de color (`--color-coral` -> azul, nuevo `--color-mic` verde) en `@theme` y en `html.theme-light`; sustituir usos de `coral` en los ~17 archivos que lo referencian; `MicFab` usa el token verde; `outline` de `:focus-visible` en azul.
- Logo: regenerar `public/logo.png`, `public/app-icon.png`, `public/app-icon-192.png`, `public/favicon.png` en azul oscuro.
- Correo: activar dominio de envío y scaffolding de plantillas de correo de la app; plantillas `invite-access` y `invite-accepted` en `src/lib/email-templates/`; envío desde `createInvite` y `redeemInvite` en `src/lib/invites.functions.ts` con clave de idempotencia por invitación.
- `createInvite`: `email` obligatorio (validación Zod), gate del lado servidor comprobando que el llamante es creador de cada `patient_id` y su `profiles.role = 'FAMILY'`, o `has_platform_role(auth.uid(),'ADMIN')`.
- `redeemInvite`: exigir código de 6 dígitos coincidente con el token del enlace; marcar `accepted_at`/`accepted_by` y crear/actualizar `patient_access` (`onConflict patient_id,user_id`).
- Migración: añadir a `patient_invites` un `token` (uuid) para el enlace y `status` derivado; función `can_manage_patient(_patient_id uuid)` con SECURITY DEFINER (creador con rol FAMILY o ADMIN) y usarla en las políticas de `patients` (update/delete), `patient_access` y `patient_invites`; grants correspondientes.
- UI: `ShareAccess` valida correo obligatorio, muestra estado y botón de reenviar; `PatientManager`/`pacientes.tsx` ocultan editar/borrar/invitar cuando `can_manage` es falso; `invitacion.tsx` pide el código de 6 dígitos junto al enlace.
- Nueva ruta `src/routes/invitaciones.tsx` (lista, estado y acciones) enlazada desde `UserMenu`; `listInvites` amplía `InviteGroup` con `role`, `accepted_at`, `accepted_by` y el nombre de quien aceptó.
- Prueba: crear cuenta de prueba con rol THERAPIST, invitarla a una sola persona, aceptar la invitación y verificar con Playwright que la lista de personas y el historial solo muestran esa persona.
