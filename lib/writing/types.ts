export type CitationStyle = "vancouver" | "apa" | "ama";

export type VancouverMarkerStyle = "brackets" | "parentheses" | "superscript";

export type StudyDesignTemplate =
  | "strobe"
  | "care"
  | "consort"
  | "prisma"
  | "protocol";

export type ExplanationLevel = "fundamental" | "avanzado";

export type ManuscriptLanguage = "es" | "en";

export type ManuscriptSectionKey =
  | "title_abstract"
  | "introduction"
  | "methods"
  | "results"
  | "discussion";

export type ChecklistItemStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "not_applicable";

export type ReferenceSourceType =
  | "pdf"
  | "pubmed"
  | "openalex"
  | "crossref"
  | "bibtex"
  | "ris"
  | "manual";

export interface ReferenceAuthor {
  family: string;
  given: string;
}

export interface ManuscriptReference {
  id: string;
  studyId: string;
  manuscriptId: string;
  title: string;
  authors: ReferenceAuthor[];
  journal: string;
  journalAbbrev?: string;
  year: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  pmid?: string;
  url?: string;
  abstractText?: string;
  sourceType: ReferenceSourceType;
  pdfFilename?: string;
  pdfExtractedText?: string;
  pdfPageCount?: number;
  pdfFileSize?: number;
  pdfSummaryNotes?: string;
  pertinenceTag?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DidacticChangeComparison {
  original: string;
  revised: string;
  scientificReason: string;
  category: "causalidad" | "tono_subjetivo" | "estructura" | "normativa" | "gramatica_en" | "precision";
}

export interface DraftingAlternative {
  id: "A" | "B";
  label: string;
  text: string;
  nuanceExplanation: string;
}

export interface ActiveDecisionPlaceholder {
  token: string;
  missingItem: string;
  whyImportant: string;
  resolvedValue?: string;
}

export interface CitationSuggestionNotice {
  claim: string;
  suggestedSearchTerms: string[];
}

export interface TutorInteractionRecord {
  id: string;
  sectionKey: ManuscriptSectionKey;
  mode: "guided_build" | "draft_review" | "pdf_extract" | "language_adapt";
  explanationLevel: ExplanationLevel;
  language: ManuscriptLanguage;
  citationStyle: CitationStyle;
  createdAt: string;
  modelUsed: string;
  isDemoMode: boolean;
  /** Texto propuesto principal (o revisado) */
  suggestedText: string;
  /** 2 alternativas de redacción para decisión activa del usuario */
  alternatives: DraftingAlternative[];
  selectedAlternativeId?: "A" | "B";
  /** Panel "Cómo y por qué se generó esto" */
  structuralLogic: string[];
  normativeRulesApplied: string[];
  /** Comparativa Antes vs. Después comentado */
  changesComparison: DidacticChangeComparison[];
  /** Etiquetas interactivas [TU DATO AQUÍ: ...] */
  placeholders: ActiveDecisionPlaceholder[];
  /** Afirmaciones sin respaldo bibliográfico [CITA REQUERIDA: ...] */
  citationWarnings: CitationSuggestionNotice[];
  /** Trazabilidad exacta de qué PDFs o referencias se usaron */
  sourcesUsed: Array<{
    referenceId: string;
    label: string;
    pdfFilename?: string;
    extractedDatum?: string;
  }>;
  /** Notas gramaticales bilingües (ej. tiempos verbales en inglés biomédico) */
  bilingualNotes?: string[];
  /** Palabras clave sugeridas DeCS / MeSH (para Título y Resumen) */
  suggestedKeywords?: {
    decs: Array<{ term: string; rationale: string }>;
    mesh: Array<{ term: string; rationale: string }>;
  };
}

export interface StructuredAbstractFields {
  background: string;
  methods: string;
  results: string;
  conclusions: string;
}

export interface ManuscriptSectionState {
  key: ManuscriptSectionKey;
  content: string;
  /** Respuestas socráticas del usuario (questionId -> respuesta) */
  socraticAnswers: Record<string, string>;
  /** Borrador previo pegado por el usuario para revisión comparativa */
  userDraftForReview: string;
  /** Últimas interacciones pedagógicas del tutor en esta sección */
  tutorHistory: TutorInteractionRecord[];
  updatedAt: string;
}

export interface EquatorChecklistEntry {
  itemId: string;
  status: ChecklistItemStatus;
  note?: string;
  updatedAt: string;
}

export interface ManuscriptProject {
  id: string;
  studyId: string;
  title: string;
  shortTitle?: string;
  studyDesign: StudyDesignTemplate;
  citationStyle: CitationStyle;
  vancouverMarkerStyle: VancouverMarkerStyle;
  explanationLevel: ExplanationLevel;
  language: ManuscriptLanguage;
  keywordsDeCS: string[];
  keywordsMeSH: string[];
  structuredAbstract: StructuredAbstractFields;
  sections: Record<ManuscriptSectionKey, ManuscriptSectionState>;
  checklist: Record<string, EquatorChecklistEntry>;
  createdAt: string;
  updatedAt: string;
}

export interface RecommendedArticle {
  externalId: string;
  source: "pubmed" | "openalex" | "crossref";
  title: string;
  authors: ReferenceAuthor[];
  journal: string;
  journalAbbrev?: string;
  year: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  pmid?: string;
  url?: string;
  openAccessPdfUrl?: string;
  abstractSnippet?: string;
  citationCount?: number;
  pertinenceTag:
    | "Antecedente epidemiológico"
    | "Comparador metodológico para Discusión"
    | "Consenso / Guía clínica"
    | "Ensayo pivotal / Evidencia clave"
    | "Revisión sistemática relevante";
  pertinenceReason: string;
}

export interface LiteratureSearchResponse {
  booleanQuery: string;
  queryExplanation: string;
  meshTermsUsed: string[];
  decsTermsSuggested: string[];
  sourcesQueried: Array<"pubmed" | "openalex" | "crossref">;
  results: RecommendedArticle[];
  warnings?: string[];
}

export const CITATION_STYLE_LABELS: Record<CitationStyle, string> = {
  vancouver: "Vancouver (ICMJE)",
  apa: "APA (7.ª edición)",
  ama: "AMA (11.ª edición)",
};

export const STUDY_DESIGN_LABELS: Record<
  StudyDesignTemplate,
  { name: string; guideline: string; subtitle: string }
> = {
  strobe: {
    name: "Estudio Observacional",
    guideline: "STROBE",
    subtitle: "Cohorte, Casos y Controles o Transversal",
  },
  care: {
    name: "Reporte / Serie de Casos",
    guideline: "CARE",
    subtitle: "Presentación clínica y aprendizaje diagnóstico-terapéutico",
  },
  consort: {
    name: "Ensayo Clínico",
    guideline: "CONSORT",
    subtitle: "Estudio experimental aleatorizado o controlado",
  },
  prisma: {
    name: "Revisión Sistemática / Metaanálisis",
    guideline: "PRISMA 2020",
    subtitle: "Síntesis estructurada y evaluación crítica de evidencia",
  },
  protocol: {
    name: "Protocolo de Investigación",
    guideline: "Comité de Ética / Docencia",
    subtitle: "Proyecto institucional previo a ejecución o aprobación CIE/CDI",
  },
};

export const MANUSCRIPT_SECTION_ORDER: ManuscriptSectionKey[] = [
  "title_abstract",
  "introduction",
  "methods",
  "results",
  "discussion",
];
