"""Forma JSON de las respuestas de Reportes (docs/REPORTES_CONTRATO.md)."""


def padron(p) -> dict:
    return {
        "docentes": [
            {
                "id": d.id,
                "numero_empleado": d.numero_empleado,
                "nombre": d.nombre,
                "correo": d.correo,
                "estado": d.estado,
                "roles": list(d.roles),
                "campus": d.campus,
                "carrera": d.carrera,
                "categoria": d.categoria,
                "es_investigador": d.es_investigador,
                "fecha_ingreso": d.fecha_ingreso.isoformat() if d.fecha_ingreso else None,
            }
            for d in p.docentes
        ],
        "campus": [{"nombre": c.nombre, "carreras": list(c.carreras)} for c in p.campus],
        "periodos": p.periodos,
    }
