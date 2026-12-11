# Integración del histórico anual en KinoLab Next

## Alcance

La aplicación puede cargar el archivo consolidado desde la rama `spec/kinolab-next-blueprint` o aceptar un archivo JSON local. El histórico corresponde al período 2025-12-06 a 2026-12-06:

`data/historico-super-kino-tv-2025-12-06_2026-12-06.json`

## Jerarquía de fuentes para verificación

1. **LEIDSA (leidsa.com): fuente oficial y primaria.** Los resultados oficiales de Kino TV se publican en páginas individuales con fecha y los 20 números. Ejemplo de formato: `https://www.leidsa.com/results/Leidsa/KinoTV/3_6390`.
2. **Conéctate.com.do: segunda fuente independiente.** Su página de Super Kino TV permite seleccionar fechas anteriores mediante un calendario. El propio sitio aclara que es un portal informativo y no representa oficialmente a LEIDSA.
3. **RDLotto: fuente auxiliar de recopilación histórica.** Se conserva como procedencia original de los datos del experimento, no como sustituto de la fuente oficial.
4. **Diario Libre e-paper:** evidencia documental secundaria ya incorporada en los registros donde existe.

## Regla de comparación

La verificación se realiza por fecha y comparando el conjunto completo de los 20 números:
- Coincidencia exacta entre LEIDSA y Conéctate: `secondary_match` (coincidencia oficial + independiente).
- Diferencia en uno o más números: `discrepancy`, conservando los valores y enlaces de ambas fuentes para revisión.
- Resultado oficial localizado en LEIDSA, pero sin resultado en Conéctate: registrar la comprobación oficial y mantener pendiente el contraste secundario.
- Resultado no localizado o inaccesible en LEIDSA: conservar como pendiente; no asumir coincidencia.
- No inferir una suspensión de sorteo por ausencia en una página.

Los registros recopilados originalmente desde RDLotto no se convierten automáticamente en resultados verificados por LEIDSA. Cada fecha debe revisarse individualmente y guardar la URL oficial consultada, la fuente secundaria, la fecha de consulta y el resultado de la comparación.

## Qué muestra la vista previa

- Cantidad de sorteos y anotaciones de calendario.
- Rango de fechas cubierto.
- Resultados con coincidencia entre la fuente oficial y la segunda fuente.
- Resultados pendientes y discrepancias.

## Etiquetas de verificación

- `secondary_match`: LEIDSA y Conéctate coinciden exactamente en los 20 números.
- `primary_only_pending_secondary`: existe una fuente primaria, pero falta contraste secundario.
- `discrepancy`: se detectó una diferencia entre fuentes.
- Sin etiqueta reconocida: registro no clasificado; no se le asigna verificación automáticamente.

Las fechas `no_draw_assumed` continúan siendo provisionales y no se convierten en suspensiones confirmadas.

## Incorporación segura

1. Abrir Sorteos → Importar histórico.
2. Pulsar **Cargar histórico anual desde GitHub**, o seleccionar el JSON descargado.
3. Revisar conteos y estados de verificación.
4. Pulsar **Confirmar e incorporar** solo después de revisar la vista previa.
5. Exportar un respaldo JSON después de la importación.

Si el navegador ya contiene uno o más sorteos con fechas del archivo, la vista previa advierte duplicados y bloquea la importación completa para evitar sobrescrituras accidentales. Primero debe exportarse el estado local y resolverse el solapamiento.

## Estado y límites actuales

- Los 358 registros recopilados mantienen su procedencia original; todavía no se afirma que todos hayan sido comprobados en la página oficial.
- La designación de LEIDSA como fuente oficial primaria es una regla para la verificación, no una actualización automática de estados.
- Las ocho fechas `no_draw_assumed` siguen siendo provisionales.
- El almacenamiento continúa siendo local a cada navegador/dispositivo.
- La importación no inicia entrenamiento ni evaluación de modelos.
- La automatización diaria de consulta y registro aún no forma parte de esta entrega.
