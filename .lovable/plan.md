# Comprobar enfermedad de varios días con fiebre intermedia

## Pasos
1. Crear en Julia González una enfermedad de prueba «Catarro» de tres días:
   - Día 1 (inicio): sin fiebre.
   - Día 2 (intermedio): fiebre 39 ºC.
   - Día 3 (final): sin fiebre.
2. Abrir el Historial de Julia como familia y comprobar:
   - Gráfica de Enfermedad: aparece el punto de 39 ºC en el día 2, con I el día 1 y F el día 3.
   - Gráfica conjunta: un solo episodio (no tres «en curso»), con la misma fiebre.
3. Exportar el PDF y comprobar:
   - Gráfica conjunta con la fiebre de 39 ºC en el día intermedio.
   - Tabla de Enfermedad: las tres filas con Fin = día 3 y Duración = 3 días.
4. Si algo no coincide, corregirlo y repetir la comprobación.
5. Borrar los registros de prueba al terminar, para dejar a Julia sin registros como pidió.

## Detalles técnicos
- Registros insertados en illness_logs con phase START/MIDDLE/END e illness_end nulo.
- Comprobación con Playwright con sesión autenticada; texto del PDF leído con pypdf.
