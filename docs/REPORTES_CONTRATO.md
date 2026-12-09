# Contrato · Vicerrectoría / Reportes

Qué datos usa el tablero de Vicerrectoría, de dónde salen y qué falta para que todo sea real.

## Endpoint

`GET /api/reportes/padron/` · requiere sesión y acceso al módulo `reportes` (Vicerrectoría, Rectoría, secretarías y
representante institucional; **no** el Jefe de carrera). Sin sesión → 403; un docente o un Jefe de carrera → 403.

```json
{
  "docentes": [
    {
      "id": "0193…",                     // id de la cuenta
      "numero_empleado": "209",
      "nombre": "Ana Ramírez",
      "correo": "ana.ramirez@unistmo.example",
      "estado": "activo",                // activo | sin_activar (las cuentas dadas de baja no entran)
      "roles": ["DOCENTE"],
      "campus": "Tehuantepec",           // o null
      "carrera": "Ingeniería en Computación",
      "categoria": "Asociado A",
      "es_investigador": false,          // de la categoría docente
      "fecha_ingreso": "2026-01-01"      // o null
    }
  ],
  "campus": [{ "nombre": "Ixtepec", "carreras": ["Licenciatura en Derecho", "…"] }],
  "periodos": ["2026-2027 A", "2025-2026 B"]   // del más reciente al más antiguo
}
```

- **Padrón:** cuentas con rol académico (`DOCENTE` o `JEFE_CARRERA`), activas o sin activar, ordenadas por nombre.
  La regla de qué campus, carrera y categoría están vigentes hoy es la de Usuarios (`ServicioUsuarios.listar()`).
- **Campus:** solo los activos que ofrecen alguna carrera activa, con sus carreras en orden alfabético.

Capas: `api/views.py (PadronView)` → `servicios.py (ServicioReportes)` → `repositorios.py (RepositorioPadronDjango |
RepositorioPadronMemoria)`.

## Qué es real y qué es simulación

| Dato del tablero | Hoy | Cuando exista… |
|---|---|---|
| Docentes, número de empleado, campus, carrera, categoría, ingreso | **Real** (API) | — |
| Filtros de campus y carrera, periodos | **Real** (API) | — |
| Horas planeadas y reportadas, semáforo, actividades comprometidas vs. realizadas | Simulación | Plan de Trabajo e Informe de Actividades con API |
| Reprobación por campus, carrera, semestre y profesor | Simulación | Datos de control escolar |
| SNII, perfil deseable, distinciones, trayectoria | Simulación (un investigador por categoría siempre sale en SNII) | Grados y distinciones (`degrees`, `distinctions`) |
| Evaluación estudiantil | Simulación | Su fuente |
| Histórico y Muro de Honor | Texto del prototipo | Datos de periodos anteriores |

La simulación vive en `frontend/src/app/features/reportes/data-access/simulacion.ts`. Es **determinista**: las
cifras de cada docente salen de su número de empleado, así que no cambian al recargar. El tablero lo avisa junto a
los filtros: «Padrón real del SIGD · métricas de simulación».

Con `npm run start:demo` (`fuenteDatos: 'memoria'`) se usan los cuatro docentes del prototipo, sin backend.
