# Revisión de la rama Django/Angular

> **Aviso (4 de diciembre de 2026):** este documento describe la integración del PR #2 (identidad en Node y Plan en un iframe). Esa parte **no quedó en `main`**: al unir el PR #3 se eligió que Django sea dueño de los usuarios. Lo que sí está implementado se explica en `README.md` y en `docs/REPORTE_CAMBIOS.md` («Unión con `main`»). El documento se conserva como antecedente; su ratificación sigue pendiente entre equipos (ver D11 en `docs/DECISIONES.md`).

Fecha: 30/11/2026, hora de México. Fuente: rama `esqueleto-django-angular`, commit `2466d7f796433d6f900d6794778e66fb49b5bca1`. El PR #1 se fusionó como `56e7aaf6a53951e23729c40c55d61547ac61cf49` durante la revisión.

El trabajo recibido aporta un marco Angular con acceso, selector y rutas por módulo; una estructura Django por contexto; interfaces de repositorios; identidad y ejemplo de Periodo; integración del módulo de Administración; Docker y CI. Las pruebas originales verificaban ese alcance. Plan, Informe y Reportes tenían rutas marcadas como pendientes. Una CI verde del esqueleto no demostraba que los tres módulos estuvieran implementados ni que compartieran la base anterior.

| Hallazgo verificado | Efecto | Resolución de esta integración |
| --- | --- | --- |
| El ORM crea `users`, `roles`, `role_assignments`, `periods` con columnas diferentes del esquema PostgreSQL existente | Colisión al migrar sobre `public`; las lecturas tampoco son compatibles | `public` pertenece al contrato canónico y `sigd_control` a las migraciones técnicas de Django; las APIs institucionales delegan en el repositorio común |
| El login usa `users.password` del ORM; la base anterior usa `credentials.password_hash` | Una cuenta existente no es automáticamente una cuenta autenticable en el esqueleto | Una sola credencial y cookie `sigd` para Angular, Django y Plan |
| El POST anónimo de sesión es una APIView sin protección CSRF explícita | SessionAuthentication no exige CSRF a una petición anónima de login | Controlador Django con `csrf_protect`; obtención y rotación del token; pruebas con `enforce_csrf_checks=True` |
| Node generaba UUID v4 aunque ADR-006 requiere v7 | Desviación del acuerdo para nuevas entidades | Generador v7 del backend; se preservan las claves históricas |
| Bootstrap de jefatura incluía docentes de cualquier carrera si tenía permiso de revisión | Revelación de nombres fuera del alcance asignado | Filtrado por carrera o delegación vigente; prueba negativa y de delegación |
| SesionService no marcaba como cargado el perfil recibido al entrar | Un guard podía volver a cargar o sustituir el estado de acceso | Perfil cargado al autenticar y limpio al salir; misma sesión recuperada al recargar |
| El ejemplo de Periodo escribía en tablas del ORM experimental | Aun corrigiendo login, el periodo seguía duplicado | Adaptación del contrato Angular al periodo canónico; se conservan creación, unicidad, rechazo de traslapes y permisos |

El Plan se integra conservando su interfaz y dominio originales. Angular lo monta en un iframe del mismo origen; los cambios de módulo vuelven al router Angular y la sesión no se reinicia. Django actúa como entrada HTTP y adaptador del repositorio. Node sigue siendo parte del backend: no se presenta como una migración completa a Python.

La autorización sigue en el dominio. El servidor comprueba vigencia, carrera, delegaciones, ventanas de captura, revisión de todas las secciones, no autoaprobación, concurrencia e idempotencia. El Informe referencia la versión aprobada exacta del Plan. Las reglas no dependen de los guards ni de lo que oculte la interfaz.

Los códigos de rol del perfil se adaptan a los del marco Angular sin cambiar los permisos almacenados. Los roles futuros necesitan un contrato acordado y pruebas; traducir su nombre visible no crea permisos nuevos.

Límites vigentes: el Plan no se convierte en componentes Angular nativos; otros módulos conservan el avance real de sus equipos. No se validó carga institucional, correo de recuperación, MFA, despliegue productivo ni un proyecto Firebase en la nube. El límite de intentos es local al proceso y al identificador/dirección observados; una infraestructura con varios nodos necesitará un limitador compartido.

Ver [ADR-010](adr/ADR-010_Integracion_Django_Plan_PostgreSQL.md), [ADR-011](adr/ADR-011_Modelo_Entidad_Relacion_SIGD.md) y [evidencia de validación](VALIDACION_INTEGRACION.md).
