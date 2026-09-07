# ContiGO — Roadmap

## Hecho
- [x] Dirección de diseño Carnival Note (mobile-first)
- [x] Base de datos + RLS + GRANTs + realtime (perfiles, personas, accesos, ABC, esfínteres, comidas, sueño, medicación, ánimo, invitaciones)
- [x] Acceso con email/contraseña y Google
- [x] Micrófono flotante con transcripción y clasificación por IA
- [x] Vista Registros: buscador, filtros, línea de tiempo, resumen del día
- [x] Añadir, editar y borrar cualquier registro a mano
- [x] Exportar a Excel y PDF
- [x] Compartir acceso por código de invitación
- [x] Canjear código de invitación al entrar o crear cuenta
- [x] Panel "Mi día" en lectura fácil con caritas, apoyos y pantalla de calma

## Pendiente
- [ ] Despublicar la app: lo hace el usuario desde Ajustes del proyecto (no disponible por herramienta)

## Nuevas peticiones (05/09)
- [x] Quitar acceso con Google
- [x] Eliminar el menú "Mi día" y las vistas Familia/Profesional (una sola vista de registros)
- [x] Enviar el acceso por correo al compartir
- [x] Acceso rápido desde el móvil (icono en pantalla de inicio)
- [x] Tema oscuro

- [x] Voz: detectar el nombre de la persona dicho en la transcripción y guardar el registro en su ficha; selector de persona al entrar.
- [x] Voz: en crisis rellenar antecedente, desencadenantes, consecuencia y regulación.
- [x] Eliminar el registro de Ánimo (Medicación se mantiene).

## Nuevas peticiones (05/09, tarde)
- [x] Corregir el error al añadir personas (RLS / devolución de la ficha creada)
- [x] Invitación por enlace de correo: se entra solo con el correo, sin crear cuenta ni contraseña (/invitacion)
- [ ] Enviar los correos desde no-reply@abalog.org (requiere configurar el dominio y su DNS)
- [x] Uso como app en Android e iOS (instalable desde el navegador, PWA)

- [x] Invitaciones: elegir varias personas y el nivel de acceso de cada una

## Nuevas peticiones (05/09, mediodía)
- [x] Códigos de invitación de 6 dígitos numéricos
- [x] Mostrar el usuario conectado y cambiar contraseña (mín. 8, mayúsculas, minúsculas, números, sin repetir las últimas 5)
- [x] Menú de usuario con modo claro/oscuro, cambio de contraseña y EULA (/eula)

## Nuevas peticiones (05/09, tarde 2)
- [x] Renombrar la app a ContiGO
- [x] Rol de administrador (tabla user_roles) que puede ver, editar y borrar cualquier persona
- [x] Pantalla de pacientes (ver, editar, borrar)
- [x] Pantalla de historial con filtro por persona y periodo
- [x] Pantalla de perfil (nombre y contraseña; contraseña en ventana modal)
- [x] Voz real: grabar, transcribir con IA y guardar el registro

## Nuevas peticiones (05/09, tarde 3)
- [x] Logotipo de la app; al pulsarlo vuelve a la pantalla principal
- [x] Perfiles de usuario con apellido (nombre + apellido)
- [x] Al crear una persona, vincular al creador con su rol (Madre/Padre, Terapeuta, Docente) en patient_access

## Nuevas peticiones (05/09, tarde 4)
- [x] Pantalla de invitaciones (/invitaciones) con rol, nivel por persona y estado de aceptación
- [x] Color azul en botones y logo azul oscuro; micrófono verde

## Nuevas peticiones (07/09)
- [ ] Inicio: registros agrupados por día como Historial, con número de registros en cada tarjeta
- [ ] Gráfico de líneas de crisis: suma diaria de intensidad
- [ ] Solo tarjeta Personas (editar, borrar, accesos); fuera Invitaciones y Compartir acceso
- [ ] Ficha de persona con dificultades sensoriales
- [ ] Accesos por persona: solo Ver/Edición, sin códigos, mostrando quién tiene acceso
- [ ] Crisis: quitar Función y Consecuencia; orden Entorno, antecedentes, desencadenantes, conducta, regulación
- [ ] Cuadrícula de medicación + desplegables en el registro de medicación
- [ ] Solo padres/tutores crean personas y tienen permisos totales
- [ ] Pantalla de administrador: todos los usuarios y personas, exportable a Excel
- [ ] Tarjetas de la lista: quitar recuadros ant./desc./reg., dejar solo lo esencial
- [ ] Unificar los tonos de verde en un solo verde (pendiente de confirmación)
