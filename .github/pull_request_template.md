## Qué cambia

<!-- En pocas líneas y en lenguaje sencillo: qué hace este PR y por qué. -->

## Cómo se prueba

<!-- Pasos para probarlo a mano, si aplica. -->

## Antes de pedir revisión

- [ ] La rama sale de `main` (o, si va encima de otro PR, lo digo aquí: «va después de #…»).
- [ ] Pruebas en verde: backend, `frontend` (`npm test` y `npm run build`) y, si toqué Administración, `modulos/administracion` (`npm test` y `npm run build:sigd`).
- [ ] Agregué la entrada en `docs/REPORTE_CAMBIOS.md`.
- [ ] Si cambié código, corrí `graphify update .` y subí `graphify-out/`.
- [ ] No hay nombres de empresas ni datos personales reales.

## Revisión

- [ ] Lo revisa y lo une **otra persona**, de otro equipo si toca `core/`, `layout/`, `shared/`, `apps/core` o `apps/identidad`.
