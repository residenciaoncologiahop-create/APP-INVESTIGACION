import type {
  ManuscriptSectionKey,
  StudyDesignTemplate,
} from "./types";

export interface EquatorChecklistItemDef {
  id: string;
  number: string;
  title: string;
  sectionKey: ManuscriptSectionKey;
  whatToIncludeFundamental: string;
  whatToIncludeAdvanced: string;
  exampleSnippet?: string;
}

export interface SocraticQuestionDef {
  id: string;
  label: string;
  placeholder: string;
  whyWeAskFundamental: string;
  whyWeAskAdvanced: string;
}

export interface SectionPedagogicalBlueprint {
  key: ManuscriptSectionKey;
  title: string;
  protocolTitle: string;
  shortLabel: string;
  objectiveFundamental: string;
  objectiveAdvanced: string;
  structureSteps: string[];
  commonPitfalls: string[];
  englishTenseRule: string;
  socraticQuestions: Record<StudyDesignTemplate, SocraticQuestionDef[]>;
}

export const EQUATOR_CHECKLISTS: Record<StudyDesignTemplate, EquatorChecklistItemDef[]> = {
  strobe: [
    {
      id: "strobe-1a",
      number: "1a",
      title: "Diseño del estudio en el título o resumen",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Indicá explícitamente el diseño del estudio (ej. estudio de cohorte retrospectiva, casos y controles o transversal) en el título o en el resumen.",
      whatToIncludeAdvanced:
        "Empleá un término metodológico estandarizado reconocible en indexación MeSH/DeCS para evitar ambigüedad en revisiones sistemáticas futuras.",
      exampleSnippet: "Supervivencia en cáncer de pulmón avanzado: estudio de cohorte retrospectiva institucional.",
    },
    {
      id: "strobe-1b",
      number: "1b",
      title: "Resumen estructurado informativo y equilibrado",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Resumí en 250–300 palabras qué se hizo y qué se halló (Antecedentes, Métodos, Resultados con cifras clave y Conclusiones).",
      whatToIncludeAdvanced:
        "Reportá tamaños muestrales exactos, medidas de efecto/tendencia central con dispersión (mediana y RIC o IC 95%) y evitá sobreinterpretar hallazgos no significativos.",
    },
    {
      id: "strobe-2",
      number: "2",
      title: "Fundamento científico y vacío de conocimiento",
      sectionKey: "introduction",
      whatToIncludeFundamental:
        "Explicá por qué importa el problema clínico, qué se sabe actualmente y qué pregunta sigue sin respuesta en tu contexto.",
      whatToIncludeAdvanced:
        "Construí la introducción en embudo conciso (3–4 párrafos): carga epidemiológica → evidencia previa y sus limitaciones locales/metodológicas → brecha específica que justifica el estudio.",
    },
    {
      id: "strobe-3",
      number: "3",
      title: "Objetivos específicos e hipótesis",
      sectionKey: "introduction",
      whatToIncludeFundamental:
        "Cerrá la Introducción enunciando el objetivo primario (y secundarios si los hay) de manera clara y medible.",
      whatToIncludeAdvanced:
        "Formulá el objetivo con estructura PICO/PECO implícita (población, exposición/intervención, comparador si aplica, desenlace y horizonte temporal).",
    },
    {
      id: "strobe-4",
      number: "4",
      title: "Diseño del estudio en Métodos",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Presentá al inicio de Materiales y Métodos los elementos clave del diseño (observacional, retrospectivo/prospectivo, unicéntrico/multicéntrico).",
      whatToIncludeAdvanced:
        "Justificá la direccionalidad temporal de recolección de datos y explicitá el seguimiento de la guía STROBE.",
    },
    {
      id: "strobe-5",
      number: "5",
      title: "Ámbito, centros y fechas relevantes",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Describí el hospital/servicio, la ciudad/país y el período exacto de reclutamiento, exposición y cierre de seguimiento.",
      whatToIncludeAdvanced:
        "Especificá la fecha de censura administrativa para análisis de supervivencia y el marco temporal exacto que delimita posibles cambios en el estándar terapéutico.",
    },
    {
      id: "strobe-6",
      number: "6",
      title: "Criterios de elegibilidad y fuentes de selección",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Detallá los criterios de inclusión y exclusión y de dónde salieron los registros (historias clínicas, registro de patología, comité de tumores).",
      whatToIncludeAdvanced:
        "Indicá si la inclusión fue consecutiva para evaluar sesgo de selección y especificá los métodos de seguimiento y pérdidas.",
    },
    {
      id: "strobe-7",
      number: "7",
      title: "Definición operativa de variables y desenlaces",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Definí con precisión cada desenlace primario, exposiciones, variables clínicas y criterios diagnósticos o de estadificación (ej. AJCC 8.ª, RECIST 1.1).",
      whatToIncludeAdvanced:
        "Identificá explícitamente variables confusoras y modificadoras de efecto, así como los criterios de codificación para datos faltantes.",
    },
    {
      id: "strobe-9",
      number: "9",
      title: "Control de sesgos y consideraciones éticas",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Explicá qué medidas tomaste para evitar errores de medición y mencioná la aprobación del Comité de Ética y el manejo del consentimiento informado.",
      whatToIncludeAdvanced:
        "Detallá estrategias contra sesgo de información/selección (revisión independiente, auditoría con cita fuente, seudoanonimización) y el marco normativo ético (Declaración de Helsinki).",
    },
    {
      id: "strobe-12",
      number: "12",
      title: "Métodos estadísticos y manejo de datos faltantes",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Nombrá qué medidas descriptivas usaste (media/DE o mediana/RIC), qué pruebas estadísticas aplicaste y qué software utilizaste.",
      whatToIncludeAdvanced:
        "Especificá verificación de normalidad, pruebas bilaterales, nivel α, estimadores de Kaplan-Meier / log-rank / regresión de Cox si aplica, y manejo explícito de missing data (análisis de casos completos vs. imputación).",
    },
    {
      id: "strobe-13-14",
      number: "13–14",
      title: "Participantes incluidos y características basales (Tabla 1)",
      sectionKey: "results",
      whatToIncludeFundamental:
        "Informá cuántos pacientes se evaluaron, cuántos se excluyeron (y por qué) y describí las características basales demográficas y clínicas.",
      whatToIncludeAdvanced:
        "Reportá el número de datos faltantes por cada variable de interés y el tiempo mediano de seguimiento (idealmente con método Kaplan-Meier inverso).",
    },
    {
      id: "strobe-15-16",
      number: "15–16",
      title: "Resultados de desenlaces principales (objetivos y sin citas)",
      sectionKey: "results",
      whatToIncludeFundamental:
        "Presentá los hallazgos del desenlace primario y secundarios en tono estrictamente objetivo, sin interpretar ni citar bibliografía.",
      whatToIncludeAdvanced:
        "Informá frecuencias absolutas y relativas (n, %), estimaciones no ajustadas y ajustadas con intervalos de confianza del 95% y valores p exactos.",
    },
    {
      id: "strobe-18",
      number: "18",
      title: "Resumen del hallazgo principal",
      sectionKey: "discussion",
      whatToIncludeFundamental:
        "Abrí la Discusión respondiendo directamente al objetivo del estudio en el primer párrafo, sin repetir todos los números de Resultados.",
      whatToIncludeAdvanced:
        "Sintetizá la magnitud y dirección clínica del hallazgo principal usando lenguaje de asociación (evitando inferencia causal en estudios observacionales).",
    },
    {
      id: "strobe-19",
      number: "19",
      title: "Fortalezas y limitaciones metodológicas",
      sectionKey: "discussion",
      whatToIncludeFundamental:
        "Reconocé honestamente las limitaciones (carácter retrospectivo, tamaño muestral, datos faltantes) y explicá cómo intentaste mitigarlas.",
      whatToIncludeAdvanced:
        "Discutí la dirección y magnitud potencial de cada sesgo (selección, información, confusión residual) sin descalificar el aporte clínico del trabajo.",
    },
    {
      id: "strobe-20-21",
      number: "20–21",
      title: "Contraste con la literatura, aplicabilidad y conclusión",
      sectionKey: "discussion",
      whatToIncludeFundamental:
        "Compará tus resultados con estudios previos citados, comentá qué implican para la práctica médica y cerrá con una conclusión prudente.",
      whatToIncludeAdvanced:
        "Evaluá la validez externa (generalizabilidad) frente a cohortes de referencia y ensayos pivotales, y proponé líneas concretas de investigación futura.",
    },
  ],

  care: [
    {
      id: "care-1",
      number: "1",
      title: "Título con 'Reporte de caso' y foco clínico",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Incluí explícitamente las palabras 'reporte de caso' (o 'serie de casos') junto con el diagnóstico o intervención más relevante.",
      whatToIncludeAdvanced:
        "Destacá la singularidad clínica o el fenómeno terapéutico/toxicidad inusual que aporta aprendizaje transferible al lector.",
    },
    {
      id: "care-2-3",
      number: "2–3",
      title: "Resumen estructurado y palabras clave (2–5)",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Sintetizá qué hace único al caso, los hallazgos principales, la intervención y la lección clínica clave, más 2 a 5 palabras clave DeCS/MeSH.",
      whatToIncludeAdvanced:
        "Asegurá que la conclusión del resumen refleje una lección práctica aplicable sin extrapolar eficacia poblacional a partir de un caso único.",
    },
    {
      id: "care-4",
      number: "4",
      title: "Introducción breve con relevancia clínica",
      sectionKey: "introduction",
      whatToIncludeFundamental:
        "Explicá brevemente la patología y por qué este caso merece ser reportado (rareza, presentación atípica, respuesta o toxicidad relevante).",
      whatToIncludeAdvanced:
        "Mantener una extensión acotada (2–3 párrafos) respaldada en literatura actualizada, evitando una revisión narrativa exhaustiva.",
    },
    {
      id: "care-5-6",
      number: "5–6",
      title: "Información del paciente (anonimizada) y hallazgos clínicos",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Describí edad, sexo, motivo de consulta, antecedentes relevantes y examen físico eliminando todo dato identificatorio.",
      whatToIncludeAdvanced:
        "Protegé estrictamente la identidad (sin fechas exactas innecesarias ni datos indirectamente identificables) y especificá comorbilidades, ECOG y antecedentes heredofamiliares.",
    },
    {
      id: "care-7-8",
      number: "7–8",
      title: "Línea de tiempo y evaluación diagnóstica",
      sectionKey: "results",
      whatToIncludeFundamental:
        "Narrá la cronología del caso, estudios diagnósticos (laboratorio, imágenes, anatomía patológica, biología molecular) y diagnósticos diferenciales.",
      whatToIncludeAdvanced:
        "Incluí criterios diagnósticos/estadificación validados, desafíos diagnósticos encontrados y pronóstico estimado al diagnóstico.",
    },
    {
      id: "care-9-10",
      number: "9–10",
      title: "Intervención terapéutica, seguimiento y desenlaces",
      sectionKey: "results",
      whatToIncludeFundamental:
        "Detallá fármacos, dosis, duración, cambios de tratamiento, respuesta clínica/radiológica y eventos adversos durante el seguimiento.",
      whatToIncludeAdvanced:
        "Reportá toxicidades graduadas (ej. CTCAE v5.0), adherencia/tolerabilidad y desenlaces evaluados tanto por el clínico como por el paciente.",
    },
    {
      id: "care-11",
      number: "11",
      title: "Discusión: fortalezas, limitaciones y literatura relevante",
      sectionKey: "discussion",
      whatToIncludeFundamental:
        "Contrastá el caso con reportes similares en la literatura, señalá qué aporta de nuevo y cerrá con las lecciones clínicas principales.",
      whatToIncludeAdvanced:
        "Analizá plausibilidad biológica/fisiopatológica, limitaciones inherentes al reporte de caso y recomendaciones prudentes para la práctica clínica.",
    },
    {
      id: "care-13",
      number: "13",
      title: "Consentimiento informado del paciente",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Confirmá explícitamente que se obtuvo consentimiento informado por escrito del paciente (o representante) para publicar el caso e imágenes.",
      whatToIncludeAdvanced:
        "Documentá la aprobación institucional o exención del Comité de Ética cuando corresponda según normativa local.",
    },
  ],

  consort: [
    {
      id: "consort-1a",
      number: "1a",
      title: "Identificación como ensayo aleatorizado en el título",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Incluí explícitamente la mención de 'ensayo clínico aleatorizado' (o fase del ensayo) en el título.",
      whatToIncludeAdvanced:
        "Especificá población, intervención experimental, comparador y diseño (paralelo, cruzado, no inferioridad) siguiendo CONSORT.",
    },
    {
      id: "consort-1b",
      number: "1b",
      title: "Resumen estructurado según CONSORT-Abstract",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Incluí diseño, participantes, intervención, objetivo, desenlace primario, asignación aleatoria, enmascaramiento, resultados principales y registro del ensayo.",
      whatToIncludeAdvanced:
        "Reportá número analizado por brazo, estimación del efecto con IC 95%, eventos adversos relevantes y código de registro (ClinicalTrials.gov / RePIS).",
    },
    {
      id: "consort-2",
      number: "2",
      title: "Antecedentes científicos, justificación y objetivos",
      sectionKey: "introduction",
      whatToIncludeFundamental:
        "Justificá la intervención experimental frente al estándar actual y planteá los objetivos e hipótesis específicas.",
      whatToIncludeAdvanced:
        "Fundamentá la plausibilidad biológica y la evidencia preclínica o fase previa que respalda la hipótesis de superioridad/no inferioridad.",
    },
    {
      id: "consort-3-5",
      number: "3–5",
      title: "Diseño del ensayo, participantes e intervenciones",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Describí el diseño (razón de asignación), criterios de elegibilidad, centros y detalles replicables de cada intervención/brazo.",
      whatToIncludeAdvanced:
        "Especificá modificaciones de dosis, terapias concomitantes permitidas/prohibidas y criterios de discontinuación.",
    },
    {
      id: "consort-6-7",
      number: "6–7",
      title: "Desenlaces preespecificados y cálculo del tamaño muestral",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Definí el desenlace primario y secundarios (cómo y cuándo se miden) y cómo se calculó el tamaño muestral.",
      whatToIncludeAdvanced:
        "Detallá potencia estadística (1−β), error α, tamaño del efecto clínicamente relevante esperado, tasa de pérdidas prevista y reglas de análisis interino.",
    },
    {
      id: "consort-8-11",
      number: "8–11",
      title: "Aleatorización, ocultamiento de asignación y cegamiento",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Explicá cómo se generó la secuencia aleatoria, cómo se ocultó la asignación y quién permaneció cegado (pacientes, médicos, evaluadores).",
      whatToIncludeAdvanced:
        "Especificá estratificación, tamaño de bloques, mecanismo centralizado de ocultamiento y si la evaluación radiológica/patológica fue independiente y cegada.",
    },
    {
      id: "consort-12",
      number: "12",
      title: "Análisis estadístico (intención de tratar / por protocolo)",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Indicá los métodos estadísticos para comparar brazos en el desenlace primario y si el análisis fue por intención de tratar (ITT).",
      whatToIncludeAdvanced:
        "Explicitá análisis de subgrupos preespecificados vs. exploratorios, control de multiplicidad y registro ético/protocolo.",
    },
    {
      id: "consort-13-19",
      number: "13–19",
      title: "Flujo de participantes, tabla basal, eficacia y seguridad",
      sectionKey: "results",
      whatToIncludeFundamental:
        "Reportá reclutados, aleatorizados, pérdidas, tabla basal por brazo, resultados del desenlace primario y eventos adversos/daños.",
      whatToIncludeAdvanced:
        "Presentá efectos absolutos y relativos (HR/RR/RD con IC 95%), adherencia por brazo y tabla de eventos adversos serios y de grado ≥3.",
    },
    {
      id: "consort-20-22",
      number: "20–22",
      title: "Limitaciones, generalizabilidad e interpretación equilibrada",
      sectionKey: "discussion",
      whatToIncludeFundamental:
        "Interpretá el balance beneficio-riesgo en contexto de la evidencia previa, detallá limitaciones y formulá conclusiones ajustadas a los datos.",
      whatToIncludeAdvanced:
        "Analizá fuentes de sesgo potencial, imprecisión, aplicabilidad externa a la práctica real y coherencia con ensayos previos.",
    },
  ],

  prisma: [
    {
      id: "prisma-1",
      number: "1",
      title: "Identificación como revisión sistemática/metaanálisis en el título",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Indicá explícitamente en el título si se trata de una revisión sistemática y/o metaanálisis.",
      whatToIncludeAdvanced:
        "Integrá población, intervención/exposición y desenlace clave para máxima recuperabilidad en bases bibliográficas.",
    },
    {
      id: "prisma-2",
      number: "2",
      title: "Resumen estructurado PRISMA 2020",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Resumí objetivo, fuentes consultadas, criterios de elegibilidad, método de síntesis, número de estudios incluidos, hallazgos y limitaciones.",
      whatToIncludeAdvanced:
        "Incluí número de registro PROSPERO, fecha de última búsqueda, evaluación de riesgo de sesgo y dirección/certeza global del efecto.",
    },
    {
      id: "prisma-3-4",
      number: "3–4",
      title: "Justificación y pregunta PICO explícita",
      sectionKey: "introduction",
      whatToIncludeFundamental:
        "Explicá por qué se necesita esta revisión ahora y formulá el objetivo siguiendo los componentes PICO.",
      whatToIncludeAdvanced:
        "Contrastá brevemente con revisiones previas para demostrar qué nueva evidencia o método estadístico aporta tu síntesis.",
    },
    {
      id: "prisma-5-7",
      number: "5–7",
      title: "Criterios de elegibilidad, bases de datos y estrategia de búsqueda",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Definí criterios de inclusión/exclusión, bases consultadas (PubMed, Embase, Cochrane, LILACS), fechas y ecuación booleana completa.",
      whatToIncludeAdvanced:
        "Declarar registro previo del protocolo (ej. PROSPERO), filtros aplicados, literatura gris y estrategia reproducible para al menos una base.",
    },
    {
      id: "prisma-8-11",
      number: "8–11",
      title: "Selección de estudios, extracción y riesgo de sesgo",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Explicá cuántos revisores cribaron y extrajeron datos (idealmente por duplicado independiente) y qué herramienta de riesgo de sesgo usaste (RoB 2, NOS, ROBINS-I).",
      whatToIncludeAdvanced:
        "Detallá cómo se resolvieron discrepancias, el cálculo de concordancia (kappa) y la evaluación de certeza de evidencia (GRADE).",
    },
    {
      id: "prisma-13",
      number: "13",
      title: "Métodos de síntesis y heterogeneidad",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Describí cómo sintetizaste los resultados (síntesis narrativa o metaanálisis de efectos fijos/aleatorios) y cómo evaluaste heterogeneidad (I²).",
      whatToIncludeAdvanced:
        "Especificá medidas de efecto agrupadas, análisis de sensibilidad, subgrupos y evaluación de sesgo de publicación (funnel plot / Egger).",
    },
    {
      id: "prisma-16-20",
      number: "16–20",
      title: "Flujo PRISMA, características de estudios, riesgo de sesgo y síntesis",
      sectionKey: "results",
      whatToIncludeFundamental:
        "Informá registros identificados, cribados, excluidos con motivos y estudios incluidos; resumí sus características, riesgo de sesgo y hallazgos.",
      whatToIncludeAdvanced:
        "Presentá estimaciones agrupadas con IC 95%, estadísticos de heterogeneidad (I², τ², Q) y resultados de análisis de sensibilidad sin interpretación editorial.",
    },
    {
      id: "prisma-23",
      number: "23",
      title: "Discusión: interpretación, limitaciones y certeza de evidencia",
      sectionKey: "discussion",
      whatToIncludeFundamental:
        "Interpretá los hallazgos principales, discutí limitaciones de los estudios incluidos y del proceso de revisión, y señalá implicaciones clínicas.",
      whatToIncludeAdvanced:
        "Integrá el nivel de certeza GRADE, posibles sesgos de reporte y prioridades concretas para futuros ensayos o cohortes.",
    },
  ],

  protocol: [
    {
      id: "proto-1",
      number: "1",
      title: "Título del protocolo, resumen ejecutivo y palabras clave",
      sectionKey: "title_abstract",
      whatToIncludeFundamental:
        "Presentá un título descriptivo con diseño y ámbito, un resumen claro del proyecto y palabras clave DeCS/MeSH.",
      whatToIncludeAdvanced:
        "Asegurá coherencia terminológica entre el título, la pregunta de investigación y el desenlace primario exigido por el Comité de Docencia e Investigación.",
    },
    {
      id: "proto-2",
      number: "2",
      title: "Planteamiento del problema y marco teórico",
      sectionKey: "introduction",
      whatToIncludeFundamental:
        "Describí la relevancia clínica/epidemiológica del tema, el estado actual del conocimiento y el vacío que origina el protocolo.",
      whatToIncludeAdvanced:
        "Justificá la factibilidad institucional, la pertinencia sanitaria local y cerrá con la pregunta de investigación, hipótesis y objetivos (general y específicos).",
    },
    {
      id: "proto-3",
      number: "3",
      title: "Diseño metodológico, población y criterios de selección",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Especificá el diseño propuesto, el centro, el período de estudio, criterios de inclusión/exclusión y tamaño muestral estimado.",
      whatToIncludeAdvanced:
        "Fundamentá el cálculo muestral o la justificación de muestra por conveniencia/consecutiva y el flujo operativo de reclutamiento.",
    },
    {
      id: "proto-4",
      number: "4",
      title: "Operacionalización de variables y plan de análisis",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Listá las variables principales (definición, tipo, unidad/categorías), fuentes de datos y pruebas estadísticas proyectadas.",
      whatToIncludeAdvanced:
        "Definí el desenlace primario, variables confusoras, control de calidad de datos, manejo de datos faltantes y software bioestadístico.",
    },
    {
      id: "proto-5",
      number: "5",
      title: "Aspectos éticos, confidencialidad y protección de datos",
      sectionKey: "methods",
      whatToIncludeFundamental:
        "Explicá la aprobación por Comité de Ética, solicitud de consentimiento informado (o dispensa justificada en retrospectivos) y seudoanonimización.",
      whatToIncludeAdvanced:
        "Referenciá la Declaración de Helsinki, Guías CIOMS y normativa nacional de protección de datos personales/habeas data.",
    },
    {
      id: "proto-6",
      number: "6",
      title: "Resultados esperados, cronograma y factibilidad",
      sectionKey: "results",
      whatToIncludeFundamental:
        "Detallá los resultados esperados (tablas/indicadores planificados), etapas del cronograma (meses) y recursos necesarios.",
      whatToIncludeAdvanced:
        "Especificá hitos medibles por fase (aprobación ética, recolección, depuración, análisis, redacción) y plan de contingencia.",
    },
    {
      id: "proto-7",
      number: "7",
      title: "Impacto esperado, limitaciones anticipadas y plan de difusión",
      sectionKey: "discussion",
      whatToIncludeFundamental:
        "Describí cómo los resultados beneficiarán la atención clínica, qué limitaciones anticipás y dónde planeás difundir el trabajo.",
      whatToIncludeAdvanced:
        "Explicá estrategias de mitigación de sesgos desde el diseño, posibles conflictos de interés y compromiso de publicación ética.",
    },
  ],
};

export const SECTION_BLUEPRINTS: Record<ManuscriptSectionKey, SectionPedagogicalBlueprint> = {
  title_abstract: {
    key: "title_abstract",
    title: "1. Título y Resumen Estructurado",
    protocolTitle: "1. Título, Resumen Ejecutivo y Descriptores",
    shortLabel: "Título y Resumen",
    objectiveFundamental:
      "Crear un título informativo que incluya el diseño del estudio, un resumen estructurado de 250–300 palabras y descriptores DeCS/MeSH precisos.",
    objectiveAdvanced:
      "Maximizar la claridad metodológica y la indexación bibliográfica cumpliendo límites estrictos de palabras, reportando estimaciones clave con dispersión y evitando conclusiones no sustentadas.",
    structureSteps: [
      "Título informativo: Población + Exposición/Intervención + Desenlace + Diseño del estudio.",
      "Resumen estructurado en 4 bloques: Antecedentes, Métodos, Resultados y Conclusiones (250–300 palabras totales).",
      "Palabras clave indexadas: 3 a 6 descriptores normalizados en DeCS (español) y MeSH (inglés).",
    ],
    commonPitfalls: [
      "Omitir el diseño del estudio en el título o en Métodos del resumen.",
      "Superar las 300 palabras o incluir siglas sin definir en el resumen.",
      "Usar palabras clave libres que no existen en DeCS/MeSH (reduce visibilidad en PubMed/LILACS).",
    ],
    englishTenseRule:
      "En inglés biomédico: Antecedentes en Present Simple; Métodos y Resultados en Past Simple; Conclusiones en Present Simple (o verbos cautelosos como 'suggest').",
    socraticQuestions: {
      strobe: [
        {
          id: "ta_pop",
          label: "¿Cuál es la población y patología central de tu estudio?",
          placeholder: "Ej. Pacientes adultos con adenocarcinoma de pulmón estadio IV tratados en un hospital público.",
          whyWeAskFundamental: "Define el núcleo del título y los descriptores MeSH/DeCS principales.",
          whyWeAskAdvanced: "Delimita el espectro poblacional y permite elegir calificadores MeSH específicos.",
        },
        {
          id: "ta_design",
          label: "¿Cuál es el diseño exacto, el ámbito y el período de inclusión?",
          placeholder: "Ej. Estudio de cohorte retrospectiva unicéntrica, período 2020–2025.",
          whyWeAskFundamental: "Cumple el ítem 1a de STROBE desde la primera lectura.",
          whyWeAskAdvanced: "Permite contextualizar temporalmente estándares terapéuticos y clasificación diagnóstica.",
        },
        {
          id: "ta_finding",
          label: "¿Cuál es el desenlace primario y el hallazgo numérico principal (si ya lo tenés)?",
          placeholder: "Ej. Mediana de supervivencia global de 14,2 meses (RIC 8,1–22,4) en N=84 pacientes.",
          whyWeAskFundamental: "Un buen resumen siempre presenta datos concretos en Resultados.",
          whyWeAskAdvanced: "Asegura congruencia entre la pregunta primaria, las estimaciones de efecto y la conclusión.",
        },
      ],
      care: [
        {
          id: "ta_pop",
          label: "¿Cuál es la patología y la característica singular de este caso?",
          placeholder: "Ej. Mujer de 52 años con toxicidad neurológica tardía inducida por inhibidores de checkpoint.",
          whyWeAskFundamental: "El título de un reporte CARE debe destacar el fenómeno clínico único.",
          whyWeAskAdvanced: "Facilita la recuperación del caso en síntesis de eventos raros o farmacovigilancia.",
        },
        {
          id: "ta_finding",
          label: "¿Cuál fue el diagnóstico final, la intervención clave y la evolución?",
          placeholder: "Ej. Confirmación por RMN y LCR, respuesta favorable tras corticosteroides en pulsos.",
          whyWeAskFundamental: "Resume la trayectoria clínica del paciente de forma clara.",
          whyWeAskAdvanced: "Vincula los hallazgos diagnósticos objetivos con la respuesta terapéutica documentada.",
        },
        {
          id: "ta_lesson",
          label: "¿Cuál es la principal lección clínica para otros médicos?",
          placeholder: "Ej. Sospechar eventos adversos inmunomediados incluso meses después de finalizar inmunoterapia.",
          whyWeAskFundamental: "Toda publicación CARE debe cerrar con un aprendizaje práctico concreto.",
          whyWeAskAdvanced: "Evita generalizaciones indebidas y enfoca el valor educativo de la observación.",
        },
      ],
      consort: [
        {
          id: "ta_pop",
          label: "¿Cuál es la población, intervención experimental y comparador?",
          placeholder: "Ej. Pacientes con cáncer colorrectal metastásico aleatorizados a esquema A vs. estándar B.",
          whyWeAskFundamental: "Estructura el núcleo PICO del título y del resumen CONSORT.",
          whyWeAskAdvanced: "Exige precisión sobre la naturaleza del control y fase del ensayo.",
        },
        {
          id: "ta_design",
          label: "¿Qué tipo de aleatorización, enmascaramiento y registro tiene el ensayo?",
          placeholder: "Ej. Ensayo fase II aleatorizado 1:1, abierto, registrado en ClinicalTrials.gov.",
          whyWeAskFundamental: "Son requisitos obligatorios de CONSORT-Abstract.",
          whyWeAskAdvanced: "Garantiza transparencia sobre riesgo de sesgo y trazabilidad del protocolo.",
        },
        {
          id: "ta_finding",
          label: "¿Cuál fue el desenlace primario (tamaño del efecto, IC 95%) y seguridad clave?",
          placeholder: "Ej. SLP mediana 11,4 vs 8,2 meses (HR 0,72; IC 95% 0,55–0,94; p=0,018).",
          whyWeAskFundamental: "Permite al lector evaluar eficacia y seguridad de un vistazo.",
          whyWeAskAdvanced: "Evita el sesgo de reporte selectivo al integrar eficacia y toxicidad relevante.",
        },
      ],
      prisma: [
        {
          id: "ta_pop",
          label: "¿Cuál es la pregunta PICO central de la revisión sistemática?",
          placeholder: "Ej. Eficacia y seguridad de biomarcadores circulantes en recaída precoz de cáncer de mama.",
          whyWeAskFundamental: "Define el alcance de la síntesis y las palabras clave.",
          whyWeAskAdvanced: "Guía la coherencia entre criterios de elegibilidad y ecuación booleana.",
        },
        {
          id: "ta_design",
          label: "¿Qué bases de datos se consultaron y hasta qué fecha?",
          placeholder: "Ej. PubMed, Embase, Cochrane CENTRAL y LILACS hasta octubre de 2026.",
          whyWeAskFundamental: "PRISMA 2020 exige transparencia sobre la cobertura bibliográfica.",
          whyWeAskAdvanced: "Permite evaluar exhaustividad y posible sesgo idiomático o de publicación.",
        },
        {
          id: "ta_finding",
          label: "¿Cuántos estudios/pacientes se incluyeron y cuál fue el hallazgo principal?",
          placeholder: "Ej. 18 estudios (N=3.420 pacientes); sensibilidad agrupada 84% (IC 95% 79–88%).",
          whyWeAskFundamental: "Resume el volumen y resultado cuantitativo/cualitativo de la evidencia.",
          whyWeAskAdvanced: "Debe complementarse con heterogeneidad y riesgo de sesgo/certeza GRADE.",
        },
      ],
      protocol: [
        {
          id: "ta_pop",
          label: "¿Qué problema clínico investigará el protocolo y en qué población?",
          placeholder: "Ej. Factores pronósticos de toxicidad hematológica en pacientes mayores con cáncer de colon.",
          whyWeAskFundamental: "Permite al Comité comprender inmediatamente el alcance del proyecto.",
          whyWeAskAdvanced: "Alinea el título del protocolo con la pregunta operacionalizable.",
        },
        {
          id: "ta_design",
          label: "¿Cuál será el diseño, el centro ejecutor y el horizonte temporal previsto?",
          placeholder: "Ej. Estudio observacional prospectivo en el Servicio de Oncología, duración 18 meses.",
          whyWeAskFundamental: "Establece la factibilidad y la categoría de revisión ética.",
          whyWeAskAdvanced: "Delimita carga operativa, consentimiento requerido y protección de datos.",
        },
        {
          id: "ta_finding",
          label: "¿Cuál es el objetivo primario que evaluará el protocolo?",
          placeholder: "Ej. Determinar la incidencia de toxicidad grado ≥3 y su asociación con evaluación geriátrica.",
          whyWeAskFundamental: "Sintetiza el propósito central en el resumen ejecutivo.",
          whyWeAskAdvanced: "Define la métrica sobre la cual se calcula el tamaño muestral y el plan estadístico.",
        },
      ],
    },
  },

  introduction: {
    key: "introduction",
    title: "2. Introducción (Estructura de Embudo)",
    protocolTitle: "2. Planteamiento del Problema, Marco Teórico y Objetivos",
    shortLabel: "Introducción",
    objectiveFundamental:
      "Guiar al lector desde la magnitud del problema hasta tu objetivo en 3–4 párrafos claros, sin caer en una revisión bibliográfica interminable.",
    objectiveAdvanced:
      "Articular un argumento en embudo riguroso (epidemiología/carga → estado del arte con evidencia clave → vacío de conocimiento concreto → objetivo medible), verificando que cada afirmación fáctica cuente con respaldo bibliográfico real.",
    structureSteps: [
      "Párrafo 1 — Magnitud del problema: epidemiología, relevancia clínica e impacto sanitario.",
      "Párrafo 2 — Qué se sabe: evidencia actual consolidada y estándares vigentes (citas clave).",
      "Párrafo 3 — Qué falta saber (vacío de conocimiento): controversias, datos locales ausentes o brechas metodológicas.",
      "Párrafo 4 — Objetivo: propósito claro y específico del estudio (en tiempo pasado para manuscrito, futuro/infinitivo para protocolo).",
    ],
    commonPitfalls: [
      "Escribir una monografía extensa de 2 páginas en lugar de ir directo al vacío de conocimiento.",
      "Hacer afirmaciones epidemiológicas o clínicas sin respaldo bibliográfico.",
      "Anticipar resultados o conclusiones del propio estudio dentro de la Introducción.",
    ],
    englishTenseRule:
      "En inglés biomédico: Present Simple para hechos establecidos ('Lung cancer remains...'), Present Perfect para evolución reciente de la literatura ('Several studies have shown...'), y Past Simple para el objetivo del trabajo realizado ('Therefore, we aimed to evaluate...').",
    socraticQuestions: {
      strobe: [
        {
          id: "intro_problem",
          label: "¿Cuál es la magnitud e importancia clínica del problema en oncología/medicina?",
          placeholder: "Ej. Alta incidencia y mortalidad en estadios avanzados, o impacto clínico en decisiones diarias.",
          whyWeAskFundamental: "Abre la parte ancha del embudo contextualizando por qué importa estudiar esto.",
          whyWeAskAdvanced: "Establece relevancia epidemiológica y sanitaria con foco en cifras verificables.",
        },
        {
          id: "intro_known",
          label: "¿Qué se sabe actualmente según la literatura o guías vigentes?",
          placeholder: "Ej. Los ensayos pivotales mostraron beneficio de inmunoterapia, pero en poblaciones muy seleccionadas.",
          whyWeAskFundamental: "Conecta tu trabajo con el conocimiento médico actual.",
          whyWeAskAdvanced: "Permite contrastar eficacia en ensayos (efficacy) vs. efectividad en vida real (real-world effectiveness).",
        },
        {
          id: "intro_gap",
          label: "¿Qué vacío de conocimiento existe (ej. falta de datos en vida real o población local)?",
          placeholder: "Ej. Escasa evidencia en hospitales públicos latinoamericanos con acceso heterogéneo a biomarcadores.",
          whyWeAskFundamental: "Es la justificación real de por qué tu estudio merece existir.",
          whyWeAskAdvanced: "Enmarca la brecha científica con precisión evitando argumentos genéricos ('hay pocos estudios').",
        },
        {
          id: "intro_objective",
          label: "¿Cuál es exactamente el objetivo primario (y secundarios si aplica) de tu estudio?",
          placeholder: "Ej. Evaluar las características clínico-patológicas y la supervivencia global de pacientes tratados entre 2020 y 2025.",
          whyWeAskFundamental: "Cierra el embudo con una meta clara que luego se responderá en Resultados y Discusión.",
          whyWeAskAdvanced: "Debe mapear 1:1 con el desenlace primario operacionalizado en Materiales y Métodos.",
        },
      ],
      care: [
        {
          id: "intro_problem",
          label: "¿Cuál es la condición clínica o tratamiento involucrado en el caso?",
          placeholder: "Ej. Inhibidores de puntos de control inmunitario en melanoma avanzado.",
          whyWeAskFundamental: "Sitúa al lector en el escenario clínico del caso.",
          whyWeAskAdvanced: "Delimita el espectro nosológico y su frecuencia habitual.",
        },
        {
          id: "intro_gap",
          label: "¿Por qué este caso es infrecuente o aporta una enseñanza nueva?",
          placeholder: "Ej. Presentación tardía atípica no descripta frecuentemente tras suspensión terapéutica.",
          whyWeAskFundamental: "Justifica el valor educativo del reporte según la guía CARE.",
          whyWeAskAdvanced: "Diferencia un hallazgo verdaderamente instructivo de una descripción clínica rutinaria.",
        },
        {
          id: "intro_objective",
          label: "¿Qué objetivo concreto persigue presentar este caso?",
          placeholder: "Ej. Describir la presentación clínica, abordaje diagnóstico y manejo exitoso de esta complicación.",
          whyWeAskFundamental: "Enfoca la lectura del caso desde el inicio.",
          whyWeAskAdvanced: "Define el eje de aprendizaje que se retomará en la Discusión.",
        },
      ],
      consort: [
        {
          id: "intro_problem",
          label: "¿Qué necesidad terapéutica no satisfecha motiva este ensayo?",
          placeholder: "Ej. Altas tasas de recaída o toxicidad limitante con el esquema estándar actual.",
          whyWeAskFundamental: "Explica el problema clínico que la intervención busca resolver.",
          whyWeAskAdvanced: "Establece el estándar de cuidado (SoC) contra el que se mide la intervención.",
        },
        {
          id: "intro_known",
          label: "¿Qué evidencia previa (preclínica o fases tempranas) respalda la intervención?",
          placeholder: "Ej. Estudios fase I/II demostraron actividad preliminar y perfil de seguridad manejable.",
          whyWeAskFundamental: "Demuestra que el ensayo tiene fundamento científico y ético.",
          whyWeAskAdvanced: "Sustenta el principio de equipoise clínico exigido en ensayos aleatorizados.",
        },
        {
          id: "intro_objective",
          label: "¿Cuál es la hipótesis y el objetivo primario del ensayo?",
          placeholder: "Ej. Evaluar si el esquema experimental mejora la supervivencia libre de progresión frente al estándar.",
          whyWeAskFundamental: "Define la pregunta causal central del ensayo.",
          whyWeAskAdvanced: "Distingue superioridad, equivalencia o no inferioridad.",
        },
      ],
      prisma: [
        {
          id: "intro_problem",
          label: "¿Cuál es el problema clínico y por qué existe incertidumbre en la literatura?",
          placeholder: "Ej. Resultados discordantes entre estudios observacionales y ensayos pequeños.",
          whyWeAskFundamental: "Justifica por qué hace falta sintetizar la evidencia disponible.",
          whyWeAskAdvanced: "Identifica la fuente de controversia o heterogeneidad clínica.",
        },
        {
          id: "intro_gap",
          label: "¿Qué limitación tienen revisiones previas o qué evidencia nueva apareció?",
          placeholder: "Ej. La última revisión es de 2019 y no incluye terapias dirigidas aprobadas recientemente.",
          whyWeAskFundamental: "Muestra la originalidad y actualidad de tu revisión.",
          whyWeAskAdvanced: "Evita duplicación innecesaria de síntesis sistemáticas.",
        },
        {
          id: "intro_objective",
          label: "¿Cuál es la pregunta PICO explícita de la revisión?",
          placeholder: "Ej. Evaluar en población P el efecto de I frente a C sobre el desenlace O.",
          whyWeAskFundamental: "Cumple el ítem 4 de PRISMA 2020.",
          whyWeAskAdvanced: "Alinea exactamente la búsqueda, los criterios de elegibilidad y la síntesis.",
        },
      ],
      protocol: [
        {
          id: "intro_problem",
          label: "¿Cuál es el problema clínico en tu institución o región y su relevancia sanitaria?",
          placeholder: "Ej. Desconocimiento de tiempos diagnósticos y adherencia terapéutica en nuestra cohorte.",
          whyWeAskFundamental: "Fundamenta ante el Comité por qué vale la pena ejecutar el proyecto.",
          whyWeAskAdvanced: "Conecta la necesidad local con indicadores de calidad asistencial o epidemiológica.",
        },
        {
          id: "intro_known",
          label: "¿Qué dice el marco teórico actual sobre este tema?",
          placeholder: "Ej. Guías internacionales recomiendan inicio terapéutico temprano asociado a mejor pronóstico.",
          whyWeAskFundamental: "Demuestra dominio del estado del arte previo al estudio.",
          whyWeAskAdvanced: "Sustenta la selección de variables y potenciales confusores.",
        },
        {
          id: "intro_gap",
          label: "¿Cuál es la pregunta de investigación e hipótesis (si corresponde)?",
          placeholder: "Ej. ¿Cuál es la demora al inicio de tratamiento y su asociación con estadio y supervivencia?",
          whyWeAskFundamental: "Enuncia con claridad qué pregunta responderá el protocolo.",
          whyWeAskAdvanced: "Permite distinguir estudios descriptivos (sin hipótesis formal) de analíticos.",
        },
        {
          id: "intro_objective",
          label: "¿Cuáles son el objetivo general y 2–3 objetivos específicos?",
          placeholder: "Ej. General: analizar supervivencia. Específicos: describir perfil clínico, tratamientos y factores asociados.",
          whyWeAskFundamental: "Organiza todo el diseño posterior del protocolo.",
          whyWeAskAdvanced: "Cada objetivo específico debe corresponder a variables y análisis concretos en Metodología.",
        },
      ],
    },
  },

  methods: {
    key: "methods",
    title: "3. Materiales y Métodos",
    protocolTitle: "3. Diseño Metodológico, Variables y Aspectos Éticos",
    shortLabel: "Métodos",
    objectiveFundamental:
      "Describir paso a paso cómo se realizó (o realizará) el estudio para que otro investigador pueda comprenderlo y replicarlo.",
    objectiveAdvanced:
      "Garantizar reproducibilidad metodológica completa: diseño, ámbito/fechas, elegibilidad, operacionalización de variables, control de sesgos, plan bioestadístico riguroso y cumplimiento ético.",
    structureSteps: [
      "Diseño y ámbito: tipo de estudio, institución, fechas de reclutamiento y cierre de seguimiento.",
      "Población y criterios de selección: inclusión, exclusión y fuente de los datos.",
      "Definición operativa de variables: desenlace primario, variables clínicas/biológicas y escalas estandarizadas.",
      "Análisis estadístico: estadística descriptiva, pruebas inferenciales, análisis de supervivencia, missing data y software.",
      "Consideraciones éticas: Comité de Ética, consentimiento informado (o exención), confidencialidad/seudoanonimización.",
    ],
    commonPitfalls: [
      "Mezclar resultados (ej. cuántos pacientes finalmente quedaron incluidos) dentro de Métodos.",
      "Mencionar una prueba estadística sin explicar para qué variable/comparación se usó, o no indicar el software.",
      "Omitir la aprobación del Comité de Ética y el manejo de confidencialidad de los datos.",
    ],
    englishTenseRule:
      "En inglés biomédico: Past Simple en voz pasiva o activa impersonal ('Patients were included...', 'We calculated overall survival using...'). Para protocolos aún no ejecutados, usar Future Simple ('will be included').",
    socraticQuestions: {
      strobe: [
        {
          id: "meth_design_setting",
          label: "¿Cuál es el diseño, hospital/ámbito y rango exacto de fechas de inclusión y seguimiento?",
          placeholder: "Ej. Cohorte retrospectiva unicéntrica en Hospital Oncológico Provincial, 01/01/2020 al 31/12/2025.",
          whyWeAskFundamental: "Cumple ítems 4 y 5 de STROBE (diseño y contexto espacio-temporal).",
          whyWeAskAdvanced: "Permite evaluar validez externa y cambios temporales en guías diagnósticas o terapias.",
        },
        {
          id: "meth_population",
          label: "¿Cuáles son los criterios de inclusión, exclusión y fuente de recolección de datos?",
          placeholder: "Ej. Inclusión: ≥18 años con confirmación histológica. Exclusión: historias incompletas o segundo primario activo.",
          whyWeAskFundamental: "Define con precisión quién integra la muestra y de dónde salen los datos.",
          whyWeAskAdvanced: "Permite al lector juzgar riesgo de sesgo de selección y reproducibilidad del muestreo.",
        },
        {
          id: "meth_variables",
          label: "¿Cuál es el desenlace primario y cómo se definieron las variables clave?",
          placeholder: "Ej. Desenlace primario: SG desde diagnóstico hasta óbito o último control; estadificación AJCC 8.ª; ECOG.",
          whyWeAskFundamental: "Evita ambigüedades sobre qué mediste exactamente.",
          whyWeAskAdvanced: "Cumple el ítem 7 de STROBE y estandariza definiciones operativas para comparabilidad externa.",
        },
        {
          id: "meth_stats_ethics",
          label: "¿Qué análisis estadístico, software y resguardos éticos aplicaste?",
          placeholder: "Ej. Mediana/RIC, Kaplan-Meier y log-rank en R v4.4; aprobación CIE con dispensa de consentimiento y seudoanonimización.",
          whyWeAskFundamental: "Asegura transparencia analítica y cumplimiento ético obligatorio.",
          whyWeAskAdvanced: "Cumple ítems 9 y 12 de STROBE y estándares ICMJE sobre ética y manejo de datos faltantes.",
        },
      ],
      care: [
        {
          id: "meth_patient",
          label: "¿Qué datos basales anonimizados del paciente y antecedentes son relevantes?",
          placeholder: "Ej. Varón de 64 años, tabaquista de 30 paquetes/año, HTA, ECOG 1, sin antecedentes oncológicos familiares.",
          whyWeAskFundamental: "Establece el perfil clínico inicial sin exponer identidad (CARE ítem 5).",
          whyWeAskAdvanced: "Integra comorbilidades y estado funcional que condicionan decisiones terapéuticas.",
        },
        {
          id: "meth_ethics",
          label: "¿Cómo se gestionó el consentimiento informado y la protección de privacidad?",
          placeholder: "Ej. Consentimiento informado escrito del paciente y eliminación de identificadores en texto e imágenes.",
          whyWeAskFundamental: "Requisito indispensable para publicar reportes de casos clínicos.",
          whyWeAskAdvanced: "Asegura conformidad con CARE ítem 13 y políticas editoriales de privacidad.",
        },
      ],
      consort: [
        {
          id: "meth_design_setting",
          label: "¿Cuál es el diseño del ensayo, centros participantes y registro público?",
          placeholder: "Ej. Ensayo fase II multicéntrico, paralelo 1:1, abierto, NCT00000000.",
          whyWeAskFundamental: "Identifica la arquitectura del ensayo según CONSORT.",
          whyWeAskAdvanced: "Permite auditar fidelidad al protocolo pre-registrado.",
        },
        {
          id: "meth_intervention",
          label: "¿Cómo se administró cada intervención, la aleatorización y el cegamiento?",
          placeholder: "Ej. Aleatorización centralizada en bloques estratificados por ECOG; esquema experimental vs control.",
          whyWeAskFundamental: "Garantiza que otro equipo pueda replicar el tratamiento y la asignación.",
          whyWeAskAdvanced: "Determina la validez interna frente a sesgos de selección y realización.",
        },
        {
          id: "meth_stats_ethics",
          label: "¿Cómo se calculó el tamaño muestral, el análisis (ITT) y la aprobación ética?",
          placeholder: "Ej. Potencia 80%, α=0,05 bilateral para detectar HR=0,65; análisis ITT; aprobación CIE y consentimiento escrito.",
          whyWeAskFundamental: "Demuestra rigor estadístico y respeto ético.",
          whyWeAskAdvanced: "Cumple ítems 7 y 12 de CONSORT.",
        },
      ],
      prisma: [
        {
          id: "meth_search",
          label: "¿Qué bases bibliográficas, período de búsqueda y criterios de elegibilidad definiste?",
          placeholder: "Ej. PubMed, Embase y LILACS (2015–2026); ensayos y cohortes en adultos; exclusión de reportes de caso.",
          whyWeAskFundamental: "Define las reglas objetivas para incluir o excluir artículos.",
          whyWeAskAdvanced: "Cumple ítems 5–7 de PRISMA 2020 y permite replicación exacta.",
        },
        {
          id: "meth_screening",
          label: "¿Cómo se realizó el cribado, la extracción de datos y la evaluación de sesgo?",
          placeholder: "Ej. Dos revisores independientes, discrepancias por consenso, riesgo de sesgo con RoB 2 / Newcastle-Ottawa.",
          whyWeAskFundamental: "Evita subjetividad en la selección de estudios.",
          whyWeAskAdvanced: "Cumple ítems 8–11 de PRISMA 2020.",
        },
        {
          id: "meth_stats_ethics",
          label: "¿Qué método de síntesis (narrativa o metaanálisis) y software utilizaste?",
          placeholder: "Ej. Modelo de efectos aleatorios (DerSimonian-Laird / REML), heterogeneidad I², paquete meta en R.",
          whyWeAskFundamental: "Explica cómo se combinaron los resultados de los estudios.",
          whyWeAskAdvanced: "Cumple ítem 13 de PRISMA y fundamenta análisis de sensibilidad.",
        },
      ],
      protocol: [
        {
          id: "meth_design_setting",
          label: "¿Cuál será el diseño metodológico, lugar de realización y período proyectado?",
          placeholder: "Ej. Estudio observacional analítico retrospectivo en el Servicio de Oncología, historias 2019–2025.",
          whyWeAskFundamental: "Clarifica el tipo de estudio ante el Comité.",
          whyWeAskAdvanced: "Permite evaluar coherencia diseño-objetivo y factibilidad temporal.",
        },
        {
          id: "meth_population",
          label: "¿Cuáles serán los criterios de inclusión/exclusión y el tamaño muestral estimado?",
          placeholder: "Ej. Muestra consecutiva estimada de 120 pacientes ≥18 años con diagnóstico confirmado.",
          whyWeAskFundamental: "Delimita la población blanco y accesible.",
          whyWeAskAdvanced: "Sustenta la precisión esperada o la potencia estadística del protocolo.",
        },
        {
          id: "meth_variables",
          label: "¿Qué variables principales recolectarás y con qué plan estadístico?",
          placeholder: "Ej. Variables demográficas, estadio, tratamiento y desenlaces; análisis descriptivo y Kaplan-Meier.",
          whyWeAskFundamental: "Conecta tu diccionario de variables con el análisis propuesto.",
          whyWeAskAdvanced: "Demuestra operacionalización reproducible y manejo anticipado de datos faltantes.",
        },
        {
          id: "meth_stats_ethics",
          label: "¿Qué resguardos éticos (Comité, consentimiento o dispensa, anonimización) aplicarás?",
          placeholder: "Ej. Evaluación por CIE, solicitud de dispensa por diseño retrospectivo, códigos seudoanonimizados locales.",
          whyWeAskFundamental: "Es el núcleo que audita todo Comité de Ética en Investigación.",
          whyWeAskAdvanced: "Alinea el protocolo con Declaración de Helsinki, CIOMS y Ley de Protección de Datos.",
        },
      ],
    },
  },

  results: {
    key: "results",
    title: "4. Resultados (Redacción Objetiva y Neutra)",
    protocolTitle: "4. Resultados Esperados, Tablas Planificadas y Cronograma",
    shortLabel: "Resultados",
    objectiveFundamental:
      "Presentar los datos obtenidos de manera clara, ordenada y completamente objetiva, sin mezclar interpretaciones personales ni citas bibliográficas.",
    objectiveAdvanced:
      "Comunicar el flujo de participantes, características basales (Tabla 1) y desenlaces con precisión estadística (n, %, mediana/RIC o media/DE, IC 95% y valores p exactos), sin duplicar tablas innecesariamente en el texto y manteniendo neutralidad editorial estricta.",
    structureSteps: [
      "Flujo de selección: pacientes tamizados, excluidos con motivos y muestra final analizada (N).",
      "Características basales (referencia a Tabla 1): edad, sexo, estadio, biomarcadores y comorbilidades clave.",
      "Tratamientos o exposiciones recibidas: frecuencias y adherencia.",
      "Desenlace primario y secundarios: estimaciones exactas, dispersión, comparaciones e intervalos de confianza.",
    ],
    commonPitfalls: [
      "Incluir citas bibliográficas o comparar con otros autores dentro de Resultados (eso corresponde a Discusión).",
      "Usar adjetivos subjetivos ('excelente respuesta', 'dramática mejoría', 'sorprendente supervivencia').",
      "Repetir en prosa cada fila de la Tabla 1 en lugar de destacar los hallazgos sobresalientes.",
    ],
    englishTenseRule:
      "En inglés biomédico: Past Simple para describir lo que se observó ('A total of 84 patients were included...', 'Median OS was 14.2 months'). Present Simple solo al referirse a tablas/figuras ('Table 1 summarizes baseline characteristics').",
    socraticQuestions: {
      strobe: [
        {
          id: "res_flow",
          label: "¿Cuántos pacientes se revisaron, cuántos se excluyeron y cuál fue el N final analizado?",
          placeholder: "Ej. Se revisaron 105 registros, se excluyeron 21 por datos incompletos y se analizaron 84 pacientes.",
          whyWeAskFundamental: "El lector necesita conocer el denominador real de tus porcentajes.",
          whyWeAskAdvanced: "Cumple el ítem 13 de STROBE y transparenta posibles pérdidas o sesgo de selección.",
        },
        {
          id: "res_baseline",
          label: "¿Cuáles son las características basales principales (Tabla 1) y datos faltantes relevantes?",
          placeholder: "Ej. Mediana de edad 63 años (RIC 55–70), 58% varones, 74% estadio IV, ECOG 0–1 en 68%.",
          whyWeAskFundamental: "Describe a quién representan tus hallazgos.",
          whyWeAskAdvanced: "Permite evaluar comparabilidad de la cohorte con la literatura internacional.",
        },
        {
          id: "res_primary",
          label: "¿Cuáles fueron los resultados numéricos del desenlace primario y secundarios?",
          placeholder: "Ej. Seguimiento mediano 18,5 meses; mediana de SG 14,2 meses (IC 95% 11,0–17,4); tasa de respuesta 41%.",
          whyWeAskFundamental: "Constituye el corazón objetivo del artículo.",
          whyWeAskAdvanced: "Exige reportar estimaciones con medidas de incertidumbre (RIC/DE/IC 95%) y valores p exactos.",
        },
      ],
      care: [
        {
          id: "res_timeline",
          label: "¿Cuál fue la secuencia cronológica de síntomas, estudios diagnósticos y hallazgos clave?",
          placeholder: "Ej. Mes 0: inicio de disnea; TAC con infiltrados bilaterales; biopsia/lavado broncoalveolar descartó infección.",
          whyWeAskFundamental: "Ordena el caso de forma clara y comprensible.",
          whyWeAskAdvanced: "Cumple los ítems 7 y 8 de la guía CARE (línea temporal y razonamiento diagnóstico).",
        },
        {
          id: "res_intervention",
          label: "¿Qué tratamiento se administró (dosis/duración) y cuál fue la evolución clínica y toxicidad?",
          placeholder: "Ej. Metilprednisolona 1 mg/kg/día con descenso progresivo en 6 semanas; resolución radiológica al día 45.",
          whyWeAskFundamental: "Permite que otro médico conozca exactamente qué se hizo y qué ocurrió.",
          whyWeAskAdvanced: "Cumple ítems 9 y 10 de CARE incluyendo seguimiento y desenlaces reportados.",
        },
      ],
      consort: [
        {
          id: "res_flow",
          label: "¿Cuántos participantes fueron aleatorizados y analizados en cada brazo?",
          placeholder: "Ej. 120 aleatorizados (60 brazo experimental, 60 control); análisis ITT en los 120.",
          whyWeAskFundamental: "Cumple el diagrama de flujo CONSORT.",
          whyWeAskAdvanced: "Verifica integridad de la aleatorización y pérdidas diferenciales.",
        },
        {
          id: "res_primary",
          label: "¿Cuál fue el resultado del desenlace primario, secundarios y eventos adversos por brazo?",
          placeholder: "Ej. SLP 11,4 vs 8,2 meses (HR 0,72; IC 95% 0,55–0,94); eventos grado ≥3: 28% vs 22%.",
          whyWeAskFundamental: "Presenta el balance real entre eficacia y toxicidad.",
          whyWeAskAdvanced: "Cumple ítems 17 y 19 de CONSORT con medidas absolutas y relativas.",
        },
      ],
      prisma: [
        {
          id: "res_flow",
          label: "¿Cuántos registros se identificaron, cribaron y cuántos estudios quedaron incluidos?",
          placeholder: "Ej. 1.240 registros identificados, 48 textos completos evaluados y 18 estudios incluidos.",
          whyWeAskFundamental: "Cumple el flujo PRISMA 2020.",
          whyWeAskAdvanced: "Permite auditar la transparencia de exclusiones en texto completo.",
        },
        {
          id: "res_primary",
          label: "¿Qué mostraron las características de los estudios, el riesgo de sesgo y la síntesis?",
          placeholder: "Ej. 12 estudios bajo riesgo de sesgo; efecto agrupado OR 0,68 (IC 95% 0,54–0,85; I²=34%).",
          whyWeAskFundamental: "Sintetiza de forma neutra lo encontrado en la literatura.",
          whyWeAskAdvanced: "Integra magnitud del efecto, precisión, heterogeneidad y calidad metodológica.",
        },
      ],
      protocol: [
        {
          id: "res_expected",
          label: "¿Qué tablas, indicadores y resultados esperás obtener al ejecutar el protocolo?",
          placeholder: "Ej. Tabla basal de la cohorte, curvas de supervivencia global y análisis de factores pronósticos.",
          whyWeAskFundamental: "Ayuda al Comité a visualizar el producto científico del proyecto.",
          whyWeAskAdvanced: "Verifica que los análisis planificados respondan a cada objetivo específico.",
        },
        {
          id: "res_timeline",
          label: "¿Cuál es el cronograma estimado por etapas (en meses) y los recursos disponibles?",
          placeholder: "Ej. Mes 1–2 aprobación CIE; Mes 3–6 recolección; Mes 7–8 análisis; Mes 9–10 redacción.",
          whyWeAskFundamental: "Demuestra planificación realista y factibilidad.",
          whyWeAskAdvanced: "Permite evaluar viabilidad operativa y ausencia de costos ocultos.",
        },
      ],
    },
  },

  discussion: {
    key: "discussion",
    title: "5. Discusión (Estructura Pedagógica en 5 Párrafos)",
    protocolTitle: "5. Impacto Esperado, Limitaciones Anticipadas y Difusión",
    shortLabel: "Discusión",
    objectiveFundamental:
      "Interpretar tus hallazgos con rigor y equilibrio siguiendo el modelo clásico de 5 párrafos, reconociendo limitaciones sin invalidar tu trabajo.",
    objectiveAdvanced:
      "Sostener una interpretación metodológicamente disciplinada: responder el objetivo sin lenguaje causal indebido, contrastar con literatura verificada (explicando concordancias y discrepancias), analizar plausibilidad clínica, ponderar sesgos y concluir proporcionalmente a la evidencia.",
    structureSteps: [
      "Párrafo 1 — Hallazgo principal: respuesta directa al objetivo del estudio (sin repetir todos los números).",
      "Párrafo 2 — Contraste con literatura previa: concordancias, diferencias y por qué ocurren (solo con referencias reales).",
      "Párrafo 3 — Mecanismos e implicaciones clínicas: plausibilidad biológica y utilidad práctica para el equipo de salud.",
      "Párrafo 4 — Fortalezas y limitaciones: reconocer limitaciones con honestidad y explicar cómo se mitigaron y qué aporte conserva el estudio.",
      "Párrafo 5 — Conclusión: mensaje final conciso, prudente y coherente con el diseño del estudio.",
    ],
    commonPitfalls: [
      "Usar lenguaje causal ('demostró eficacia', 'probó que causa') en estudios observacionales o retrospectivos.",
      "Introducir datos nuevos que no aparecieron en la sección Resultados.",
      "Redactar las limitaciones de forma autoderrotista o, al contrario, omitirlas por completo.",
    ],
    englishTenseRule:
      "En inglés biomédico: Past Simple al referir tus propios hallazgos ('In our cohort, median OS was...'), Present Simple para interpretaciones, mecanismos y conclusiones vigentes ('These findings suggest that...').",
    socraticQuestions: {
      strobe: [
        {
          id: "disc_main",
          label: "¿Cuál es el mensaje o hallazgo principal que responde tu objetivo?",
          placeholder: "Ej. En nuestra cohorte de vida real, la supervivencia fue comparable a series regionales aunque menor a ensayos pivotales.",
          whyWeAskFundamental: "Será el eje del Párrafo 1 de la Discusión.",
          whyWeAskAdvanced: "Evita abrir la Discusión repitiendo la Introducción o listando datos sin jerarquía.",
        },
        {
          id: "disc_compare",
          label: "¿Cómo se comparan tus resultados con estudios previos de tu biblioteca (coincidencias o diferencias)?",
          placeholder: "Ej. Menor proporción de pacientes con ECOG 0 y mayor estadio avanzado al diagnóstico frente a ensayos europeos.",
          whyWeAskFundamental: "Construye el Párrafo 2 conectando tu trabajo con la literatura real.",
          whyWeAskAdvanced: "Permite explicar diferencias por case-mix, acceso diagnóstico o criterios de elegibilidad.",
        },
        {
          id: "disc_implications",
          label: "¿Qué implicaciones clínicas prácticas o mecanismos explican tus hallazgos?",
          placeholder: "Ej. Refuerza la necesidad de acelerar el acceso a testeo molecular y circuitos de derivación temprana.",
          whyWeAskFundamental: "Responde el '¿y esto para qué sirve en el consultorio?' (Párrafo 3).",
          whyWeAskAdvanced: "Traduce hallazgos observacionales en hipótesis accionables de mejora asistencial.",
        },
        {
          id: "disc_limits",
          label: "¿Cuáles son las fortalezas y limitaciones principales de tu estudio (y cómo se mitigaron)?",
          placeholder: "Ej. Limitación: diseño retrospectivo unicéntrico y datos faltantes; Fortaleza: cohorte consecutiva validada con trazabilidad documental.",
          whyWeAskFundamental: "Enseña a presentar limitaciones con madurez científica sin invalidar el trabajo (Párrafo 4).",
          whyWeAskAdvanced: "Cumple el ítem 19 de STROBE ponderando dirección del sesgo y validez externa.",
        },
      ],
      care: [
        {
          id: "disc_main",
          label: "¿Cuál es la singularidad clínica central de este caso?",
          placeholder: "Ej. Toxicidad tardía reversible tras diagnóstico oportuno y manejo multidisciplinario.",
          whyWeAskFundamental: "Encabeza la Discusión recordando por qué el caso es relevante.",
          whyWeAskAdvanced: "Sintetiza el valor clínico sin extrapolar prevalencia ni eficacia.",
        },
        {
          id: "disc_compare",
          label: "¿Qué reportan casos similares o guías en tu biblioteca bibliográfica?",
          placeholder: "Ej. Las guías ESMO/ASCO describen inicio habitual en los primeros 3 meses; existen pocos reportes tardíos.",
          whyWeAskFundamental: "Sitúa el caso dentro del conocimiento existente.",
          whyWeAskAdvanced: "Contextualiza plausibilidad fisiopatológica y diagnósticos diferenciales.",
        },
        {
          id: "disc_limits",
          label: "¿Qué fortalezas, limitaciones y mensaje final ('take-home message') deja el caso?",
          placeholder: "Ej. Fortaleza: documentación completa; Limitación: imposibilidad de generalizar; Mensaje: mantener vigilancia prolongada.",
          whyWeAskFundamental: "Cumple el cierre pedagógico de la guía CARE.",
          whyWeAskAdvanced: "Asegura proporcionalidad entre evidencia de caso único y recomendación clínica.",
        },
      ],
      consort: [
        {
          id: "disc_main",
          label: "¿Qué demostró el ensayo en eficacia y seguridad respecto de la hipótesis primaria?",
          placeholder: "Ej. Reducción significativa del riesgo de progresión con perfil de toxicidad manejable.",
          whyWeAskFundamental: "Responde directamente al objetivo primario en el Párrafo 1.",
          whyWeAskAdvanced: "Integra significación estadística y relevancia clínica (ej. magnitud del beneficio ESMO-MCBS).",
        },
        {
          id: "disc_compare",
          label: "¿Cómo dialogan estos resultados con ensayos previos y la práctica clínica?",
          placeholder: "Ej. Coincide en dirección con estudios fase III previos, aportando datos en subgrupo infrarrepresentado.",
          whyWeAskFundamental: "Contextualiza el ensayo dentro del estándar terapéutico.",
          whyWeAskAdvanced: "Analiza validez externa y transferibilidad a pacientes del mundo real.",
        },
        {
          id: "disc_limits",
          label: "¿Cuáles son las limitaciones del ensayo (ej. diseño abierto, tamaño, seguimiento) y la conclusión?",
          placeholder: "Ej. Seguimiento aún inmaduro para SG y diseño abierto; se requieren datos maduros de supervivencia.",
          whyWeAskFundamental: "Cumple ítems 20–22 de CONSORT.",
          whyWeAskAdvanced: "Equilibra riesgos de sesgo residual con el aporte real del ensayo.",
        },
      ],
      prisma: [
        {
          id: "disc_main",
          label: "¿Cuál es la síntesis principal que responde tu pregunta PICO?",
          placeholder: "Ej. La evidencia agrupada sugiere beneficio consistente aunque con heterogeneidad moderada.",
          whyWeAskFundamental: "Abre la Discusión con el veredicto global de la revisión.",
          whyWeAskAdvanced: "Califica la fuerza de la conclusión según certeza de la evidencia (GRADE).",
        },
        {
          id: "disc_compare",
          label: "¿Por qué hubo heterogeneidad o diferencias respecto de revisiones previas?",
          placeholder: "Ej. Inclusión de cohortes recientes con biomarcadores modernos y distinta definición de desenlaces.",
          whyWeAskFundamental: "Explica las variaciones entre estudios primarios.",
          whyWeAskAdvanced: "Conecta heterogeneidad clínica y metodológica con aplicabilidad práctica.",
        },
        {
          id: "disc_limits",
          label: "¿Qué limitaciones tienen los estudios incluidos y tu revisión, y qué investigación futura recomendás?",
          placeholder: "Ej. Predominio de estudios observacionales y posible sesgo de publicación; se requieren ensayos prospectivos.",
          whyWeAskFundamental: "Cumple ítem 23 de PRISMA 2020.",
          whyWeAskAdvanced: "Diferencia limitaciones de la evidencia primaria vs. limitaciones del proceso de revisión.",
        },
      ],
      protocol: [
        {
          id: "disc_implications",
          label: "¿Qué impacto clínico o institucional esperás lograr con este proyecto?",
          placeholder: "Ej. Generar evidencia local para optimizar protocolos asistenciales y circuitos diagnósticos.",
          whyWeAskFundamental: "Justifica el valor social y científico ante el Comité.",
          whyWeAskAdvanced: "Alinea el protocolo con prioridades de mejora de calidad y equidad sanitaria.",
        },
        {
          id: "disc_limits",
          label: "¿Qué limitaciones metodológicas anticipás y cómo planificás mitigarlas?",
          placeholder: "Ej. Posible subregistro en historias clínicas; mitigación mediante auditoría estandarizada y diccionario operativo.",
          whyWeAskFundamental: "Demuestra madurez metodológica antes de iniciar la recolección.",
          whyWeAskAdvanced: "Reduce observaciones del Comité de Docencia e Investigación.",
        },
      ],
    },
  },
};
