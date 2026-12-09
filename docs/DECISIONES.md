# Decisiones abiertas

Puntos donde los materiales se contradicen o no definen algo. El esqueleto tomó la opción marcada **(provisional)**; confirmar con el equipo/cliente.

| # | Tema | Lo que dicen las fuentes | Provisional en el esqueleto |
|---|---|---|---|
| D1 | Tipo de identificadores | Diagrama general v3 y `schema.json`: texto (UUID v7). Diagrama v4 de Informe y diagrama de Vicerrectoría: `int`. | UUID v7 como texto |
| D3 | Idioma de nombres | Tablas en inglés (`schema.json`), clases en español (diagramas). | `db_table` en inglés como el esquema; modelos y campos en español |
| D4 | Contraseña | El esquema la separa en `credentials`; Django la guarda en `users.password`. | En `users` (AbstractBaseUser). `credentials` se descartaría o quedaría para `must_change` |
| D5 | Códigos de rol | Enumeración «por definir con el cliente». Los usados salen de las cuentas del prototipo y del diagrama de Vicerrectoría. | `DOCENTE`, `JEFE_CARRERA`, `VICERRECTORIA`, `RECTORIA`, `SECRETARIA_ACADEMICA`, `REPRESENTANTE_INSTITUCIONAL`, `ADMINISTRADOR` |
| D6 | Base de datos | La versión Node mantiene proveedores SQLite, PostgreSQL y Firebase. Con Django el ORM está pensado para SQL. | **Django usa solo PostgreSQL 17**, también en las pruebas automáticas y en la CI (lo confirmó el equipo de Administración el 4-dic-2026; el cambio de las pruebas llega con su PR de la pantalla de usuarios). Firebase y SQLite quedan solo en la versión Node. Falta decidir si se retiran junto con ella |
| D7 | Código Node (`src/`, `public/`, `test/`) | Es la implementación vigente y probada, con datos reales. | **Convive en `main`** con el esqueleto mientras se migra; se retira módulo por módulo |
| D8 | Roles como subclases | El diagrama de Vicerrectoría hereda `Vicerrectoria`, `Rectoria`… de `Usuario`; el v3 usa `AsignacionRol` con vigencia. | Roles por asignación (v3). Las operaciones de cada rol van como permisos/servicios |
| D9 | Tablas de Reportes | Semáforo, cumplimiento e histórico no están en `schema.json`. | Pendiente de diseñar en `apps/reportes` |
| D10 | Ruta de notificaciones | El prototipo las abre desde la campana dentro de Plan. | `/plan/notificaciones`; si serán de todos los módulos, mover a una ruta global |
| D11 | Quién es dueño de los usuarios | ADR-010 y ADR-011 (PR #2): la identidad vive en Node (`credentials`) y Django le reenvía el login; el Plan entra en un iframe. PR #3: Django es dueño de los usuarios (login por correo, activación y recuperación). Las dos formas no pueden convivir. | **Django es dueño de los usuarios**: es lo que quedó en `main` desde el 30-nov-2026 (ver «Unión con `main`» en `REPORTE_CAMBIOS.md`). Falta ratificarlo con los autores de ADR-010 y con los demás equipos, y decidir cómo vuelve el Plan con la sesión de Django |
