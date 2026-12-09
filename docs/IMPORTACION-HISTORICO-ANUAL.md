# Integración del histórico anual en KinoLab Next

## Alcance

La aplicación puede cargar el archivo consolidado desde la rama `spec/kinolab-next-blueprint` o aceptar un archivo JSON local. La carga desde GitHub utiliza el histórico de:

`data/historico-super-kino-tv-2025-12-06_2026-12-06.json`

La operación conserva dos pasos: **vista previa** y **confirmación explícita**. Descargar o revisar el archivo no modifica el almacenamiento local.

## Qué muestra la vista previa

- Cantidad de sorteos y anotaciones de calendario.
- Rango de fechas cubierto.
- Resultados con dos fuentes coincidentes.
- Resultados pendientes de segunda fuente.

## Etiquetas que conserva el historial

- `secondary_match`: dos fuentes consultadas coinciden.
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

## Límites actuales

- El almacenamiento continúa siendo local a cada navegador/dispositivo.
- La importación no inicia entrenamiento ni evaluación de modelos.
- Los 354 resultados pendientes no se consideran verificados por dos fuentes.
- La importación no convierte la fuente independiente en una fuente oficial de LEIDSA.
- La automatización diaria de consulta y registro aún no forma parte de esta entrega.
