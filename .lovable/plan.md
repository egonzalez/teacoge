# Hacer más bajas las tarjetas de categorías

## Qué cambia

Las tarjetas de Conducta, Descanso, Comida, Esfínteres, Medicación, Menstruación y Salud
bajan su altura de **52 px a unos 40 px**, sin tocar su ancho ni el número de columnas.
Se ven más apretadas en vertical y caben más de una vez en la pantalla.

```text
antes                       después
┌────────────────────┐      ┌────────────────────┐
│ (C) Conducta    (🕘)│ 42px │ (C) Conducta  (🕘) │ ~32px
│     4 reg.         │      └────────────────────┘
└────────────────────┘
```

## Cómo

- Menos margen interno vertical en cada tarjeta.
- Icono de letra e icono de historial algo más pequeños.
- Título y contador con un punto de letra menos, manteniendo la legibilidad.
- Se repite el mismo ajuste en la lista que aparece al desplegar una categoría, para que
  ambas se vean iguales.

## Qué NO cambia

- Mismas categorías, mismos textos en español, mismos contadores.
- Siguen funcionando: pulsar para filtrar, icono de historial para abrir el historial.
- Permisos, roles y registro por voz intactos.

## Comprobación

Se mide de nuevo el alto de las tarjetas en móvil (390 px) y en ordenador (1280 px) con la
app abierta, y se confirma visualmente con capturas que siguen siendo legibles y clicable
todo.

## Pendiente para después

Los ejemplos de rediseño completo (modo claro estilo Apple Health, editorial minimalista y
bento colorido) siguen disponibles: basta con pedir que te los vuelva a mostrar para
elegir uno.
