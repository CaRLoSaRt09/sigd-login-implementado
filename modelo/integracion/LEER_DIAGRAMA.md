# E-R y modelo relacional de integración

`SIGD_ER_INTEGRADO.pdf` contiene 11 láminas:

1. Conceptual de identidad, adscripción y autoridad.
2. Conceptual de Plan, Informe y trazabilidad.
3. Leyenda del modelo físico.
4. Vista relacional general de las 58 tablas y 90 FK.
5. Estructura académica.
6. Identidad docente.
7. Seguridad, roles y auditoría.
8. Catálogos configurables.
9. Plan, Informe y evidencias.
10. Versionado y revisión.
11. Indicadores y paneles.

La vista general se consulta ampliada. Para leer campos y conexiones, usar las láminas por dominio. Las tablas grises son referencias externas, no duplicados físicos. La leyenda distingue PK, FK, UQ, UQ*, obligatoriedad y cardinalidad. Una FK no obliga a que exista al menos un hijo.

El modelo se mantiene en `../schema.json`; el mismo contrato se utiliza en `src/schema.json` y en las migraciones PostgreSQL. Esta integración no altera sus 58 tablas ni sus 90 relaciones. `sigd_control` es un esquema técnico separado y no está representado como una segunda identidad institucional.

Fuentes: DOT/SVG de las dos conceptuales y `SIGD_ER_COMPLETO.mmd` para el contrato completo. `SIGD_ER_EDITABLE.drawio` conserva las 15 pestañas del modelo relacional editable previo, con el mismo contrato; no incluye como pestañas las dos conceptuales nuevas. Las fuentes del modelo físico están en `../diagrama_relacional/`.

Regenerar las vistas conceptuales con `node tools/generate-er.cjs` desde la raíz, teniendo `@viz-js/viz` disponible o indicando `VIZ_JS`. `node tools/render-er.cjs` genera sus PDF con Playwright y Chrome instalado; `CHROME_PATH` permite indicar el ejecutable. `python tools/build-adrs.py` reconstruye los ADR y combina el PDF, con ReportLab, Pillow y pypdf instalados. Los textos están en `tools/adr_content.py`; los Markdown entregados también son editables.

El Draw.io conserva su geometría generada; no se declara una nueva revisión interactiva dentro de Draw.io. La comprobación y revisión visual de esta entrega se realizaron sobre los PDF finales y las vistas SVG. Ver `qa-conceptual.json`, ADR-011 y `docs/VALIDACION_INTEGRACION.md`.
