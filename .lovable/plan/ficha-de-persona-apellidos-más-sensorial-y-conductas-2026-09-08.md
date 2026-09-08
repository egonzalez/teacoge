# Ficha de persona: apellidos, más sensorial y conductas

## Qué cambia en la pantalla Nueva Persona / Editar persona

1. La etiqueta "Apellido" pasa a "Apellidos".
2. Dificultades sensoriales gana tres opciones nuevas, al mismo estilo que las actuales (se marcan y permiten una nota):
   - Esperas
   - Que le toquen
   - Presión fuerte
3. Nuevo apartado "Conductas", con la misma mecánica: se marcan las que correspondan y cada una permite una nota breve. Al tocar una conducta se muestra su descripción técnica como texto de ayuda.

## Lista de conductas (etiqueta / descripción de apoyo)

- Chupar o morder objetos — mouthing; si ingiere objetos no comestibles: pica
- Frotar texturas / buscar tacto — búsqueda sensorial táctil
- Buscar presión profunda (abrazos fuertes, envolverse) — búsqueda propioceptiva
- Aleteo de manos — estereotipia motora
- Balanceo del cuerpo — trastorno de movimiento rítmico; nocturno con golpes de cabeza: jactatio capitis nocturna
- Girar sobre sí mismo — estereotipia rotatoria
- Andar de puntillas — equinismo idiopático
- Golpearse o autolesionarse — conducta autolesiva estereotipada (SIB)
- Mover dedos ante los ojos / mirar de reojo — autoestimulación visual
- Alinear objetos — insistencia en la invariancia
- Repetir palabras o frases oídas — ecolalia
- Repetir las propias palabras — palilalia
- Tararear o repetir sonidos — vocalización estereotipada
- Taparse los oídos — relacionado con hiperacusia

Las conductas guardadas se muestran también como etiquetas en la tarjeta de la persona, igual que las dificultades sensoriales.

## Detalles técnicos

- Migración: añadir `behaviors jsonb not null default '[]'` a `public.patients`. No cambian permisos ni reglas de acceso.
- `src/lib/sensory.ts`: añadir `WAITING`, `BEING_TOUCHED`, `STRONG_PRESSURE` a `SENSORY_AREAS`; añadir `BEHAVIORS` (clave, etiqueta, descripción) y helpers `parseBehaviors` / `behaviorLabel` reutilizando la forma `{ area, notes }` ya existente.
- `src/components/PatientManager.tsx`:
  - `PatientForm`: etiqueta "Apellidos"; nuevo estado `behaviors` con el mismo patrón de chips + input de notas; incluir `behaviors` en el `insert`/`update`.
  - `PatientsDialog`: mostrar chips de conductas junto a las sensoriales.
- `src/hooks/usePatientData.ts`: incluir `behaviors` en la consulta y en el tipo `Patient` (tras regenerar los tipos de la base de datos).
