# KinoLab Next — Especificación maestra (borrador 0.1)

**Estado:** diseño para revisión del usuario.  
**Rama:** `spec/kinolab-next-blueprint`  
**Principio rector:** laboratorio experimental autónomo, transparente, auditable y seguro para los datos.

## 1. Objetivo y límites

KinoLab Next analizará los resultados de LEIDSA Super Kino TV, generará predicciones, evaluará cada estrategia y permitirá experimentar con variantes. El sorteo es aleatorio: los resultados históricos, las rachas y los ajustes retrospectivos no demuestran por sí solos capacidad predictiva. Toda mejora deberá comprobarse fuera de muestra.

Las versiones KinoLab Original, Adaptativo y Evolutivo se conservarán intactas. Sus datos solo entrarán mediante importación explícita, validación y conciliación.

## 2. Arquitectura funcional aprobada

Laboratorio de modelos independientes más un modelo combinado.

Familias iniciales:
- Frecuencia en distintas ventanas.
- Recencia y tiempo desde última aparición.
- Parejas y grupos/coocurrencias.
- Clasificación caliente/frío.
- Distribución y estructura estadística.
- Diversificación de jugadas.

Cada modelo tendrá ID, versión, parámetros, predicciones congeladas, resultados, evaluaciones y bitácora de cambios. Todos se compararán sobre los mismos sorteos compatibles.

Cada modelo individual generará jugadas de 10 números. El modelo combinado generará tres jugadas de 10 números y no ocultará el desempeño de sus componentes.

## 3. Mapa de navegación

### Escritorio
Menú lateral persistente:
1. Inicio
2. Sorteos
3. Laboratorio
4. Evaluación y aprendizaje
5. Centro estadístico
6. Experimentos
7. Centro de operaciones
8. Administración y seguridad

### Celular
Navegación inferior compacta: Inicio, Predicciones, Resultados y Más. Las demás secciones estarán dentro de Más. Tarjetas apiladas, controles táctiles grandes y tablas convertidas en listas legibles.

## 4. Pantallas y responsabilidades

### Inicio — Panel de control
- Último sorteo validado y fecha.
- Estado de la consulta automática y próxima ejecución.
- Jugada de control y predicciones vigentes.
- Cantidad de sorteos analizados.
- Resumen de aciertos recientes.
- Estado de modelos estables y experimentales.
- Alertas, errores y respaldo más reciente.

### Sorteos
- Historial cronológico de sorteos con 20 números.
- Fuente, fecha/hora de consulta y estado de validación.
- Detección de duplicados, fechas inconsistentes, números fuera de rango y universo incorrecto.
- Corrección administrativa con motivo obligatorio, usuario/fecha y valores anterior/nuevo.
- Importación de archivos con vista previa y conciliación antes de guardar.

### Laboratorio
- Catálogo de modelos independientes y sus versiones.
- Predicciones individuales de 10 números.
- Tres jugadas del modelo combinado.
- Identificación visible de modelo, versión, parámetros y datos utilizados.
- Congelación inmutable de cada predicción con fecha/hora.
- No permitir editar una predicción ya emitida; una corrección genera un nuevo registro auditado.

### Evaluación y aprendizaje
- Comparación de cada predicción con los 20 números oficiales del sorteo correspondiente.
- Resaltado visual de aciertos y no aciertos, con leyenda accesible.
- Aciertos por jugada, modelo, versión y período.
- Pruebas retrospectivas walk-forward sin fuga de información.
- Separación clara entre resultados de entrenamiento, validación y prueba.
- Métricas y tamaño de muestra siempre visibles.

### Centro estadístico
- Frecuencias por ventanas y por universo histórico compatible.
- Recencia, parejas, grupos, distribución, dispersión y paridad.
- Filtros por fechas y períodos.
- Advertencias cuando se comparen muestras pequeñas o universos incompatibles.

### Experimentos
- Crear variantes sin modificar el modelo estable.
- Registrar hipótesis, parámetros, fecha de inicio y criterio de éxito antes de ejecutar.
- Evaluar variantes en paralelo sobre los mismos sorteos.
- Promover una variante solo si supera los criterios predefinidos.
- Revertir a la versión estable si no demuestra mejora.
- Historial completo de decisiones y resultados.

### Centro de operaciones
- Estado del servicio programado, última ejecución y próxima ejecución.
- Resultado de consulta LEIDSA, reintentos y errores.
- Estado de base de datos, integridad y respaldos.
- Cola de evaluaciones y experimentos.
- Registro de notificaciones e informes diarios.

### Administración y seguridad
- Configuración del universo y sus fechas de vigencia.
- Calendario y política de reintentos.
- Importación/exportación JSON y CSV.
- Respaldos, restauración y verificación de integridad.
- Preferencias de correo y notificaciones.
- Bitácora de cambios administrativos.

## 5. Reglas del universo histórico

El universo será configurable por períodos: 80, 84 u otros tamaños futuros. Cada configuración tendrá fecha de entrada en vigor y podrá corregirse conservando el historial de cambios. Cada sorteo se asociará automáticamente al universo aplicable según su fecha.

La fecha 15-09-2026 es solo una referencia inicial editable, no una fecha oficial confirmada. Los análisis, entrenamientos y evaluaciones no mezclarán sorteos incompatibles.

## 6. Flujo automático diario

1. Un servicio en la nube inicia la consulta según el calendario configurable; 9:30 p. m. hora de República Dominicana es la hora inicial propuesta.
2. Consulta la fuente oficial de LEIDSA.
3. Si el resultado aún no está publicado, reintenta según política configurable.
4. Valida fecha, exactamente 20 números, unicidad, rango y universo aplicable.
5. Guarda solo resultados completos y válidos; conserva fuente y evidencia de consulta.
6. Detecta duplicados y discrepancias sin sobrescribir registros.
7. Evalúa todas las predicciones congeladas que correspondan.
8. Actualiza estadísticas y ejecuta experimentos autorizados.
9. Genera las predicciones siguientes según el calendario acordado.
10. Prepara el informe diario en la app y por correo.

La app no dependerá de que el navegador esté abierto. GitHub Pages por sí solo no ejecuta tareas de fondo. El servicio, base de datos y programador deberán elegirse antes de desplegar la automatización. La integración respetará las condiciones técnicas y de uso de la fuente oficial.

## 7. Modelo de datos conceptual

- `draws`: sorteo, fecha oficial, 20 números, universo, fuente, validación y estado.
- `universe_periods`: tamaño del universo, inicio/fin de vigencia y auditoría.
- `models`: identidad y familia del modelo.
- `model_versions`: versión, parámetros, estado (experimental/estable/retirada), fechas y motivo.
- `predictions`: modelo/versión, fecha de generación, sorteo objetivo, 10 números, datos usados y huella de integridad.
- `prediction_evaluations`: predicción, sorteo real, aciertos y métricas.
- `experiments`: hipótesis, variantes, protocolo, resultados y decisión.
- `audit_log`: actor, acción, fecha, entidad y valores antes/después.
- `ingestion_runs`: fuente, hora, intentos, resultado y error.
- `notifications`: informe, destinatario, estado y fecha.
- `backups`: ubicación/referencia, fecha, versión y verificación.

Las predicciones emitidas y los sorteos oficiales serán inmutables en el flujo normal. Toda rectificación será una operación administrativa auditada.

## 8. Seguridad, continuidad y calidad

- Separar interfaz, servicio automático, motor estadístico y almacenamiento.
- Validar entradas en cliente y servidor.
- Evitar duplicados con claves únicas e idempotencia.
- Copias de seguridad automáticas y exportación manual.
- Restauración probada antes de confiar en un respaldo.
- Registro de errores y alertas.
- Ninguna promoción automática sin protocolo y evidencia fuera de muestra.
- No inventar resultados faltantes ni completar números por inferencia.

## 9. Pendientes que requieren aprobación o verificación

1. Diseño visual: colores, densidad, gráficos y estilo final de aciertos.
2. Calendario oficial vigente de sorteos y reintentos por día.
3. Método permitido y estable para consultar la página/API oficial de LEIDSA.
4. Métricas, muestra mínima, ventanas y umbrales para promover modelos.
5. Proveedor del servicio en nube, base de datos y tareas programadas.
6. Proveedor y configuración del correo.
7. Formato de importación y reglas para conciliar los respaldos históricos.

## 10. Criterio de aceptación antes de programar el producto

El usuario revisará y aprobará este plano. Después se implementará por etapas, empezando por una versión local/web funcional con datos de prueba, validaciones y pruebas automatizadas. La automatización externa se conectará solo después de verificar la fuente y la infraestructura. Ningún dato real histórico se migrará sin vista previa, respaldo y conciliación.

---
Este documento describe el diseño propuesto; no afirma que las funciones estén implementadas.


## 11. Calendario de actividad y ausencias provisionales

Cada fecha del período auditado tendrá un estado independiente del registro de resultados:

- `draw_recorded`: sorteo con resultado validado.
- `suspension_confirmed`: suspensión respaldada por una fuente identificada.
- `no_draw_assumed`: decisión provisional del experimento cuando no se localizó un resultado verificable. Debe incluir una nota explicativa y nunca se presenta como hecho confirmado.
- `result_pending`: sorteo esperado cuyo resultado todavía no se ha localizado.
- `investigation_pending`: fecha que requiere investigación adicional.
- `discrepancy`: fuentes con resultados incompatibles.

Las fechas que el usuario autorice tratar como días sin sorteo, pese a no poder verificarse, se registrarán como `no_draw_assumed`. Esta clasificación no crea un sorteo vacío ni aporta números al motor estadístico. Se conserva la fecha, la nota, el carácter provisional y la posibilidad de reclasificarla posteriormente mediante una operación auditada.

La primera reconstrucción del histórico puede utilizar esta convención operativa para avanzar, pero los informes deben distinguir siempre entre suspensiones confirmadas y días sin sorteo asumidos. No se deben inferir fechas concretas que no hayan sido identificadas en la auditoría.
