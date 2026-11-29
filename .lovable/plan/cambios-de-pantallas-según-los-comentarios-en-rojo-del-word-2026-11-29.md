# Cambios de pantallas según los comentarios en rojo del Word

1. **Acceso**: enlace «¿Necesitas ayuda? Escríbenos» que abre el correo a teayudo@teacoge.org.
2. **Pantalla principal**: debajo de las fichas, tres accesos directos: Historias sociales, Rutinas (secuencias) y Temporizador, abriendo los mismos apoyos que ya hay en la ficha de la persona.
3. **Gráfico de Menstruación**: en la tabla de episodios, columna «Días desde la anterior» (inicio a inicio) e «intervalo sin regla» (fin a siguiente inicio), y media de ciclo. También en el PDF.
4. **Pictogramas**: un único botón «Añadir pictograma» que abre un diálogo con tres pestañas iguales: Buscar en ARASAAC, Imagen propia y Por voz (dictas la palabra, se busca en ARASAAC y se rellena nombre y frase). Mismos botones Guardar/Cancelar.
5. **Secuencias e Historias sociales por voz**: botón micrófono «Crear por voz»; describes la rutina o la historia, la IA la divide en pasos, busca un pictograma ARASAAC para cada uno y te deja revisarla antes de guardar.
6. **Medicación**: los nombres de medicamentos y dosis no se parten a mitad de palabra; el texto se reduce de tamaño para caber.
7. **Menú de usuario**: quitar «Modo terapeuta» y ordenar: Familias, Personas, Accesos, Recordatorios, Exportar, Perfil y contraseña, EULA.
8. **EULA**: actualizar la fecha y añadir lo nuevo: creación por voz con IA, imágenes propias, correo de ayuda teayudo@teacoge.org.

Al terminar, regenero el Word con las capturas nuevas.

## Detalles técnicos
- Auth: `mailto:` en `src/routes/auth.tsx`.
- Inicio: reutilizar `VisualSupports` con el patientId seleccionado en `index.tsx`.
- Ciclo: helper puro en `clinicalCharts.ts` (sobre `periodChartEpisodes`) con test; usado en tabla de app y `pdfCharts`/export.
- Pictogramas: refactor de `PictogramBoard` a `AddPictogramDialog`; voz con Web Speech API (`SpeechRecognition`, es-ES), fallback a escribir.
- Voz para secuencias/historias: server function con `@lovable.dev/ai-gateway` (transcripción por reconocimiento del navegador → JSON de pasos con término de búsqueda) + búsqueda ARASAAC en cliente.
- Medicación: `break-words hyphens-none`, `overflow-wrap: normal`, tamaño con `clamp()` en `MedicationPlan.tsx`.
- Menú: `UserMenu.tsx`; quitar toggle de modo terapeuta (el rol terapeuta y sus restricciones siguen vigentes).
