/* Datos de simulación del prototipo de Vicerrectoría (prototipo-referencia/reportes/reportes.js), tal cual.
   Los usa el repositorio en memoria (`npm run start:demo`) y las pruebas. */
import { DatosVicerrectoria, DocenteVR } from '../models/vicerrectoria.model';

const BASE_DOCENTES = [
    {
        id: 84920, nombre: "Dr. Juan Pérez Díaz", carrera: "Ing. Sistemas",
        planHoras: 360, realHoras: 414, estado: "cumplido", perfilDeseable: true,
        actividadesDetalle: [
            { nombre: "Impartir 240 hrs frente a grupo", cumplida: true },
            { nombre: "Tutorías (20 alumnos asignados)", cumplida: true },
            { nombre: "Publicación de artículo en revista JCR", cumplida: true },
            { nombre: "Participación en comité de titulación", cumplida: true }
        ],
        actividadesExtra: ["Asesoría externa a proyecto de titulación", "Taller intersemestral impartido"],
        sni: true, sniNivel: "Nivel II", puntosAcreditados: 15
    },
    {
        id: 10482, nombre: "Dr. Luis Ramos Villa", carrera: "Bioingeniería",
        planHoras: 240, realHoras: 180, estado: "critico", perfilDeseable: false,
        actividadesDetalle: [
            { nombre: "Impartir 180 hrs frente a grupo", cumplida: true },
            { nombre: "Tutorías (15 alumnos asignados)", cumplida: false }, 
            { nombre: "Publicación de artículo de divulgación", cumplida: false }
        ],
        sni: false,
        justificacion: "Discrepancia crítica detectada: Declaró 0 horas de tutoría en su informe, pero tiene asignado un padrón real de 15 alumnos en el Sistema de Control Escolar corporativo."
    },
    {
        id: 10293, nombre: "Mtra. Ana Gómez Ruiz", carrera: "Matemáticas",
        planHoras: 200, realHoras: 170, estado: "incompleto", perfilDeseable: false,
        actividadesDetalle: [
            { nombre: "Impartir 150 hrs frente a grupo", cumplida: true },
            { nombre: "Tutorías (10 alumnos asignados)", cumplida: true },
            { nombre: "Diseño de nuevo material didáctico", cumplida: false }
        ],
        sni: false
    },
    {
        id: 44102, nombre: "Dra. María Antonieta Solís", carrera: "Bioingeniería",
        planHoras: 400, realHoras: 120, estado: "extraordinario", perfilDeseable: true,
        actividadesDetalle: [
            { nombre: "Proyecto de investigación Sabático", cumplida: true },
            { nombre: "Dirección de 2 tesis de posgrado a distancia", cumplida: true }
        ],
        sni: true, sniNivel: "Candidata",
        justificacion: "Incapacidad médica legal por periodo prolongado y año sabático internacional autorizado. Estatus congelado por acuerdo de Vicerrectoría."
    }
] as unknown as Omit<DocenteVR, 'id'>[];

// Ampliación Minuta No. 18: campus, semestre, ingreso, trayectoria y evaluación estudiantil.
const EXTRA_DOC: Record<string, Partial<DocenteVR>> = {
 84920:{campus:'Tehuantepec',semestre:'5°',ingreso:2012,evalEst:4.6,
  inv:[{a:2013,t:'Optimización de redes de sensores inalámbricos',tipo:'Proyecto',campus:'Tehuantepec'},
       {a:2016,t:'Sistemas de recomendación para bibliotecas universitarias',tipo:'Artículo',campus:'Tehuantepec'},
       {a:2019,t:'Estancia de investigación en cómputo distribuido',tipo:'Estancia',campus:'Externo'},
       {a:2022,t:'Detección de anomalías en tráfico de red con aprendizaje automático',tipo:'Artículo JCR',campus:'Tehuantepec'},
       {a:2025,t:'Plataforma de monitoreo energético del campus',tipo:'Proyecto',campus:'Tehuantepec'}]},
 10482:{campus:'Tehuantepec',semestre:'3°',ingreso:2018,evalEst:3.4,
  inv:[{a:2019,t:'Biomateriales a partir de residuos agrícolas',tipo:'Proyecto',campus:'Tehuantepec'},
       {a:2023,t:'Divulgación: la bioingeniería en el Istmo',tipo:'Divulgación',campus:'Externo'}]},
 10293:{campus:'Tehuantepec',semestre:'1°',ingreso:2015,evalEst:4.1,
  inv:[{a:2017,t:'Material didáctico para cálculo diferencial',tipo:'Material',campus:'Tehuantepec'},
       {a:2021,t:'Modelos matemáticos de crecimiento poblacional regional',tipo:'Artículo',campus:'Tehuantepec'}]},
 44102:{campus:'Tehuantepec',semestre:'7°',ingreso:2009,evalEst:4.8,
  inv:[{a:2010,t:'Ingeniería de tejidos: andamios biodegradables',tipo:'Proyecto',campus:'Tehuantepec'},
       {a:2014,t:'Patente: dispositivo de cultivo celular de bajo costo',tipo:'Patente',campus:'Tehuantepec'},
       {a:2018,t:'Red temática de biomateriales',tipo:'Red',campus:'Externo'},
       {a:2024,t:'Proyecto sabático: biosensores para diagnóstico rural',tipo:'Proyecto',campus:'Externo'}]}
};

/** Premios y patentes de cada docente (la tarjeta «Distinciones» los suma). */
const DISTINCIONES: Record<string, number> = { '84920': 2, '44102': 3 };

export const CAMPUS_PROTOTIPO: Record<string, string[]> = {'Tehuantepec':['Ing. Sistemas','Bioingeniería','Matemáticas'],'Ixtepec':['Ing. Computación','Administración'],'Juchitán':['Ing. Petrolera','Enfermería']};
export const PERIODOS_PROTOTIPO: string[] = ['2025-2026','2024-2025'];
export const EVAL_CARRERA_PROTOTIPO: Record<string, number> = {'Ing. Sistemas':4.4,'Bioingeniería':3.9,'Matemáticas':4.1,'Ing. Computación':4.3,'Administración':4.0,'Ing. Petrolera':3.7,'Enfermería':4.5};

export function datosPrototipo(): DatosVicerrectoria {
  const docentes = BASE_DOCENTES.map((d) => {
    const id = String((d as unknown as { id: number }).id);
    return { ...structuredClone(d), ...structuredClone(EXTRA_DOC[id] ?? {}), distinciones: DISTINCIONES[id] ?? 0, id } as DocenteVR;
  });
  return {
    docentes,
    campus: structuredClone(CAMPUS_PROTOTIPO),
    periodos: [...PERIODOS_PROTOTIPO],
    evalCarrera: { ...EVAL_CARRERA_PROTOTIPO },
    nota: 'Datos de simulación',
  };
}
