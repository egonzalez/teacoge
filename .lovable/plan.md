# Sustituir ARASAAC por Mulberry Symbols con búsqueda en español

## Objetivo
Que TEAcoge deje de mostrar y consultar pictogramas de ARASAAC y use el catálogo Mulberry Symbols (3.436 símbolos, licencia CC BY-SA, que admite uso comercial), con nombres y búsqueda en español.

## Qué cambia para quien usa la app
- En «Añadir pictograma», la pestaña «ARASAAC» pasa a llamarse «Catálogo». Se busca en español («agua», «lavarse las manos», «triste») y los resultados salen al instante, sin depender de un servicio externo.
- La búsqueda ignora tildes y mayúsculas y entiende sinónimos (por ejemplo «váter», «baño», «aseo»).
- Los tres pictogramas básicos (Agua, Baño, Descansar) pasan a ser los de Mulberry.
- Las secuencias e historias creadas por voz o desde plantilla eligen sus pictogramas en el catálogo Mulberry.
- Las imágenes propias y todo lo demás (editar nombre, ordenar arrastrando, voz) siguen igual.
- El EULA y las descripciones de la página de pictogramas citan Mulberry Symbols (© Steve Lee, CC BY-SA) en lugar de ARASAAC.

## Pictogramas ya guardados
Hoy hay 4 pictogramas de tablero y 5 secuencias o historias que usan ARASAAC. Se sustituyen automáticamente por su equivalente de Mulberry, conservando nombre, frase y orden. Si alguno no tiene equivalente, queda con su texto y un hueco para elegir imagen; no se seguirá mostrando la imagen de ARASAAC.

## Pasos
1. Preparar el catálogo: descargar los símbolos de Mulberry, reducir su peso y subirlos a un almacén público de imágenes de Lovable Cloud.
2. Traducir al español los 3.436 nombres con sus sinónimos y categoría, y revisar a mano los de uso diario (necesidades, emociones, rutinas, comida, lugares, higiene, salud).
3. Añadir el buscador en español dentro de la app y cambiar el diálogo de añadir pictogramas.
4. Guardar en cada pictograma, paso de secuencia y registro de uso el símbolo de Mulberry elegido.
5. Convertir los pictogramas ya guardados y los básicos por defecto.
6. Adaptar la creación por voz y las plantillas de secuencias e historias.
7. Actualizar EULA, textos de la página de pictogramas y retirar el código y las imágenes de ARASAAC que queden sin uso.
8. Comprobar en la app: buscar en español, añadir al tablero, crear una secuencia y una historia, y ver que los guardados de Julia aparecen con los nuevos símbolos.

## Detalles técnicos
- Imágenes: SVG optimizados con SVGO en un bucket público `pictogram-library` (los 40 MB originales no van al repositorio). URL construida a partir de la clave del símbolo.
- Índice: `src/lib/mulberryIndex.json` (clave, etiqueta ES, sinónimos, categoría), generado una vez con un script que traduce por lotes con Lovable AI a partir de `symbol-info.csv`; se carga con import dinámico para no engordar el arranque.
- Búsqueda: `src/lib/mulberrySearch.ts`, normaliza tildes, puntúa coincidencia exacta > prefijo > sinónimo > contiene; con pruebas.
- Base de datos: columna `symbol text` en `patient_pictograms` y `pictogram_logs`; los pasos de `visual_supports.steps` añaden `symbol`. `arasaac_id` se deja a null tras la conversión y deja de leerse.
- `PictogramImage` pasa a recibir `symbol` o `imagePath`; se elimina `arasaacUrl` y las llamadas a `api.arasaac.org` en `PictogramBoard` y `VisualSupports`.
- `supportsVoice.functions.ts`: el prompt pide palabras clave en español para el catálogo propio; `findPicto` usa el índice local.
- `defaultPictograms.ts` y sus pruebas pasan a claves Mulberry (`water`, `toilet`, `rest_,_to`).
- `src/components/Pictograms.tsx` y `src/assets/pictograms/*`: confirmar que no se usan y eliminarlos.
- Actualizar la regla de AGENTS.md sobre PictogramBoard/ARASAAC.

## Fuera de este plan
- La guía en PDF y el Word de pantallas siguen con pictogramas de ARASAAC; habría que regenerarlos después.
- La traducción automática puede tener errores en símbolos poco comunes; se podrán corregir uno a uno.
- No es asesoramiento legal: la licencia CC BY-SA obliga a citar la autoría y a compartir con la misma licencia los símbolos que se modifiquen.
