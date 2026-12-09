# Integración del histórico anual en KinoLab Next

## Alcance

La aplicación puede cargar el archivo consolidado desde la rama `spec/kinolab-next-blueprint` o aceptar un archivo JSON local. La carga desde GitHub utiliza el histórico de:

`data/historico-super-kino-tv-2025-12-06_2026-12-06.json`

## Política de fuentes

- **Fuente primaria:** RDLotto.
- **Segunda fuente de contraste:** [Conéctate.com.do — Super Kino TV](https://www.conectate.com.do/loterias/leidsa/super-kino-tv/).
- **Evidencia secundaria ya incorporada:** Diario Libre e-paper, cuando existe una coincidencia documental previa.

Conéctate.com.do explica que sus resultados anteriores se consultan mediante un calendario sobre el bloque de resultados. También advierte que es un portal informativo y que no representa oficialmente a LEIDSA. Por tanto, se utilizará como fuente independiente de contraste, no como confirmación oficial de la lotería.

La comparación debe hacerse por fecha y por el conjunto completo de los 20 números:
- Coincidencia exacta de los 20 números: `secondary_match`.
- Diferencia en uno o más números: `discrepancy`, conservando evidencia de ambas fuentes.
- Resultado no localizado o inaccesible: `primary_only_pending_secondary`.
- Nunca inferir una coincidencia por el mero hecho de que la fecha aparezca en el calendario.

## Qué muestra la vista previa

- Cantidad de sorteos y anotaciones de calendario.
- Rango de fechas cubierto.
- Resultados con dos fuentes coincidentes.
- Resultados pendientes de segunda fuente.

## Etiquetas que conserva el historial

- `secondary_match`: dos fuentes consultadas coinciden exactamente en los 20 números.
- `primary_only_pending_secondary`: existe una fuente primaria independiente, pero falta contraste secundario.
- `discrepancy`: se detectó una diferencia entre fuentes.
- Sin etiqueta reconocida: el registro se presenta como no clasificado; no se le asigna verificación automáticamente.

Las tarjetas del historial muestran la etiqueta de verificación, la fuente primaria y, cuando existe, el nombre de la segunda fuente. Las fechas `no_draw_assumed` continúan identificadas como provisionales y no se convierten en suspensiones confirmadas.

## Incorporación segura

1. Abrir Sorteos → Importar histórico.
2. Pulsar **Cargar histórico anual desde GitHub**, o seleccionar el JSON descargado.
3. Revisar el conteo y los estados de verificación.
4. Pulsar **Confirmar e incorporar** solo después de revisar la vista previa.
5. Exportar un respaldo JSON después de la importación.

Si el navegador ya contiene uno o más sorteos con fechas del archivo, la vista previa advierte duplicados y bloquea la importación completa para evitar sobrescrituras accidentales. Primero debe exportarse el estado local y resolverse el solapamiento.

## Estado y límites de la verificación

La designación de Conéctate.com.do como segunda fuente no significa que los 354 registros pendientes ya hayan sido contrastados. Cada fecha debe revisarse individualmente y solo se actualizará su etiqueta después de comparar los 20 números.

- La cobertura de fechas y la validación estructural no equivalen a verificación independiente completa.
- Las fechas `no_draw_assumed` siguen siendo provisionales.
- El almacenamiento continúa siendo local a cada navegador/dispositivo.
- La importación no inicia entrenamiento ni evaluación de modelos.
- La fuente secundaria no sustituye una confirmación oficial de LEIDSA.
- La automatización diaria de consulta y registro aún no forma parte de esta entrega.
