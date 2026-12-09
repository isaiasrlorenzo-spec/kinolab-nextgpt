# Auditoría del calendario Super Kino TV — período experimental

**Período:** 6 de diciembre de 2025 a 6 de diciembre de 2026 (ambas fechas incluidas).
**Duración:** 366 días naturales.
**Fuente primaria de trabajo:** historiales mensuales de RDLotto. Es una fuente independiente, no el sitio oficial de LEIDSA.
**Regla:** una fecha ausente del historial no se declara suspensión confirmada. Para este experimento se clasifica como `no_draw_assumed` (provisional), de acuerdo con la decisión del usuario. Si aparece evidencia adicional, debe corregirse la clasificación.

## Corrección del alcance y cantidad esperada

El archivo anterior contenía 58 sorteos entre el 1 de diciembre de 2025 y el 31 de enero de 2026. Cinco registros (1–5 de diciembre de 2025) estaban fuera del período acordado. Al excluirlos, la primera parte válida queda en **53 sorteos**: 23 de diciembre de 2025 (desde el día 6) y 30 de enero de 2026.

Con las ocho fechas provisionales sin sorteo, el objetivo operativo del período es **358 sorteos** (366 días menos 8 fechas `no_draw_assumed`). Esta cifra es el objetivo de cobertura, no una afirmación de que los 358 resultados ya estén recopilados o verificados.

| Tramo del período | Sorteos esperados según la auditoría |
|---|---:|
| 6–31 diciembre 2025 | 23 |
| Enero 2026 | 30 |
| Febrero 2026 | 28 |
| Marzo 2026 | 31 |
| Abril 2026 | 28 |
| Mayo 2026 | 31 |
| Junio 2026 | 30 |
| Julio 2026 | 31 |
| Agosto 2026 | 29 |
| Septiembre 2026 | 30 |
| Octubre 2026 | 31 |
| Noviembre 2026 | 30 |
| 1–6 diciembre 2026 | 6 |
| **Total esperado** | **358** |

Los cinco registros del 1 al 5 de diciembre de 2025 se excluyen del experimento, aunque se conservan en el historial de Git como parte del origen de la primera transcripción.

## Fechas ausentes detectadas

| Fecha | Clasificación propuesta | Motivo | Fuente de revisión |
|---|---|---|---|
| 2025-12-24 | no_draw_assumed | No aparece entre los días con resultado; el historial pasa del 23 al 26 de diciembre. | https://rdlotto.com/leidsa/super-kino-tv/history/2025/12 |
| 2025-12-25 | no_draw_assumed | No aparece entre los días con resultado; el historial pasa del 23 al 26 de diciembre. | https://rdlotto.com/leidsa/super-kino-tv/history/2025/12 |
| 2025-12-31 | no_draw_assumed | El historial mensual termina el 30 de diciembre; no muestra resultado del día 31. | https://rdlotto.com/leidsa/super-kino-tv/history/2025/12 |
| 2026-01-01 | no_draw_assumed | El historial de enero comienza el 2 de enero. | https://rdlotto.com/leidsa/super-kino-tv/history/2026/01 |
| 2026-04-02 | no_draw_assumed | El historial pasa del 1 al 4 de abril; no muestra resultados para los días 2 y 3. | https://rdlotto.com/leidsa/super-kino-tv/history/2026/04 |
| 2026-04-03 | no_draw_assumed | El historial pasa del 1 al 4 de abril; no muestra resultados para los días 2 y 3. | https://rdlotto.com/leidsa/super-kino-tv/history/2026/04 |
| 2026-08-20 | no_draw_assumed | El historial pasa del 19 al 22 de agosto; no muestra resultados para los días 20 y 21. | https://rdlotto.com/leidsa/super-kino-tv/history/2026/08 |
| 2026-08-21 | no_draw_assumed | El historial pasa del 19 al 22 de agosto; no muestra resultados para los días 20 y 21. | https://rdlotto.com/leidsa/super-kino-tv/history/2026/08 |

## Advertencias y controles pendientes

1. Los huecos identificados en RDLotto no demuestran por sí solos que LEIDSA suspendiera oficialmente esos sorteos.
2. Las ocho fechas se mantienen como supuestos provisionales, nunca como suspensiones confirmadas.
3. Los días 20 y 21 de agosto de 2026 tienen registros en otras fuentes, pero se detectaron discrepancias entre combinaciones publicadas. No se incorporarán hasta resolverlas.
4. La transición del universo de 80 a 84 bolos sigue siendo provisional. La hipótesis del 15 de septiembre de 2026 debe contrastarse con la primera aparición documentada de números superiores a 80.
5. El objetivo de 358 sorteos no autoriza a rellenar fechas sin resultados. Cada sorteo debe contener exactamente 20 números únicos, fecha, universo aplicable, fuente y estado de verificación.
6. El histórico no se importará al historial operativo ni se utilizará para entrenar/evaluar hasta completar la reconstrucción y sus controles.


## Estado de la reconstrucción

La captura primaria del período se completó con **358 sorteos de 358 esperados**, sin fechas faltantes ni adicionales respecto al calendario acordado. Se registran 20 números únicos por sorteo. Cuatro registros cuentan con contraste coincidente de Diario Libre e-paper; los otros 354 permanecen etiquetados como pendientes de segunda fuente. Las ocho fechas sin resultado siguen como `no_draw_assumed`, no como suspensiones confirmadas.

El archivo consolidado está en `data/historico-super-kino-tv-2025-12-06_2026-12-06.json`. La reconstrucción está completa a nivel de cobertura y estructura, pero **no está completamente verificada por una segunda fuente**. No debe presentarse como verificación oficial de LEIDSA.
