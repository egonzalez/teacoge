# TEAcoge

Actúa como un Desarrollador Full-Stack Senior experto en React, Tailwind CSS y Supabase. Tu objetivo es construir la aplicación completa "AutoABC Log": un ecosistema de bitácora bioconductual Voice-First para personas con TEA, familias y profesionales.

Construye la aplicación siguiendo esta estructura y funcionalidades clave:

1. ARQUITECTURA DE DATOS (Supabase)

Crea y conecta la base de datos PostgreSQL con soporte en tiempo real para las siguientes tablas:

- profiles: (id, email, full_name, role ['FAMILY', 'THERAPIST', 'EDUCATOR', 'PATIENT_TEA'])

- patients: (id, first_name, birth_date, sensory_notes)

- patient_access: (patient_id, user_id, can_read, can_write, can_view_analytics)

- abc_events: (id, patient_id, timestamp, antecedent, behavior, intensity, consequence, inferred_function, raw_audio_transcription)

- sphincter_logs: (id, patient_id, timestamp, type ['URINE', 'FECES'], location ['TOILET', 'POTTY', 'DIAPER', 'ACCIDENT'], initiative ['INDEPENDENT', 'PROMPTED', 'ACCIDENT'], bristol_scale)

- meal_logs: (id, patient_id, timestamp, meal_type, food_description, amount_eaten_percentage, sensory_rejection)

- sleep_logs: (id, patient_id, sleep_start, sleep_end, awakenings, quality)

- medication_logs: (id, patient_id, scheduled_time, administered_time, medication_name, dose, side_effects)

2. COMPONENTE VOICE-FIRST CON IA

- Añade un botón flotante principal de micrófono en la parte inferior accesible desde cualquier pantalla.

- Al pulsar el micrófono, graba el audio del usuario en tiempo real desde el navegador.

- Crea una función de backend / Supabase Edge Function llamada "process-voice" que:

  a) Envíe el audio grabado a la API de OpenAI (Whisper) para convertirlo a texto.

  b) Envíe el texto transcrito a GPT-4o con una instrucción para extraer y clasificar automáticamente las entidades en formato JSON (por ejemplo: si el usuario dice "Mateo hizo caca en el orinal a las 10 y tuvo una rabieta por el ruido", debe identificar que es un registro de esfínteres y un evento ABC simultáneamente).

  c) Guarde automáticamente los datos extraídos en las tablas correspondientes de Supabase y actualice la interfaz en tiempo real.

3. INTERFAZ Y NAVEGACIÓN MULTI-PERFIL

Diseña una interfaz moderna, limpia y responsiva usando Tailwind CSS con una barra superior para cambiar entre 3 vistas principales:

A) Vista Padres / Familias:

- Buscador con filtros por palabra clave ("sueño", "crisis", "medicación").

- Línea de tiempo (Timeline) cronológica del día unificada que muestra todas las bitácoras (sueño, comidas, esfínteres, conductas ABC).

- Tarjetas visuales sencillas para ver la evolución del día y estados de ánimo.

B) Dashboard Web para Profesionales (Terapeutas / Educadores):

- Gráfico de barras/picos que compare incidentes conductuales por horas y entorno (Hogar vs Escuela).

- Panel de análisis predictivo que muestre el porcentaje estimado de función conductual (Escape, Tangible, Sensorial, Atención).

- Tarjetas de correlación bioconductual (ejemplo: impacto del descanso o problemas digestivos en el número de crisis).

C) Panel Adaptado TEA (Lectura Fácil y Accesibilidad):

- Interfaz simplificada con alto contraste y botones grandes con pictogramas (usando iconos intuitivos).

- Vista de "Mi Rutina de Hoy" estructurada en pasos visuales.

- Panel de autorregulación emocional: selector con 4 caritas (Tranquilo, Cansado, Molesto, Agobiado).

- Botones de apoyo rápido: "Pedir un descanso", "Mucho ruido", y "Pantalla de Calma / Respiración".

Genera la interfaz completa, los componentes responsivos y las conexiones de base de datos e IA listas para funcionar.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://teacoge.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d7d3c5b3-3fa1-4aeb-bbd9-6935af1ecc76).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
