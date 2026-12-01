import { GoogleGenAI } from "@google/genai";
import { classifyAndFormatAiError } from "../ai-errors";
import { discoverGeminiModels, isAllowedGeminiModelId } from "../gemini-models";
import {
  CITATION_TOKEN_REGEX,
  extractCitationRequiredTags,
  extractInteractivePlaceholders,
} from "./citation-engine";
import { EQUATOR_CHECKLISTS, SECTION_BLUEPRINTS } from "./equator-guides";
import {
  CITATION_STYLE_LABELS,
  STUDY_DESIGN_LABELS,
  type ActiveDecisionPlaceholder,
  type CitationStyle,
  type CitationSuggestionNotice,
  type DidacticChangeComparison,
  type DraftingAlternative,
  type ExplanationLevel,
  type ManuscriptLanguage,
  type ManuscriptSectionKey,
  type StudyDesignTemplate,
  type TutorInteractionRecord,
} from "./types";

export interface TutorReferenceContext {
  id: string;
  label: string;
  title: string;
  authorsSummary: string;
  journal: string;
  year: string;
  doi?: string;
  pmid?: string;
  pdfFilename?: string;
  textExcerpt?: string;
}

export interface TutorRequestBody {
  mode: "guided_build" | "draft_review" | "pdf_extract" | "language_adapt";
  manuscriptTitle: string;
  studyDesign: StudyDesignTemplate;
  sectionKey: ManuscriptSectionKey;
  citationStyle: CitationStyle;
  explanationLevel: ExplanationLevel;
  language: ManuscriptLanguage;
  socraticAnswers: Record<string, string>;
  currentSectionText?: string;
  userDraftForReview?: string;
  cohortSummaryContext?: string;
  pdfQuestion?: string;
  allowedReferences: TutorReferenceContext[];
  model?: string;
  apiKey?: string;
  forceMock?: boolean;
}

/**
 * Post-procesamiento estricto anti-alucinación bibliográfica:
 * Cualquier marcador [@ref:ID] cuyo ID NO exista en allowedIds se reemplaza por [CITA REQUERIDA: ...].
 */
export function sanitizeHallucinatedCitations(
  text: string,
  allowedIds: Set<string>
): { sanitized: string; strippedCount: number } {
  if (!text) return { sanitized: "", strippedCount: 0 };
  let strippedCount = 0;

  const sanitized = text.replace(CITATION_TOKEN_REGEX, (fullMatch, idList: string) => {
    const ids = idList
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const valid = ids.filter((id) => allowedIds.has(id));
    if (valid.length === ids.length && valid.length > 0) {
      return `[@ref:${valid.join(",")}]`;
    }
    strippedCount += ids.length - valid.length;
    if (valid.length > 0) {
      return `[@ref:${valid.join(",")}]`;
    }
    return `[CITA REQUERIDA: verificar respaldo bibliográfico en la biblioteca del proyecto]`;
  });

  return { sanitized, strippedCount };
}

/**
 * Reglas locales de detección de adjetivos subjetivos y lenguaje causal indebido
 * para asegurar auditoría pedagógica consistente tanto en Modo Demo como en refuerzo post-IA.
 */
export function auditScientificToneAndCausality(
  text: string,
  studyDesign: StudyDesignTemplate
): DidacticChangeComparison[] {
  const findings: DidacticChangeComparison[] = [];
  if (!text || !text.trim()) return findings;

  const subjectiveRules: Array<{
    regex: RegExp;
    replacement: string;
    reason: string;
  }> = [
    {
      regex: /\b(dram[aá]tic[oa]s?|espectacular(?:es)?|asombros[oa]s?|incre[ií]ble(?:s)?)\b/gi,
      replacement: "clínicamente relevante / sustancial",
      reason:
        "En redacción biomédica se evitan adjetivos enfáticos o subjetivos; conviene cuantificar la magnitud exacta del hallazgo.",
    },
    {
      regex: /\b(excelente(?:s)?|magn[ií]fic[oa]s?|revolucionari[oa]s?|brillante(?:s)?)\b/gi,
      replacement: "favorable / prometedor",
      reason:
        "Los calificativos subjetivos restan objetividad científica. Reportá la métrica concreta (ej. tasa de respuesta o supervivencia) en su lugar.",
    },
    {
      regex: /\b(muy\s+buen[oa]s?|p[eé]sim[oa]s?|terrible(?:s)?)\b/gi,
      replacement: "favorable / desfavorable (cuantificado)",
      reason:
        "El tono académico exige precisión cuantitativa e impersonal en tercera persona.",
    },
  ];

  for (const rule of subjectiveRules) {
    const match = text.match(rule.regex);
    if (match) {
      findings.push({
        original: match[0],
        revised: rule.replacement,
        scientificReason: rule.reason,
        category: "tono_subjetivo",
      });
    }
  }

  // En estudios observacionales (STROBE) o reportes de caso (CARE), vigilar lenguaje causal indebido
  if (studyDesign === "strobe" || studyDesign === "care") {
    const causalRules: Array<{
      regex: RegExp;
      replacement: string;
      reason: string;
    }> = [
      {
        regex: /\b(demostr[oó]\s+(?:eficacia|que\s+causa|una\s+relaci[oó]n\s+causal)|prob[oó]\s+que)\b/gi,
        replacement: "se observó una asociación con",
        reason: `Un diseño ${STUDY_DESIGN_LABELS[studyDesign].name.toLowerCase()} (${STUDY_DESIGN_LABELS[studyDesign].guideline}) no permite inferir causalidad directa debido a posible confusión residual y sesgo de selección.`,
      },
      {
        regex: /\b(caus[oó]\s+un\s+aumento|produjo\s+una\s+reducci[oó]n\s+directa|comprob[oó]\s+eficacia)\b/gi,
        replacement: "se asoció con una variación en",
        reason:
          "Reservá verbos causales estrictos para ensayos clínicos aleatorizados bien controlados; en estudios observacionales empleá lenguaje de asociación.",
      },
    ];

    for (const rule of causalRules) {
      const match = text.match(rule.regex);
      if (match) {
        findings.push({
          original: match[0],
          revised: rule.replacement,
          scientificReason: rule.reason,
          category: "causalidad",
        });
      }
    }
  }

  return findings;
}

function buildTutorSystemPrompt(req: TutorRequestBody): string {
  const designMeta = STUDY_DESIGN_LABELS[req.studyDesign];
  const sectionBlueprint = SECTION_BLUEPRINTS[req.sectionKey];
  const checklistItems = EQUATOR_CHECKLISTS[req.studyDesign]
    .filter((i) => i.sectionKey === req.sectionKey)
    .map((i) => `- Ítem ${i.number}: ${i.title}`)
    .join("\n");

  const levelInstruction =
    req.explanationLevel === "fundamental"
      ? "NIVEL FUNDAMENTAL: explicaciones claras, directas, cálidas y conceptuales ideales para residentes o investigadores que dan sus primeros pasos en redacción científica."
      : "NIVEL AVANZADO: explicaciones profundas con terminología bioestadística y metodológica rigurosa (sesgos de selección/información/confusión residual, validez interna/externa, estándares editoriales de revistas Q1 como JCO/JAMA Oncology).";

  const langInstruction =
    req.language === "en"
      ? "IDIOMA DE SALIDA DEL MANUSCRITO: Inglés biomédico académico formal (American/International medical English). Incluí obligatoriamente en 'bilingualNotes' explicaciones pedagógicas de los tiempos verbales y giros gramaticales aplicados en inglés biomédico."
      : "IDIOMA DE SALIDA DEL MANUSCRITO: Español médico científico formal, impersonal/tercera persona, sin anglicismos innecesarios.";

  const refCatalog =
    req.allowedReferences.length > 0
      ? req.allowedReferences
          .map(
            (r) =>
              `ID=${r.id} | ${r.authorsSummary} (${r.year}). "${r.title}". ${r.journal}${
                r.pdfFilename ? ` [PDF adjunto: ${r.pdfFilename}]` : ""
              }${r.textExcerpt ? `\n  Extracto real del documento: ${r.textExcerpt.slice(0, 1800)}` : ""}`
          )
          .join("\n")
      : "NINGUNA REFERENCIA EN BIBLIOTECA AÚN.";

  return `Sos un TUTOR PEDAGÓGICO EXPERTO en Redacción Científica Biomédica y Metodología de la Investigación Clínica (enfoque "aprender haciendo", NO un generador automático ciego).

CONTEXTO EDITORIAL DEL PROYECTO:
- Diseño del estudio: ${designMeta.name} — Guía normativa: ${designMeta.guideline}
- Sección activa: ${sectionBlueprint.title}
- Normativa de citación: ${CITATION_STYLE_LABELS[req.citationStyle]}
- ${levelInstruction}
- ${langInstruction}

ÍTEMS DE LA GUÍA ${designMeta.guideline} PARA ESTA SECCIÓN:
${checklistItems || "- Cumplir estándares ICMJE."}

REGLAS INVIOLABLES DE RIGOR CIENTÍFICO (GUARDRAILS):
1. CERO ALUCINACIÓN BIBLIOGRÁFICA: Está TERMINANTEMENTE PROHIBIDO inventar citas, autores, años, revistas, DOIs o PMIDs.
   - SOLO podés citar referencias listadas abajo usando el marcador canónico exacto: [@ref:ID] (o [@ref:ID1,ID2] para citas múltiples).
   - NUNCA escribas números fijos [1] ni "(Autor, 2020)" inventados manualmente: usá exclusivamente [@ref:ID] para las referencias permitidas.
   - Si una afirmación fáctica necesita respaldo y ninguna referencia del proyecto la cubre, insertá literalmente: [CITA REQUERIDA: afirmación específica a respaldar] y agregá la entrada correspondiente en "citationWarnings" con términos MeSH/DeCS sugeridos.
2. CERO INVENCIÓN DE DATOS CLÍNICOS: Si falta un dato propio del estudio del usuario (tamaño muestral, fechas, porcentajes, p-valor, software, comité de ética), NO lo inventes. Insertá la etiqueta interactiva literal:
   [TU DATO AQUÍ: qué dato falta — por qué es metodológicamente importante]
3. TONO ACADÉMICO MÉDICO: Tercera persona o voz impersonal, sobrio, preciso y objetivo. Señalá explícitamente en "changesComparison" cualquier adjetivo subjetivo ("dramático", "excelente", "revolucionario") o lenguaje causal indebido en estudios observacionales ("demostró eficacia" -> "se observó una asociación").
4. REGLA DE RESULTADOS: Si la sección es "results", NUNCA incluyas interpretaciones ni citas bibliográficas.
5. PUNTOS DE DECISIÓN ACTIVA: Generá SIEMPRE 2 alternativas reales de redacción ("A" y "B") con distinto enfoque/matiz (ej. Opción A más concisa estilo revista de alto impacto vs. Opción B más descriptiva/detallada) explicando la diferencia pedagógica para que el usuario elija.
6. DESGLOSE DIDÁCTICO OBLIGATORIO ("¿Qué hicimos aquí y por qué?"):
   - "structuralLogic": 2 a 4 puntos explicando la arquitectura aplicada (ej. embudo de 3-4 bloques, 5 párrafos de Discusión, etc.).
   - "normativeRulesApplied": 2 a 4 puntos citando ítems concretos de ${designMeta.guideline} y reglas de ${CITATION_STYLE_LABELS[req.citationStyle]}.
   - "changesComparison": si el usuario proveyó borrador o respuestas con lenguaje mejorable, listá cambios concretos Antes vs. Después con su razón científica.

BIBLIOTECA REAL PERMITIDA DEL PROYECTO (ÚNICAS FUENTES CITABLES):
${refCatalog}`;
}

function buildTutorResponseJsonSchema() {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      suggestedText: { type: "string" },
      alternatives: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            id: { type: "string", enum: ["A", "B"] },
            label: { type: "string" },
            text: { type: "string" },
            nuanceExplanation: { type: "string" },
          },
          required: ["id", "label", "text", "nuanceExplanation"],
        },
      },
      structuralLogic: { type: "array", items: { type: "string" } },
      normativeRulesApplied: { type: "array", items: { type: "string" } },
      changesComparison: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            original: { type: "string" },
            revised: { type: "string" },
            scientificReason: { type: "string" },
            category: {
              type: "string",
              enum: [
                "causalidad",
                "tono_subjetivo",
                "estructura",
                "normativa",
                "gramatica_en",
                "precision",
              ],
            },
          },
          required: ["original", "revised", "scientificReason", "category"],
        },
      },
      citationWarnings: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            claim: { type: "string" },
            suggestedSearchTerms: { type: "array", items: { type: "string" } },
          },
          required: ["claim", "suggestedSearchTerms"],
        },
      },
      sourcesUsed: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            referenceId: { type: "string" },
            label: { type: "string" },
            pdfFilename: { type: "string" },
            extractedDatum: { type: "string" },
          },
          required: ["referenceId", "label"],
        },
      },
      bilingualNotes: { type: "array", items: { type: "string" } },
      suggestedKeywords: {
        type: "object",
        additionalProperties: false,
        properties: {
          decs: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                term: { type: "string" },
                rationale: { type: "string" },
              },
              required: ["term", "rationale"],
            },
          },
          mesh: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                term: { type: "string" },
                rationale: { type: "string" },
              },
              required: ["term", "rationale"],
            },
          },
        },
        required: ["decs", "mesh"],
      },
    },
    required: [
      "suggestedText",
      "alternatives",
      "structuralLogic",
      "normativeRulesApplied",
      "changesComparison",
      "citationWarnings",
      "sourcesUsed",
    ],
  };
}

/**
 * Motor Pedagógico Local (Modo Demo / Sin API Key):
 * Construye borradores didácticos reales a partir de las respuestas socráticas del usuario,
 * audita borradores pegados (Antes vs. Después) y analiza PDFs subidos sin inventar jamás datos ni citas.
 */
export function runLocalPedagogicalTutor(req: TutorRequestBody): TutorInteractionRecord {
  const now = new Date().toISOString();
  const designMeta = STUDY_DESIGN_LABELS[req.studyDesign];
  const blueprint = SECTION_BLUEPRINTS[req.sectionKey];
  const isAdv = req.explanationLevel === "avanzado";
  const isEn = req.language === "en";
  const answers = req.socraticAnswers || {};
  const firstRef = req.allowedReferences[0];
  const secondRef = req.allowedReferences[1];

  const citationRuleExplain =
    req.citationStyle === "vancouver"
      ? "En Vancouver (ICMJE), las citas numéricas se ordenan consecutivamente por orden de aparición y se ubican antes del punto final."
      : req.citationStyle === "apa"
        ? "En APA (7.ª edición), las citas en texto siguen el formato (Apellido, Año) antes del punto final y la bibliografía se ordena alfabéticamente con sangría francesa."
        : "En AMA (11.ª edición), las citas van en superíndice sin paréntesis FUERA de puntos y comas, con abreviaturas de revistas Index Medicus.";

  const refTag1 = firstRef
    ? `[@ref:${firstRef.id}]`
    : "[CITA REQUERIDA: respaldar afirmación epidemiológica o de literatura previa]";
  const refTag2 = secondRef
    ? `[@ref:${secondRef.id}]`
    : firstRef
      ? `[@ref:${firstRef.id}]`
      : "[CITA REQUERIDA: incorporar estudio comparador de la biblioteca del proyecto]";

  const sourcesUsed: TutorInteractionRecord["sourcesUsed"] = [];
  const changesComparison: DidacticChangeComparison[] = [];
  const citationWarnings: CitationSuggestionNotice[] = [];
  const bilingualNotes: string[] = [];

  if (isEn) {
    bilingualNotes.push(blueprint.englishTenseRule);
    bilingualNotes.push(
      "En inglés biomédico se prefieren verbos precisos y cautelosos ('observed', 'was associated with', 'suggests') y frases concisas sin nominalizaciones redundantes."
    );
  }

  let suggestedText = "";
  let alternatives: DraftingAlternative[] = [];
  let structuralLogic: string[] = [];
  let normativeRulesApplied: string[] = [];
  let suggestedKeywords: TutorInteractionRecord["suggestedKeywords"];

  // MODO 1: Extracción contextual sobre PDFs cargados
  if (req.mode === "pdf_extract") {
    const pdfRefs = req.allowedReferences.filter((r) => r.textExcerpt || r.pdfFilename);
    if (pdfRefs.length === 0) {
      suggestedText =
        "No hay artículos PDF con texto extraído seleccionados en la biblioteca del proyecto. Subí al menos un artículo científico en formato .pdf en la pestaña 'Biblioteca y PDFs' para extraer datos metodológicos verificados.";
    } else {
      const blocks: string[] = [];
      for (const ref of pdfRefs.slice(0, 4)) {
        const txt = ref.textExcerpt || "";
        const nMatch = txt.match(/\b(?:n\s*=\s*|total\s+of\s+|included\s+|se\s+incluyeron\s+)(\d[\d.,]*)/i);
        const osMatch = txt.match(/(?:overall\s+survival|supervivencia\s+global|median\s+os)[^.\n]{0,120}/i);
        const pfsMatch = txt.match(/(?:progression[- ]free\s+survival|supervivencia\s+libre\s+de\s+progresi[oó]n|median\s+pfs)[^.\n]{0,120}/i);
        const orrMatch = txt.match(/(?:response\s+rate|tasa\s+de\s+respuesta|orr)[^.\n]{0,100}/i);
        const conclMatch = txt.match(/(?:conclusions?|conclusiones?)\s*[:.]?\s*([^\n]{40,320})/i);

        const extractedPoints = [
          nMatch ? `Tamaño muestral detectado: N = ${nMatch[1]}` : "Tamaño muestral: [TU DATO AQUÍ: verificar N exacto en la Tabla 1 del PDF — evita errores de transcripción]",
          osMatch ? `Supervivencia global (OS): "${osMatch[0].trim()}"` : null,
          pfsMatch ? `Supervivencia libre de progresión (PFS): "${pfsMatch[0].trim()}"` : null,
          orrMatch ? `Tasa de respuesta (ORR): "${orrMatch[0].trim()}"` : null,
          conclMatch ? `Conclusión reportada: "${conclMatch[1].trim()}"` : null,
        ].filter(Boolean);

        const datumSummary = extractedPoints.join(" | ");
        sourcesUsed.push({
          referenceId: ref.id,
          label: `${ref.authorsSummary} (${ref.year})`,
          pdfFilename: ref.pdfFilename,
          extractedDatum: datumSummary.slice(0, 260),
        });

        blocks.push(
          `Según ${ref.authorsSummary} (${ref.year}) [@ref:${ref.id}] (Fuente PDF: ${
            ref.pdfFilename || ref.title
          }): ${extractedPoints.join(". ")}.`
        );
      }

      suggestedText = blocks.join("\n\n");
    }

    alternatives = [
      {
        id: "A",
        label: "Síntesis comparativa breve (para Discusión)",
        text: suggestedText,
        nuanceExplanation:
          "Integra directamente los hallazgos clave de cada PDF con su cita vinculada para contrastarlos en el párrafo 2 de tu Discusión.",
      },
      {
        id: "B",
        label: "Ficha analítica estructurada por artículo",
        text: sourcesUsed
          .map(
            (s) =>
              `• ${s.label} [@ref:${s.referenceId}] (${s.pdfFilename || "Referencia"}): ${s.extractedDatum}`
          )
          .join("\n"),
        nuanceExplanation:
          "Formato de matriz de lectura crítica para verificar cada número antes de incorporarlo a la prosa definitiva.",
      },
    ];

    structuralLogic = [
      "Se inspeccionó exclusivamente el texto extraído de los PDFs cargados en tu biblioteca, trazando cada dato a su archivo fuente exacto.",
      "Los indicadores no hallados explícitamente se marcaron con [TU DATO AQUÍ] en lugar de ser estimados o inventados.",
    ];
    normativeRulesApplied = [
      "Regla anti-alucinación bibliográfica: todas las citas generadas corresponden a documentos reales cargados por el investigador.",
      citationRuleExplain,
    ];
  } else if (req.mode === "draft_review" || req.mode === "language_adapt") {
    const draft = (req.userDraftForReview || req.currentSectionText || "").trim();
    const auditDiffs = auditScientificToneAndCausality(draft, req.studyDesign);
    changesComparison.push(...auditDiffs);

    let revised = draft;
    revised = revised
      .replace(/\b(dram[aá]tic[oa]s?|espectacular(?:es)?|asombros[oa]s?|incre[ií]ble(?:s)?)\b/gi, "clínicamente relevante")
      .replace(/\b(excelente(?:s)?|magn[ií]fic[oa]s?|revolucionari[oa]s?|brillante(?:s)?)\b/gi, "favorable");

    if (req.studyDesign === "strobe" || req.studyDesign === "care") {
      revised = revised.replace(
        /\b(demostr[oó]\s+eficacia|prob[oó]\s+que)\b/gi,
        "se observó una asociación con"
      );
    }

    // Si estamos en Resultados y el borrador incluye citas o lenguaje interpretativo, señalarlo
    if (req.sectionKey === "results" && /\[@ref:|seg[uú]n\s+la\s+literatura|como\s+demostr[oó]/i.test(draft)) {
      changesComparison.push({
        original: "Referencias o interpretaciones en sección Resultados",
        revised: "Trasladar comparaciones bibliográficas a la sección Discusión",
        scientificReason:
          "La sección Resultados debe mantenerse estrictamente objetiva y neutra, reportando únicamente los hallazgos propios del estudio sin citas ni discusión.",
        category: "estructura",
      });
    }

    if (req.mode === "language_adapt" && isEn) {
      changesComparison.push({
        original: "Redacción original en español",
        revised: "Adaptación a estructura y tiempos verbales del inglés biomédico",
        scientificReason: blueprint.englishTenseRule,
        category: "gramatica_en",
      });
      suggestedText = `[Versión base revisada — para traducción literaria completa con matices estilísticos conectá tu clave de Gemini en Configuración]\n\n${revised}\n\n[TU DATO AQUÍ: verificar siglas médicas en inglés estándar (OS, PFS, ORR, ECOG PS) — asegura consistencia editorial en revistas internacionales]`;
    } else {
      suggestedText =
        revised ||
        "[TU DATO AQUÍ: pegá un borrador propio en el campo superior para generar una comparativa comentada Antes vs. Después]";
    }

    if (changesComparison.length === 0 && draft) {
      changesComparison.push({
        original: "Tono general del borrador",
        revised: "Tono impersonal y sobrio conservado",
        scientificReason:
          "No se detectaron adjetivos subjetivos ni verbos causales indebidos obvios. Revisá que cada dato cuantitativo incluya medida de dispersión (RIC/DE o IC 95%) y que las afirmaciones previas cuenten con cita real.",
        category: "precision",
      });
    }

    alternatives = [
      {
        id: "A",
        label: "Revisión conservadora (respeta tu voz original)",
        text: suggestedText,
        nuanceExplanation:
          "Aplica únicamente los ajustes de rigor científico, tono impersonal y control causal manteniendo tu estructura original.",
      },
      {
        id: "B",
        label: "Revisión editorial concisa (estilo revista biomédica)",
        text: `${suggestedText}\n\n[Nota de edición: sintetizá oraciones de más de 30 palabras en cláusulas directas sujeto-verbo-desenlace para mejorar legibilidad.]`,
        nuanceExplanation:
          "Prioriza economía de palabras y ritmo editorial ágil, recomendado para revistas con límites estrictos de extensión.",
      },
    ];

    structuralLogic = [
      `Se auditó tu borrador frente a la estructura esperada para ${blueprint.shortLabel} bajo la guía ${designMeta.guideline}.`,
      isAdv
        ? "Se verificó coherencia entre diseño del estudio, fortaleza de las afirmaciones (asociación vs. causalidad), precisión estadística y separación entre hallazgos e interpretación."
        : "Se revisó que el texto suene profesional, objetivo y claro, señalando palabras que conviene suavizar o respaldar con datos.",
    ];
    normativeRulesApplied = [
      `Verificación de ítems clave de ${designMeta.guideline} para ${blueprint.shortLabel}.`,
      citationRuleExplain,
    ];
  } else {
    // MODO 3: Construcción guiada por respuestas socráticas (guided_build)
    const getAns = (key: string, missingDesc: string, why: string) => {
      const val = (answers[key] || "").trim();
      return val || `[TU DATO AQUÍ: ${missingDesc} — ${why}]`;
    };

    if (req.sectionKey === "title_abstract") {
      const pop = getAns("ta_pop", "población y patología central", "define el alcance clínico del título y la indexación");
      const design = getAns("ta_design", "diseño exacto, ámbito y período", "cumple el ítem 1a de EQUATOR");
      const finding = getAns(
        "ta_finding",
        "desenlace primario y hallazgo principal",
        "aporta evidencia cuantitativa concreta en el resumen"
      );

      suggestedText = isEn
        ? `TITLE: Clinical characteristics and outcomes in ${pop}: ${design}.\n\nBACKGROUND: ${pop} represents a relevant clinical challenge in oncology practice. Real-world data remain necessary to guide local clinical decision-making.\nMETHODS: We conducted ${design}. [TU DATO AQUÍ: eligibility criteria and primary statistical methods — required by ${designMeta.guideline}].\nRESULTS: ${finding}. [TU DATO AQUÍ: exact sample size N and median follow-up — essential for interpreting precision].\nCONCLUSIONS: In this cohort, ${finding} was observed. Further multicenter prospective studies are warranted to confirm these findings.`
        : `TÍTULO PROPUESTO: Características clínicas y desenlaces en ${pop}: ${design}.\n\nANTECEDENTES: El abordaje de ${pop} constituye un desafío relevante en la práctica clínica habitual, existiendo necesidad de generar evidencia local sistemática.\nMÉTODOS: Se realizó ${design}. [TU DATO AQUÍ: criterios de selección y análisis estadístico principal — exigido por la guía ${designMeta.guideline}].\nRESULTADOS: ${finding}. [TU DATO AQUÍ: tamaño muestral final (N) y mediana de seguimiento — indispensable para evaluar precisión].\nCONCLUSIONES: En la población evaluada se observó ${finding}. Estos hallazgos aportan información útil para la práctica institucional y justifican estudios multicéntricos futuros.`;

      suggestedKeywords = {
        decs: [
          {
            term: "Neoplasias",
            rationale: "Descriptor jerárquico principal en DeCS/BVS para garantizar recuperación en LILACS.",
          },
          {
            term: "Análisis de Supervivencia",
            rationale: "Mejora la indexación cuando el desenlace primario involucra tiempo hasta el evento.",
          },
          {
            term: req.studyDesign === "strobe" ? "Estudios Retrospectivos" : "Investigación Clínica",
            rationale: "Identifica el diseño metodológico ante buscadores y revisiones sistemáticas.",
          },
        ],
        mesh: [
          {
            term: "Neoplasms",
            rationale: "Core MeSH heading in MEDLINE/PubMed for oncology manuscripts.",
          },
          {
            term: "Survival Analysis",
            rationale: "Standardized MeSH term linking time-to-event outcomes in PubMed searches.",
          },
          {
            term: req.studyDesign === "strobe" ? "Retrospective Studies" : "Clinical Studies as Topic",
            rationale: "Improves methodological indexing according to EQUATOR recommendations.",
          },
        ],
      };

      structuralLogic = [
        "Se redactó un título informativo que combina población, foco clínico y diseño explícito del estudio.",
        "Se estructuró el resumen en los 4 bloques obligatorios (Antecedentes, Métodos, Resultados, Conclusiones) cuidando el rango editorial de 250–300 palabras.",
        "Se propusieron descriptores controlados DeCS y MeSH explicando por qué optimizan la recuperación en PubMed y LILACS.",
      ];
      normativeRulesApplied = [
        `Cumple el ítem 1 (${designMeta.guideline}) al declarar el diseño del estudio en el título y presentar un resumen estructurado.`,
        "Regla de brevedad ICMJE: el resumen debe ser autosuficiente, evitar abreviaturas no definidas y mantenerse entre 250 y 300 palabras.",
      ];
    } else if (req.sectionKey === "introduction") {
      const prob = getAns("intro_problem", "magnitud epidemiológica o carga clínica del problema", "abre el embudo justificando la relevancia sanitaria");
      const known = getAns("intro_known", "estado actual del conocimiento o estándar vigente", "conecta el estudio con la evidencia consolidada");
      const gap = getAns("intro_gap", "vacío de conocimiento específico", "explica por qué tu estudio aporta información necesaria");
      const obj = getAns("intro_objective", "objetivo primario exacto del estudio", "cierra el embudo y guía Métodos y Resultados");

      if (firstRef) {
        sourcesUsed.push({
          referenceId: firstRef.id,
          label: `${firstRef.authorsSummary} (${firstRef.year})`,
          pdfFilename: firstRef.pdfFilename,
        });
      } else {
        citationWarnings.push({
          claim: "Magnitud epidemiológica y evidencia previa citada en los párrafos 1 y 2 de la Introducción.",
          suggestedSearchTerms: [req.manuscriptTitle || "oncology epidemiology", "survival", "guideline"],
        });
      }

      suggestedText = isEn
        ? `${prob} ${refTag1}.\n\nCurrently, ${known} ${refTag2}. However, ${gap}.\n\nTherefore, the objective of this study was to ${obj}.`
        : `${prob} ${refTag1}.\n\nEn la actualidad, ${known} ${refTag2}. Sin embargo, ${gap}.\n\nPor consiguiente, el objetivo del presente estudio fue ${obj}.`;

      structuralLogic = [
        "Se organizó la Introducción en 3 bloques clásicos de embudo: contexto general y magnitud del problema → evidencia conocida y vacío de conocimiento → objetivo explícito.",
        isAdv
          ? "Se evitó una revisión bibliográfica narrativa extensa, concentrando cada párrafo en una función argumentativa específica hasta derivar deductivamente en el objetivo."
          : "Se mantuvo una extensión concisa (3 párrafos) para llevar al lector directo a por qué era necesario hacer este estudio.",
      ];
      normativeRulesApplied = [
        `Cumple los ítems de fundamento y objetivos de la guía ${designMeta.guideline}.`,
        citationRuleExplain,
        "Guardrail anti-alucinación: solo se vincularon referencias existentes en tu biblioteca; donde faltó respaldo se insertó [CITA REQUERIDA].",
      ];
    } else if (req.sectionKey === "methods") {
      const ds = getAns("meth_design_setting", "diseño, hospital/ámbito y fechas exactas de inclusión", "cumple el ítem 5 de STROBE / diseño EQUATOR");
      const pop = getAns("meth_population", "criterios de inclusión/exclusión y fuente de datos", "define la elegibilidad y permite evaluar sesgo de selección");
      const vars = getAns("meth_variables", "definición operativa del desenlace primario y variables", "asegura reproducibilidad de mediciones");
      const stats = getAns("meth_stats_ethics", "plan estadístico, software y aprobación de Comité de Ética", "cumple estándares bioestadísticos y Declaración de Helsinki");

      const cohortHint = req.cohortSummaryContext
        ? `\n\nVariables operacionalizadas a partir del diccionario activo del estudio: ${req.cohortSummaryContext}`
        : "";

      suggestedText = isEn
        ? `Study Design and Setting: ${ds}. This manuscript was prepared in accordance with the ${designMeta.guideline} reporting guideline.\n\nParticipants and Eligibility: ${pop}.\n\nVariables and Operational Definitions: ${vars}.${cohortHint}\n\nStatistical Analysis and Ethics: ${stats}. [TU DATO AQUÍ: exact handling of missing data and ethics approval protocol number — required for editorial transparency].`
        : `Diseño y ámbito del estudio: Se llevó a cabo ${ds}. La redacción del manuscrito siguió las recomendaciones de la guía ${designMeta.guideline}.\n\nPoblación y criterios de selección: ${pop}.\n\nDefinición operativa de variables: ${vars}.${cohortHint}\n\nAnálisis estadístico y aspectos éticos: ${stats}. [TU DATO AQUÍ: número de dictamen del Comité de Ética y criterio para manejo de datos faltantes — obligatorio para transparencia metodológica].`;

      structuralLogic = [
        "Se dividió Materiales y Métodos en 4 subbloques replicables: Diseño/Ámbito → Población/Elegibilidad → Definición de Variables → Estadística y Ética.",
        isAdv
          ? "Se integró trazabilidad hacia el diccionario operativo y se señaló explícitamente la necesidad de documentar manejo de datos faltantes y resguardo ético."
          : "Ordenar Métodos con subtítulos claros ayuda a que cualquier evaluador encuentre rápido cómo hiciste tu trabajo.",
      ];
      normativeRulesApplied = [
        `Cumple los ítems de diseño, ámbito/fechas, elegibilidad, variables y métodos estadísticos de ${designMeta.guideline}.`,
        "Regla ética ICMJE / Declaración de Helsinki: toda investigación clínica debe declarar evaluación por Comité de Ética y política de consentimiento/confidencialidad.",
      ];
    } else if (req.sectionKey === "results") {
      const flow = getAns("res_flow", "flujo de pacientes evaluados, excluidos y N final", "establece el denominador real de la muestra");
      const base = getAns("res_baseline", "características basales principales (Tabla 1)", "caracteriza la población estudiada");
      const prim = getAns("res_primary", "resultados cuantitativos del desenlace primario y secundarios", "responde objetivamente al objetivo sin interpretar");

      const cohortNote = req.cohortSummaryContext
        ? `\n\nResumen cuantitativo disponible de tu base validada:\n${req.cohortSummaryContext}`
        : "";

      suggestedText = isEn
        ? `${flow}. Baseline demographic and clinical characteristics are summarized in Table 1: ${base}.\n\nRegarding primary and secondary outcomes, ${prim}. [TU DATO AQUÍ: exact confidence intervals (95% CI) or interquartile ranges (IQR) and exact p-values — prevents incomplete statistical reporting].${cohortNote}`
        : `${flow}. Las características demográficas y clínicas basales se resumen en la Tabla 1: ${base}.\n\nEn relación con los desenlaces principales, ${prim}. [TU DATO AQUÍ: intervalos de confianza del 95% o rangos intercuartílicos (RIC) y valores p exactos — evita reporte estadístico incompleto].${cohortNote}`;

      structuralLogic = [
        "Se estructuraron los Resultados en secuencia lógica: flujo de selección (N) → características basales referidas a Tabla 1 → desenlaces principales.",
        "Se aplicó neutralidad estricta: cero interpretaciones subjetivas y cero citas bibliográficas dentro de Resultados.",
      ];
      normativeRulesApplied = [
        `Cumple los ítems de participantes, datos descriptivos y desenlaces de ${designMeta.guideline}.`,
        "Regla editorial de Resultados: presentar datos con medidas de tendencia central y dispersión sin repetir todas las filas de la Tabla 1 ni citar otros artículos.",
      ];
    } else {
      // Discussion (5 paragraphs)
      const main = getAns("disc_main", "hallazgo principal que responde tu objetivo", "abre la Discusión sin repetir todos los números");
      const comp = getAns("disc_compare", "contraste con estudios previos (coincidencias y diferencias)", "integra tu trabajo al cuerpo de evidencia actual");
      const impl = getAns("disc_implications", "plausibilidad clínica o implicaciones para la práctica", "explica la utilidad concreta del hallazgo");
      const lim = getAns("disc_limits", "fortalezas y limitaciones del estudio y cómo se mitigaron", "demuestra rigor crítico sin invalidar tus hallazgos");

      if (firstRef) {
        sourcesUsed.push({
          referenceId: firstRef.id,
          label: `${firstRef.authorsSummary} (${firstRef.year})`,
          pdfFilename: firstRef.pdfFilename,
        });
      } else {
        citationWarnings.push({
          claim: "Contraste de resultados con estudios previos en el párrafo 2 de la Discusión.",
          suggestedSearchTerms: [req.manuscriptTitle || "oncology cohort", "real-world outcomes"],
        });
      }

      const cautionVerbEs =
        req.studyDesign === "consort"
          ? "los resultados evidencian"
          : "los hallazgos observados sugieren una asociación que debe interpretarse con cautela";
      const cautionVerbEn =
        req.studyDesign === "consort"
          ? "these results demonstrate"
          : "these observational findings suggest an association that should be interpreted cautiously";

      suggestedText = isEn
        ? `In this study, ${main}.\n\nWhen contrasted with previously published literature ${refTag1}, ${comp} ${refTag2}.\n\nFrom a clinical perspective, ${impl}.\n\nAmong the strengths and limitations of this work, ${lim}. Despite these constraints, the standardized validation of clinical records supports the internal consistency of our observations.\n\nIn conclusion, ${cautionVerbEn}; [TU DATO AQUÍ: concise closing clinical takeaway aligned with your primary objective — avoids overstating conclusions].`
        : `En el presente estudio, ${main}.\n\nAl contrastar estos hallazgos con la literatura previa ${refTag1}, ${comp} ${refTag2}.\n\nDesde el punto de vista clínico y asistencial, ${impl}.\n\nRespecto de las fortalezas y limitaciones del trabajo, ${lim}. A pesar de estas limitaciones inherentes al diseño, la auditoría sistemática de las fuentes documentales aporta solidez y utilidad práctica a los resultados obtenidos.\n\nEn conclusión, ${cautionVerbEs}; [TU DATO AQUÍ: frase concluyente concisa y proporcional al objetivo primario — evita conclusiones que excedan tus datos].`;

      structuralLogic = [
        "Se aplicó la arquitectura pedagógica de 5 párrafos para Discusión: 1) Hallazgo principal → 2) Contraste con literatura previa → 3) Mecanismos/implicaciones clínicas → 4) Fortalezas y limitaciones equilibradas → 5) Conclusión prudente.",
        isAdv
          ? "Se calibró la fuerza inferencial del lenguaje (asociación vs. causalidad) según el nivel de evidencia del diseño y se enmarcaron las limitaciones junto con sus estrategias de mitigación."
          : "Se enseñó a reconocer limitaciones con honestidad en el 4.º párrafo destacando también qué fortalezas sostienen el valor de tu estudio.",
      ];
      normativeRulesApplied = [
        `Cumple los ítems de Discusión (resumen principal, limitaciones, interpretación y generalizabilidad) de ${designMeta.guideline}.`,
        citationRuleExplain,
      ];
    }

    // Construir 2 alternativas de redacción con matices pedagógicos claros
    alternatives = [
      {
        id: "A",
        label: "Opción A · Estilo directo y conciso (revistas de alto impacto)",
        text: suggestedText,
        nuanceExplanation:
          "Prioriza claridad inmediata, párrafos compactos y cumplimiento estricto de los ítems EQUATOR sin texto de relleno.",
      },
      {
        id: "B",
        label: "Opción B · Estilo académico ampliado con transiciones explícitas",
        text: suggestedText
          .split("\n\n")
          .map((p, idx) => (idx === 0 ? p : `${isEn ? "Furthermore, " : "Asimismo, "}${p.charAt(0).toLowerCase()}${p.slice(1)}`))
          .join("\n\n"),
        nuanceExplanation:
          "Añade conectores discursivos explícitos entre bloques para una lectura más fluida en tesis, protocolos institucionales o revistas generales.",
      },
    ];
  }

  // Extraer placeholders y warnings reales del texto final
  const placeholders: ActiveDecisionPlaceholder[] = extractInteractivePlaceholders(
    suggestedText
  ).map((p) => ({
    token: p.fullMatch,
    missingItem: p.missingItem,
    whyImportant: p.whyImportant,
  }));

  const extractedWarnClaims = extractCitationRequiredTags(suggestedText);
  for (const claim of extractedWarnClaims) {
    if (!citationWarnings.some((w) => w.claim === claim)) {
      citationWarnings.push({
        claim,
        suggestedSearchTerms: [req.manuscriptTitle || "clinical oncology", blueprint.shortLabel],
      });
    }
  }

  return {
    id: `tutor-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sectionKey: req.sectionKey,
    mode: req.mode,
    explanationLevel: req.explanationLevel,
    language: req.language,
    citationStyle: req.citationStyle,
    createdAt: now,
    modelUsed: "tutor-pedagogico-local",
    isDemoMode: true,
    suggestedText,
    alternatives,
    structuralLogic,
    normativeRulesApplied,
    changesComparison,
    placeholders,
    citationWarnings,
    sourcesUsed,
    bilingualNotes: bilingualNotes.length > 0 ? bilingualNotes : undefined,
    suggestedKeywords,
  };
}

export interface TutorServiceResult {
  status: number;
  body:
    | { interaction: TutorInteractionRecord; warning?: string }
    | { error: string; technicalDetail?: string; code?: string; retryable?: boolean };
}

export async function executeScientificTutor(
  req: TutorRequestBody,
  serverApiKey = process.env.GEMINI_API_KEY?.trim() || ""
): Promise<TutorServiceResult> {
  const effectiveKey = (req.apiKey || "").trim() || serverApiKey;

  if (req.forceMock || !effectiveKey) {
    const localResult = runLocalPedagogicalTutor(req);
    return {
      status: 200,
      body: {
        interaction: localResult,
        warning: !effectiveKey
          ? "No hay clave de Gemini configurada: se utilizó el Tutor Pedagógico Local (Modo Demo)."
          : undefined,
      },
    };
  }

  // Resolver modelo permitido
  let targetModel = (req.model || "").trim();
  if (!targetModel || !isAllowedGeminiModelId(targetModel)) {
    const discovered = await discoverGeminiModels({
      manualApiKey: req.apiKey,
      serverApiKey,
    });
    if (discovered.authenticated && discovered.recommendedModel) {
      targetModel = discovered.recommendedModel;
    } else {
      return {
        status: 503,
        body: {
          error:
            discovered.error ||
            "No se pudo conectar con un modelo Gemini disponible. Verificá tu clave o activá el Modo Demo.",
          technicalDetail: discovered.technicalDetail,
          code: "no_models",
          retryable: true,
        },
      };
    }
  }

  const systemInstruction = buildTutorSystemPrompt(req);
  const blueprint = SECTION_BLUEPRINTS[req.sectionKey];
  const userPayloadLines = [
    `MODO SOLICITADO: ${req.mode}`,
    `TÍTULO ACTUAL DEL MANUSCRITO: ${req.manuscriptTitle || "(Sin título definido aún)"}`,
    `SECCIÓN: ${blueprint.title}`,
    "",
    "RESPUESTAS SOCRÁTICAS DEL INVESTIGADOR:",
    Object.entries(req.socraticAnswers || {})
      .filter(([, v]) => v && v.trim())
      .map(([k, v]) => `- ${k}: ${v.trim()}`)
      .join("\n") || "(Sin respuestas socráticas ingresadas aún)",
  ];

  if (req.cohortSummaryContext) {
    userPayloadLines.push(
      "",
      "ESTADÍSTICA DESCRIPTIVA REAL DE LA COHORTE DEL ESTUDIO (usá solo estos números si corresponde a esta sección):",
      req.cohortSummaryContext
    );
  }
  if (req.userDraftForReview) {
    userPayloadLines.push(
      "",
      "BORRADOR PROPIO DEL USUARIO PARA REVISAR (generá comparativa Antes vs. Después en changesComparison):",
      req.userDraftForReview
    );
  }
  if (req.currentSectionText && req.mode !== "draft_review") {
    userPayloadLines.push(
      "",
      "TEXTO ACTUAL EN EL EDITOR DE ESTA SECCIÓN:",
      req.currentSectionText
    );
  }
  if (req.pdfQuestion) {
    userPayloadLines.push(
      "",
      "PREGUNTA ESPECÍFICA SOBRE LOS PDFs CARGADOS:",
      req.pdfQuestion
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey: effectiveKey });
    const response = await ai.models.generateContent({
      model: targetModel,
      contents: userPayloadLines.join("\n"),
      config: {
        systemInstruction,
        temperature: 0.25,
        responseMimeType: "application/json",
        responseJsonSchema: buildTutorResponseJsonSchema(),
      },
    });

    const rawText = response.text?.trim() || "";
    if (!rawText) {
      throw new Error("Respuesta vacía del modelo Gemini");
    }

    const parsed = JSON.parse(rawText) as {
      suggestedText: string;
      alternatives?: DraftingAlternative[];
      structuralLogic?: string[];
      normativeRulesApplied?: string[];
      changesComparison?: DidacticChangeComparison[];
      citationWarnings?: CitationSuggestionNotice[];
      sourcesUsed?: TutorInteractionRecord["sourcesUsed"];
      bilingualNotes?: string[];
      suggestedKeywords?: TutorInteractionRecord["suggestedKeywords"];
    };

    // Post-procesamiento estricto anti-alucinación bibliográfica
    const allowedIds = new Set(req.allowedReferences.map((r) => r.id));
    const mainClean = sanitizeHallucinatedCitations(parsed.suggestedText || "", allowedIds);

    const cleanAlternatives: DraftingAlternative[] = (parsed.alternatives ?? [])
      .slice(0, 2)
      .map((alt, idx) => ({
        id: idx === 0 ? "A" : "B",
        label: alt.label || (idx === 0 ? "Opción A" : "Opción B"),
        text: sanitizeHallucinatedCitations(alt.text || "", allowedIds).sanitized,
        nuanceExplanation: alt.nuanceExplanation || "",
      }));

    if (cleanAlternatives.length === 0) {
      cleanAlternatives.push({
        id: "A",
        label: "Opción principal propuesta",
        text: mainClean.sanitized,
        nuanceExplanation: "Redacción alineada con la guía metodológica activa.",
      });
    }

    // Combinar auditoría determinística de tono/causalidad si el usuario pasó un borrador
    const deterministicDiffs = req.userDraftForReview
      ? auditScientificToneAndCausality(req.userDraftForReview, req.studyDesign)
      : [];
    const mergedChanges = [...(parsed.changesComparison ?? [])];
    for (const d of deterministicDiffs) {
      if (!mergedChanges.some((c) => c.original.toLowerCase() === d.original.toLowerCase())) {
        mergedChanges.push(d);
      }
    }

    const validSourcesUsed = (parsed.sourcesUsed ?? []).filter((s) =>
      allowedIds.has(s.referenceId)
    );

    const placeholders: ActiveDecisionPlaceholder[] = extractInteractivePlaceholders(
      mainClean.sanitized
    ).map((p) => ({
      token: p.fullMatch,
      missingItem: p.missingItem,
      whyImportant: p.whyImportant,
    }));

    const citationWarnings = [...(parsed.citationWarnings ?? [])];
    for (const claim of extractCitationRequiredTags(mainClean.sanitized)) {
      if (!citationWarnings.some((w) => w.claim === claim)) {
        citationWarnings.push({
          claim,
          suggestedSearchTerms: [req.manuscriptTitle || "oncology", blueprint.shortLabel],
        });
      }
    }

    const interaction: TutorInteractionRecord = {
      id: `tutor-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sectionKey: req.sectionKey,
      mode: req.mode,
      explanationLevel: req.explanationLevel,
      language: req.language,
      citationStyle: req.citationStyle,
      createdAt: new Date().toISOString(),
      modelUsed: targetModel,
      isDemoMode: false,
      suggestedText: mainClean.sanitized,
      alternatives: cleanAlternatives,
      structuralLogic: parsed.structuralLogic ?? [],
      normativeRulesApplied: parsed.normativeRulesApplied ?? [],
      changesComparison: mergedChanges,
      placeholders,
      citationWarnings,
      sourcesUsed: validSourcesUsed,
      bilingualNotes:
        parsed.bilingualNotes && parsed.bilingualNotes.length > 0
          ? parsed.bilingualNotes
          : undefined,
      suggestedKeywords: parsed.suggestedKeywords,
    };

    return {
      status: 200,
      body: {
        interaction,
        warning:
          mainClean.strippedCount > 0
            ? `El sistema anti-alucinación bloqueó ${mainClean.strippedCount} referencia(s) no verificada(s) y las reemplazó por [CITA REQUERIDA].`
            : undefined,
      },
    };
  } catch (err: unknown) {
    const formatted = classifyAndFormatAiError(err);
    return {
      status: formatted.status,
      body: {
        error: formatted.userMessage,
        technicalDetail: formatted.technicalDetail,
        code: formatted.code,
        retryable: formatted.retryable,
      },
    };
  }
}
