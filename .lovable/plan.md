# Gestión de personas desde el menú

## Qué cambia

- La pantalla de inicio deja de mostrar el bloque "Personas a registrar": queda solo la lista de registros, el buscador, los filtros y el micrófono.
- El menú de tu cuenta (arriba a la derecha) gana una opción "Personas": ventana emergente encima de la pantalla, con
  - la lista de personas y un toque para elegir a quién registrar,
  - un botón para añadir una persona nueva,
  - editar nombre, fecha de nacimiento y notas de cada persona,
  - borrar una persona (con doble confirmación, avisando de que se borran también sus registros).
- Borrado: cada quien puede borrar las personas que ha creado, incluida la última que quede. Para las personas que solo te han compartido, la papelera no aparece y se indica que solo su creador puede borrarlas.
- El título de la pantalla de inicio sigue mostrando el nombre de la persona activa, y si aún no hay ninguna se sigue viendo la pantalla para crear la primera.

## Detalles técnicos

- `src/components/PatientManager.tsx`: pasa de bloque en línea a modal completo (`PatientsDialog`) usando `ModalPortal`, cierre con X y Esc, bloqueo del fondo. Mantiene el formulario `PatientForm` actual.
- La selección de persona se eleva a un contexto ligero (o se expone desde `AppShell` vía props hacia `TopBar`/`UserMenu`) para que el menú pueda cambiar la persona activa; `selectedId` se persiste en `localStorage` para que la elección aguante recargas.
- `src/components/AppShell.tsx`: quita `<PatientManager>` del `main`, pasa `patients`, `selectedId` y `onSelect` a `TopBar`.
- `src/components/TopBar.tsx` / `UserMenu.tsx`: nueva entrada "Personas" que abre el modal.
- `usePatients` añade `created_by` a la consulta para decidir si se muestra la papelera; el tipo `Patient` se amplía. La regla de borrado ya existe en la base de datos (`patients_delete` con `created_by = auth.uid()`), así que no hace falta migración; se elimina la restricción de cliente `patients.length > 1`.
- Al borrar la persona activa se selecciona la primera disponible; si no queda ninguna, se muestra de nuevo la pantalla de creación inicial.
