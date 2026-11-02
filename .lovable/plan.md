# Datos en el móvil + sincronización entre personas con acceso + invitaciones mejoradas

## 1. Datos guardados en el dispositivo (local-first)
- Cada móvil/portátil guarda en su memoria interna (IndexedDB) las fichas, registros, medicación, pictogramas, recordatorios y apoyos de las personas a las que tiene acceso.
- La app lee siempre primero del dispositivo: funciona sin conexión y abre al instante.
- Los registros nuevos o cambios hechos sin conexión se guardan en una "cola" local y se envían solos al recuperar internet (con aviso "Pendiente de sincronizar").
- El servidor solo actúa como "punto de encuentro" para pasar los cambios entre los dispositivos autorizados; no se usa para leer en el día a día.
- Al cerrar sesión se borra todo lo local del dispositivo.
- Nota: no es posible eliminar el servidor por completo, porque dos móviles no pueden hablar directamente entre sí; el servidor transmite los cambios y valida quién puede verlos.

## 2. Sincronización automática
- Cambios en tiempo real (Realtime) para todas las tablas: personas, registros, medicación, recordatorios, pictogramas y apoyos.
- Al reconectar, el dispositivo descarga solo lo cambiado desde la última sincronización.
- Si dos personas editan lo mismo, gana el cambio más reciente.

## 3. Acceso a la aplicación
- Nadie puede registrarse libremente: solo se entra por invitación (o el administrador crea familias).
- Un padre/madre registrado por el administrador crea a sus personas; el resto entra solo invitado.

## 4. Invitaciones y permisos (nuevo proceso)
- Pantalla única "Accesos de [Persona]": lista de quién tiene acceso, invitaciones pendientes y botón "Invitar".
- Invitar en 1 paso: correo, nombre, apellidos, tipo (Madre/Padre, Docente, Terapeuta, Apoyo) y permiso (Ver / Edición). Vista previa del correo antes de enviar con el destinatario y la persona.
- La invitación queda "Pendiente" con fecha de caducidad (7 días); se puede reenviar o anular.
- Al abrir el enlace: si ya tiene cuenta, inicia sesión y acepta; si no, pone contraseña. Solo entonces se activa.
- Un usuario puede tener varias personas; las nuevas invitaciones se suman sin crear cuenta duplicada.
- Cambiar permiso (Ver ↔ Edición) o quitar acceso con un toque; el cambio se aplica al instante en su dispositivo y se borran sus datos locales de esa persona si pierde el acceso.
- Registro de auditoría: quién invitó, quién aceptó y cuándo.

## Detalles técnicos
- Persistencia: `@tanstack/query-async-storage-persister` + `idb-keyval`; cola de mutaciones offline con `onlineManager` y mutaciones persistidas.
- Realtime: añadir todas las tablas de paciente a la publicación; `useFamilySync` invalida por tabla.
- Invitaciones: tabla `patient_invites` con estado (pending/accepted/revoked/expired), función servidor única aceptar/activar, desactivar registro abierto.
