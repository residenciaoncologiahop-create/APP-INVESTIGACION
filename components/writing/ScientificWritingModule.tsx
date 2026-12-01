"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRightLeft,
  BookMarked,
  CheckSquare,
  Database,
  Download,
  FileText,
  FlaskConical,
  Globe,
  GraduationCap,
  HelpCircle,
  Languages,
  PenTool,
  Plus,
  Printer,
  Quote,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  createManuscriptProject,
  db,
  deleteManuscriptCascade,
  generateId,
  getAppSettings,
} from "@/lib/db";
import { computeVariableStats } from "@/lib/stats";
import type {
  ExtractionRecord,
  Patient,
  Study,
  StudyVariable,
} from "@/lib/types";
import {
  buildManuscriptCitationContext,
  countWords,
  explainStyleTransition,
  renderTextWithCitations,
  type StyleTransitionExplanation,
} from "@/lib/writing/citation-engine";
import { EQUATOR_CHECKLISTS, SECTION_BLUEPRINTS } from "@/lib/writing/equator-guides";
import {
  downloadManuscriptDocx,
  downloadManuscriptMarkdown,
  openPrintableAcademicPdf,
  type AcademicFontFamily,
} from "@/lib/writing/manuscript-exporters";
import {
  CITATION_STYLE_LABELS,
  MANUSCRIPT_SECTION_ORDER,
  STUDY_DESIGN_LABELS,
  type ChecklistItemStatus,
  type CitationStyle,
  type ExplanationLevel,
  type ManuscriptLanguage,
  type ManuscriptProject,
  type ManuscriptReference,
  type ManuscriptSectionKey,
  type StudyDesignTemplate,
  type TutorInteractionRecord,
  type VancouverMarkerStyle,
} from "@/lib/writing/types";
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { BibliographyLibraryPanel } from "./BibliographyLibraryPanel";
import { EquatorChecklistPanel } from "./EquatorChecklistPanel";
import { LiteratureRecommenderPanel } from "./LiteratureRecommenderPanel";
import { PedagogicalTutorPanel } from "./PedagogicalTutorPanel";

interface ScientificWritingModuleProps {
  study: Study;
  variables: StudyVariable[];
  patients: Patient[];
  extractions: ExtractionRecord[];
  demoModeEnabled: boolean;
  onNotify: (msg: string, tone?: "info" | "success" | "error") => void;
}

type WritingSubTab = "editor" | "checklist" | "bibliography" | "recommender";

export function ScientificWritingModule({
  study,
  variables,
  patients,
  extractions,
  demoModeEnabled,
  onNotify,
}: ScientificWritingModuleProps) {
  const manuscripts = useLiveQuery(
    async (): Promise<ManuscriptProject[]> =>
      db.manuscripts.where("studyId").equals(study.id).reverse().sortBy("updatedAt"),
    [study.id],
    [] as ManuscriptProject[]
  );

  const [activeManuscriptId, setActiveManuscriptId] = useState<string>("");
  const [subTab, setSubTab] = useState<WritingSubTab>("editor");
  const [activeSection, setActiveSection] =
    useState<ManuscriptSectionKey>("title_abstract");
  const [editorMode, setEditorMode] = useState<"socratic" | "draft_review">("socratic");
  const [recommenderSeedQuery, setRecommenderSeedQuery] = useState<string>("");

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportFont, setExportFont] = useState<AcademicFontFamily>("Times New Roman");

  // Campos modal nuevo manuscrito
  const [newTitle, setNewTitle] = useState("");
  const [newDesign, setNewDesign] = useState<StudyDesignTemplate>("strobe");
  const [newCitationStyle, setNewCitationStyle] = useState<CitationStyle>("vancouver");
  const [newLanguage, setNewLanguage] = useState<ManuscriptLanguage>("es");

  // Banner pedagógico al cambiar de normativa (Conversor dinámico)
  const [transitionBanner, setTransitionBanner] =
    useState<StyleTransitionExplanation | null>(null);

  // Inputs de palabras clave DeCS / MeSH
  const [decsDraft, setDecsDraft] = useState("");
  const [meshDraft, setMeshDraft] = useState("");

  // Estado de consulta al Tutor IA
  const [runningTutor, setRunningTutor] = useState(false);

  useEffect(() => {
    if (
      manuscripts.length > 0 &&
      !manuscripts.some((m) => m.id === activeManuscriptId)
    ) {
      setActiveManuscriptId(manuscripts[0].id);
    } else if (manuscripts.length === 0 && activeManuscriptId !== "") {
      setActiveManuscriptId("");
    }
  }, [manuscripts, activeManuscriptId]);

  const activeManuscript = useMemo(
    () => manuscripts.find((m) => m.id === activeManuscriptId) ?? null,
    [manuscripts, activeManuscriptId]
  );

  const references = useLiveQuery(
    async (): Promise<ManuscriptReference[]> =>
      activeManuscriptId
        ? db.manuscriptReferences
            .where("manuscriptId")
            .equals(activeManuscriptId)
            .sortBy("createdAt")
        : [],
    [activeManuscriptId],
    [] as ManuscriptReference[]
  );

  const citationCtx = useMemo(
    () =>
      activeManuscript
        ? buildManuscriptCitationContext(activeManuscript, references)
        : null,
    [activeManuscript, references]
  );

  // Resumen estadístico en vivo desde la cohorte del estudio (Pasos 1-4)
  const cohortSummaryText = useMemo(() => {
    if (patients.length === 0 || variables.length === 0) return "";
    const idx = new Map<string, ExtractionRecord>();
    for (const e of extractions) {
      idx.set(`${e.patientId}::${e.variableId}`, e);
    }
    const validatedCount = patients.filter(
      (p) => p.validationStatus === "validated"
    ).length;
    const lines = [
      `Cohorte del estudio "${study.name}": N=${patients.length} pacientes cargados (${validatedCount} validados médicamente).`,
    ];
    for (const v of variables.slice(0, 12)) {
      const st = computeVariableStats(v, patients, idx);
      if (st.kind === "numeric" && st.n > 0) {
        lines.push(
          `- ${v.label}: mediana ${st.median} (RIC ${st.q1}–${st.q3}), media ${st.mean} ± ${st.sd} ${
            v.unit || ""
          } (n=${st.n}, faltantes=${st.missing}).`
        );
      } else if (st.kind === "categorical" && st.n > 0) {
        const top = st.frequencies
          .slice(0, 4)
          .map((f) => `${f.label}: ${f.n} (${f.pct}%)`)
          .join("; ");
        lines.push(`- ${v.label} (n=${st.n}, faltantes=${st.missing}): ${top}.`);
      }
    }
    return lines.join("\n");
  }, [study.name, patients, variables, extractions]);

  const checklistProgress = useMemo(() => {
    if (!activeManuscript) return { completed: 0, total: 0 };
    const items = EQUATOR_CHECKLISTS[activeManuscript.studyDesign];
    const completed = items.filter(
      (i) => activeManuscript.checklist[i.id]?.status === "completed"
    ).length;
    return { completed, total: items.length };
  }, [activeManuscript]);

  async function patchManuscript(patch: Partial<ManuscriptProject>) {
    if (!activeManuscript) return;
    await db.manuscripts.update(activeManuscript.id, {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  }

  async function handleCreateManuscript(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created = await createManuscriptProject({
      studyId: study.id,
      title: newTitle.trim(),
      studyDesign: newDesign,
      citationStyle: newCitationStyle,
      language: newLanguage,
    });
    setActiveManuscriptId(created.id);
    setNewTitle("");
    setNewModalOpen(false);
    setActiveSection("title_abstract");
    onNotify(
      `Manuscrito creado con plantilla ${STUDY_DESIGN_LABELS[newDesign].guideline} y normativa ${CITATION_STYLE_LABELS[newCitationStyle]}.`,
      "success"
    );
  }

  async function handleSeedDemoManuscript() {
    const now = new Date().toISOString();
    const created = await createManuscriptProject({
      studyId: study.id,
      title:
        "Características clínico-patológicas y supervivencia global en cáncer de pulmón de células no pequeñas avanzado: estudio de cohorte retrospectiva",
      studyDesign: "strobe",
      citationStyle: "vancouver",
      language: "es",
      explanationLevel: "fundamental",
    });

    const ref1Id = generateId();
    const ref2Id = generateId();
    await db.manuscriptReferences.bulkAdd([
      {
        id: ref1Id,
        studyId: study.id,
        manuscriptId: created.id,
        title:
          "Global Cancer Statistics 2022: GLOBOCAN Estimates of Incidence and Mortality Worldwide for 36 Cancers in 185 Countries",
        authors: [
          { family: "Bray", given: "Freddie" },
          { family: "Laversanne", given: "Mathieu" },
          { family: "Sung", given: "Hyuna" },
          { family: "Ferlay", given: "Jacques" },
        ],
        journal: "CA: A Cancer Journal for Clinicians",
        journalAbbrev: "CA Cancer J Clin",
        year: "2024",
        volume: "74",
        issue: "3",
        pages: "229-263",
        doi: "10.3322/caac.21834",
        pmid: "38572751",
        sourceType: "manual",
        pertinenceTag: "Antecedente epidemiológico",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: ref2Id,
        studyId: study.id,
        manuscriptId: created.id,
        title:
          "Five-Year Outcomes With Pembrolizumab Versus Chemotherapy for Metastatic Non-Small-Cell Lung Cancer With PD-L1 Tumor Proportion Score >= 50%",
        authors: [
          { family: "Reck", given: "Martin" },
          { family: "Rodríguez-Abreu", given: "Delvys" },
          { family: "Robinson", given: "Andrew G" },
          { family: "Hui", given: "Rina" },
          { family: "Csőszi", given: "Tibor" },
          { family: "Fülöp", given: "Andrea" },
          { family: "Gottfried", given: "Maya" },
        ],
        journal: "Journal of Clinical Oncology",
        journalAbbrev: "J Clin Oncol",
        year: "2021",
        volume: "39",
        issue: "21",
        pages: "2339-2349",
        doi: "10.1200/JCO.21.00174",
        pmid: "33872070",
        sourceType: "manual",
        pertinenceTag: "Ensayo pivotal / Evidencia clave",
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const updatedSections = { ...created.sections };
    updatedSections.introduction = {
      ...updatedSections.introduction,
      socraticAnswers: {
        intro_problem:
          "El cáncer de pulmón continúa siendo la principal causa de mortalidad oncológica a nivel mundial, con frecuente diagnóstico en estadios avanzados.",
        intro_known:
          "La inmunoterapia y las terapias dirigidas mejoraron significativamente la supervivencia en ensayos clínicos fase III en pacientes seleccionados.",
        intro_gap:
          "Existen escasos datos de vida real en hospitales públicos latinoamericanos que describan acceso a biomarcadores y desenlaces clínicos.",
        intro_objective:
          "describir las características clínico-patológicas y analizar la supervivencia global en una cohorte retrospectiva institucional.",
      },
      content: `El cáncer de pulmón representa la principal causa de mortalidad por cáncer a nivel mundial, diagnosticándose mayoritariamente en estadios localmente avanzados o metastásicos [@ref:${ref1Id}].\n\nEn los últimos años, los inhibidores de puntos de control inmunitario demostraron beneficios sostenidos en supervivencia global en ensayos pivotales internacionales [@ref:${ref2Id}]. Sin embargo, la evidencia en vida real en hospitales públicos de nuestra región continúa siendo limitada.\n\nPor consiguiente, el objetivo del presente estudio fue describir las características clínico-patológicas y evaluar la supervivencia global de los pacientes tratados en nuestra institución entre [TU DATO AQUÍ: período exacto de inclusión — cumple el ítem 5 de STROBE].`,
      updatedAt: now,
    };
    updatedSections.discussion = {
      ...updatedSections.discussion,
      userDraftForReview:
        "Nuestro estudio retrospectivo demostró eficacia de la inmunoterapia con una respuesta excelente y un aumento dramático de la supervivencia en los pacientes tratados.",
      updatedAt: now,
    };

    await db.manuscripts.update(created.id, {
      keywordsDeCS: [
        "Neoplasias Pulmonares",
        "Análisis de Supervivencia",
        "Estudios Retrospectivos",
      ],
      keywordsMeSH: ["Lung Neoplasms", "Survival Analysis", "Retrospective Studies"],
      structuredAbstract: {
        background:
          "El cáncer de pulmón avanzado presenta alta mortalidad y requiere datos locales de vida real.",
        methods:
          "Estudio observacional de cohorte retrospectiva en un centro oncológico público.",
        results:
          "Se incluyeron [TU DATO AQUÍ: N final de pacientes — denominador obligatorio del resumen].",
        conclusions:
          "La caracterización local permite identificar oportunidades de mejora en el acceso diagnóstico y terapéutico.",
      },
      sections: updatedSections,
      checklist: {
        "strobe-1a": { itemId: "strobe-1a", status: "completed", updatedAt: now },
        "strobe-2": { itemId: "strobe-2", status: "completed", updatedAt: now },
        "strobe-3": { itemId: "strobe-3", status: "completed", updatedAt: now },
      },
      updatedAt: now,
    });

    setActiveManuscriptId(created.id);
    setActiveSection("introduction");
    onNotify(
      "Manuscrito de ejemplo STROBE cargado con 2 referencias reales vinculadas. Probá cambiar de Vancouver a APA/AMA para ver la conversión dinámica.",
      "success"
    );
  }

  async function handleDeleteManuscript() {
    if (!activeManuscript) return;
    if (
      !window.confirm(
        `¿Eliminar el manuscrito "${activeManuscript.title}" y toda su bibliografía vinculada?`
      )
    ) {
      return;
    }
    await deleteManuscriptCascade(activeManuscript.id);
    setActiveManuscriptId("");
    onNotify("Manuscrito eliminado.", "info");
  }

  async function handleCitationStyleChange(nextStyle: CitationStyle) {
    if (!activeManuscript || nextStyle === activeManuscript.citationStyle) return;
    const prev = activeManuscript.citationStyle;
    await patchManuscript({ citationStyle: nextStyle });
    setTransitionBanner(
      explainStyleTransition(prev, nextStyle, activeManuscript.vancouverMarkerStyle)
    );
  }

  async function handleVancouverMarkerChange(marker: VancouverMarkerStyle) {
    if (!activeManuscript) return;
    await patchManuscript({ vancouverMarkerStyle: marker });
    onNotify("Formato de marcador Vancouver actualizado en todo el manuscrito.", "info");
  }

  async function updateActiveSection(
    updater: (
      sec: ManuscriptProject["sections"][ManuscriptSectionKey]
    ) => ManuscriptProject["sections"][ManuscriptSectionKey]
  ) {
    if (!activeManuscript) return;
    const now = new Date().toISOString();
    const current = activeManuscript.sections[activeSection];
    const nextSec = { ...updater(current), updatedAt: now };
    await patchManuscript({
      sections: {
        ...activeManuscript.sections,
        [activeSection]: nextSec,
      },
    });
  }

  async function handleChecklistUpdate(
    itemId: string,
    status: ChecklistItemStatus,
    note?: string
  ) {
    if (!activeManuscript) return;
    await patchManuscript({
      checklist: {
        ...activeManuscript.checklist,
        [itemId]: {
          itemId,
          status,
          note,
          updatedAt: new Date().toISOString(),
        },
      },
    });
  }

  async function handleInvokeTutor(
    mode: "guided_build" | "draft_review" | "language_adapt",
    overrideLanguage?: ManuscriptLanguage
  ) {
    if (!activeManuscript) return;
    const secState = activeManuscript.sections[activeSection];
    const targetLanguage = overrideLanguage ?? activeManuscript.language;

    if (mode === "draft_review" && !(secState.userDraftForReview || secState.content).trim()) {
      onNotify(
        "Pegá un borrador propio o escribí al menos un párrafo en el editor para generar la comparativa Antes vs. Después.",
        "error"
      );
      return;
    }

    setRunningTutor(true);
    try {
      const settings = await getAppSettings();
      const res = await fetch("/api/writing/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          manuscriptTitle: activeManuscript.title,
          studyDesign: activeManuscript.studyDesign,
          sectionKey: activeSection,
          citationStyle: activeManuscript.citationStyle,
          explanationLevel: activeManuscript.explanationLevel,
          language: targetLanguage,
          socraticAnswers: secState.socraticAnswers,
          currentSectionText: secState.content,
          userDraftForReview:
            mode === "draft_review"
              ? secState.userDraftForReview || secState.content
              : secState.userDraftForReview,
          cohortSummaryContext:
            activeSection === "methods" || activeSection === "results"
              ? cohortSummaryText || undefined
              : undefined,
          allowedReferences: references.map((r) => ({
            id: r.id,
            label: `${r.authors[0]?.family || "Ref"} (${r.year})`,
            title: r.title,
            authorsSummary:
              r.authors.length > 0
                ? `${r.authors[0].family}${r.authors.length > 1 ? " et al." : ""}`
                : "Anónimo",
            journal: r.journal,
            year: r.year,
            doi: r.doi,
            pmid: r.pmid,
            pdfFilename: r.pdfFilename,
            textExcerpt: (r.pdfExtractedText || r.abstractText || "").slice(0, 2200),
          })),
          apiKey: settings.geminiApiKey || undefined,
          model: settings.customModel || settings.defaultModel || undefined,
          forceMock: demoModeEnabled || settings.useDemoMode,
        }),
      });

      const data = (await res.json()) as {
        interaction?: TutorInteractionRecord;
        warning?: string;
        error?: string;
      };
      if (!res.ok || !data.interaction) {
        onNotify(data.error || "No se pudo consultar al Tutor Pedagógico.", "error");
        return;
      }

      const nextHistory = [data.interaction, ...(secState.tutorHistory ?? [])].slice(0, 8);
      await updateActiveSection((prev) => ({
        ...prev,
        tutorHistory: nextHistory,
      }));
      onNotify(
        data.warning ||
          "Propuesta pedagógica generada. Revisá las 2 alternativas y el desglose '¿Qué hicimos y por qué?'.",
        "success"
      );
    } catch {
      onNotify("Error de red al comunicarse con el Tutor de Redacción.", "error");
    } finally {
      setRunningTutor(false);
    }
  }

  async function handleInsertCitationInEditor(refId: string) {
    if (!activeManuscript) return;
    if (activeSection === "results") {
      onNotify(
        "Recordatorio pedagógico: en Resultados generalmente no se incluyen citas bibliográficas (corresponden a Introducción o Discusión). Se insertó de todos modos.",
        "info"
      );
    }
    await updateActiveSection((prev) => ({
      ...prev,
      content: prev.content
        ? `${prev.content.trimEnd()} [@ref:${refId}]`
        : `[@ref:${refId}]`,
    }));
    setSubTab("editor");
    onNotify("Cita vinculada insertada en la sección activa.", "success");
  }

  async function handleResolvePlaceholderInText(token: string, value: string) {
    if (!activeManuscript) return;
    if (activeSection === "title_abstract") {
      const abs = activeManuscript.structuredAbstract;
      await patchManuscript({
        structuredAbstract: {
          background: abs.background.replace(token, value),
          methods: abs.methods.replace(token, value),
          results: abs.results.replace(token, value),
          conclusions: abs.conclusions.replace(token, value),
        },
        sections: {
          ...activeManuscript.sections,
          title_abstract: {
            ...activeManuscript.sections.title_abstract,
            content: activeManuscript.sections.title_abstract.content.replace(token, value),
            updatedAt: new Date().toISOString(),
          },
        },
      });
    } else {
      await updateActiveSection((prev) => ({
        ...prev,
        content: prev.content.replace(token, value),
      }));
    }
    onNotify("Dato propio incorporado al manuscrito.", "success");
  }

  async function handleAddKeyword(kind: "decs" | "mesh", rawTerm: string) {
    if (!activeManuscript) return;
    const term = rawTerm.trim();
    if (!term) return;
    if (kind === "decs") {
      if (activeManuscript.keywordsDeCS.includes(term)) return;
      await patchManuscript({ keywordsDeCS: [...activeManuscript.keywordsDeCS, term] });
      setDecsDraft("");
    } else {
      if (activeManuscript.keywordsMeSH.includes(term)) return;
      await patchManuscript({ keywordsMeSH: [...activeManuscript.keywordsMeSH, term] });
      setMeshDraft("");
    }
  }

  // Contador estricto de palabras del resumen estructurado (250–300 palabras)
  const abstractWordCount = useMemo(() => {
    if (!activeManuscript) return 0;
    const a = activeManuscript.structuredAbstract;
    return countWords(`${a.background} ${a.methods} ${a.results} ${a.conclusions}`);
  }, [activeManuscript]);

  // Estado vacío: crear primer manuscrito o cargar ejemplo
  if (!activeManuscript) {
    return (
      <div className="mx-auto max-w-3xl py-6">
        <Card className="p-8 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
            <PenTool className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Asistente y Tutor de Redacción Científica Estandarizada
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-slate-600">
              Acompañamiento pedagógico <strong>«aprender haciendo»</strong> para redactar
              manuscritos clínicos y protocolos bajo guías <strong>EQUATOR</strong> (STROBE,
              CARE, CONSORT, PRISMA, CIE), con citas dinámicas{" "}
              <strong>Vancouver / APA 7.ª / AMA 11.ª</strong>, biblioteca PDF y búsqueda real
              en PubMed/OpenAlex/Crossref.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" onClick={() => setNewModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Crear Nuevo Manuscrito
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => void handleSeedDemoManuscript()}
              className="border-sky-200 bg-sky-50/70 text-sky-800 hover:bg-sky-100"
            >
              <FlaskConical className="h-4 w-4" />
              Cargar Manuscrito de Ejemplo (STROBE)
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-3 pt-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-900">1. Input Socrático</p>
              <p className="mt-1 text-[11px] text-slate-600">
                Respondé 2–4 preguntas metodológicas antes de redactar: el texto nace de tus
                datos y razonamiento.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-900">
                2. Desglose Didáctico
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                Cada propuesta explica estructura, norma EQUATOR/citación y comparativa Antes
                vs. Después.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-900">
                3. Cero Alucinación Bibliográfica
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                Solo cita PDFs cargados o artículos verificados desde PubMed, OpenAlex y
                Crossref.
              </p>
            </div>
          </div>
        </Card>

        {renderNewManuscriptModal()}
      </div>
    );
  }

  function renderNewManuscriptModal() {
    return (
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Nuevo Proyecto de Redacción Científica"
        subtitle="Elegí el tipo de estudio para cargar la estructura IMRyD y su checklist interactivo EQUATOR."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateManuscript} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Título preliminar del manuscrito o protocolo *
            </label>
            <Input
              required
              placeholder="Ej. Supervivencia y factores pronósticos en cáncer de pulmón avanzado: estudio de cohorte retrospectiva"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Tipo de estudio y plantilla EQUATOR *
            </label>
            <Select
              value={newDesign}
              onChange={(e) => setNewDesign(e.target.value as StudyDesignTemplate)}
            >
              {(Object.keys(STUDY_DESIGN_LABELS) as StudyDesignTemplate[]).map((key) => {
                const info = STUDY_DESIGN_LABELS[key];
                return (
                  <option key={key} value={key}>
                    {info.name} — Guía {info.guideline} ({info.subtitle})
                  </option>
                );
              })}
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Normativa de citación
              </label>
              <Select
                value={newCitationStyle}
                onChange={(e) => setNewCitationStyle(e.target.value as CitationStyle)}
              >
                <option value="vancouver">Vancouver (ICMJE · por defecto)</option>
                <option value="apa">APA (7.ª edición)</option>
                <option value="ama">AMA (11.ª edición · JAMA Oncology)</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Idioma de redacción
              </label>
              <Select
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value as ManuscriptLanguage)}
              >
                <option value="es">Español médico formal</option>
                <option value="en">Inglés biomédico académico</option>
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">Crear Manuscrito</Button>
          </div>
        </form>
      </Modal>
    );
  }

  const secBlueprint = SECTION_BLUEPRINTS[activeSection];
  const secState = activeManuscript.sections[activeSection];
  const latestTutorInteraction = secState.tutorHistory?.[0] ?? null;
  const socraticQuestions = secBlueprint.socraticQuestions[activeManuscript.studyDesign];
  const isAdv = activeManuscript.explanationLevel === "avanzado";

  return (
    <div className="space-y-4">
      {/* Barra superior de proyecto editorial y controles globales */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <PenTool className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeManuscript.id}
                  onChange={(e) => setActiveManuscriptId(e.target.value)}
                  className="max-w-[360px] rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
                >
                  {manuscripts.map((m) => (
                    <option key={m.id} value={m.id}>
                      [{STUDY_DESIGN_LABELS[m.studyDesign].guideline}] {m.title}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setNewModalOpen(true)}
                >
                  <Plus className="h-3 w-3" /> Nuevo
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => void handleDeleteManuscript()}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  title="Eliminar manuscrito actual"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setExportModalOpen(true)}
            >
              <Download className="h-3.5 w-3.5" />
              Exportar (.docx / .md / PDF)
            </Button>
          </div>
        </div>

        {/* Controles editoriales globales: Normativa, Nivel pedagógico, Idioma */}
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
          {/* Selector de Normativa */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500">Normativa:</span>
            <Select
              value={activeManuscript.citationStyle}
              onChange={(e) =>
                void handleCitationStyleChange(e.target.value as CitationStyle)
              }
              className="w-44 py-1 text-xs font-medium"
            >
              <option value="vancouver">Vancouver (ICMJE)</option>
              <option value="apa">APA (7.ª edición)</option>
              <option value="ama">AMA (11.ª edición)</option>
            </Select>
            {activeManuscript.citationStyle === "vancouver" && (
              <Select
                value={activeManuscript.vancouverMarkerStyle}
                onChange={(e) =>
                  void handleVancouverMarkerChange(
                    e.target.value as VancouverMarkerStyle
                  )
                }
                className="w-28 py-1 text-xs font-mono"
                title="Formato de cita numérica Vancouver"
              >
                <option value="brackets">[1]</option>
                <option value="parentheses">(1)</option>
                <option value="superscript">Superíndice ¹</option>
              </Select>
            )}
          </div>

          {/* Nivel de explicación progresivo */}
          <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => void patchManuscript({ explanationLevel: "fundamental" })}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition ${
                activeManuscript.explanationLevel === "fundamental"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Nivel Fundamental
            </button>
            <button
              type="button"
              onClick={() => void patchManuscript({ explanationLevel: "avanzado" })}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition ${
                activeManuscript.explanationLevel === "avanzado"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Nivel Avanzado
            </button>
          </div>

          {/* Soporte Bilingüe ES / EN */}
          <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => void patchManuscript({ language: "es" })}
              className={`rounded px-2 py-1 text-xs font-medium cursor-pointer transition ${
                activeManuscript.language === "es"
                  ? "bg-sky-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ES Médico
            </button>
            <button
              type="button"
              onClick={() => void patchManuscript({ language: "en" })}
              className={`rounded px-2 py-1 text-xs font-medium cursor-pointer transition ${
                activeManuscript.language === "en"
                  ? "bg-sky-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              EN Biomedical
            </button>
          </div>

          <Badge variant="blue" className="ml-auto">
            Guía {STUDY_DESIGN_LABELS[activeManuscript.studyDesign].guideline}
          </Badge>
        </div>
      </Card>

      {/* Banner pedagógico del Conversor Dinámico de Normativa */}
      {transitionBanner && (
        <Card className="border-indigo-200 bg-indigo-50/50 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-950">
                <ArrowRightLeft className="h-4 w-4 text-indigo-600" />
                {transitionBanner.title}
              </div>
              <p className="text-xs text-indigo-900">{transitionBanner.summary}</p>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-indigo-900/90">
                {transitionBanner.changes.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
              <p className="text-[11px] font-medium text-indigo-800 pt-0.5">
                Regla clave: {transitionBanner.pedagogicalTip}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTransitionBanner(null)}
              className="rounded p-1 text-indigo-400 hover:bg-indigo-100 hover:text-indigo-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </Card>
      )}

      {/* Pestañas principales del módulo */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        <Button
          type="button"
          size="sm"
          variant={subTab === "editor" ? "primary" : "ghost"}
          onClick={() => setSubTab("editor")}
        >
          <GraduationCap className="h-4 w-4" />
          Editor Guiado + Modo Tutor
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTab === "checklist" ? "primary" : "ghost"}
          onClick={() => setSubTab("checklist")}
        >
          <CheckSquare className="h-4 w-4" />
          Checklist {STUDY_DESIGN_LABELS[activeManuscript.studyDesign].guideline}
          <Badge variant={subTab === "checklist" ? "slate" : "blue"}>
            {checklistProgress.completed}/{checklistProgress.total}
          </Badge>
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTab === "bibliography" ? "primary" : "ghost"}
          onClick={() => setSubTab("bibliography")}
        >
          <BookMarked className="h-4 w-4" />
          Biblioteca y PDFs
          <Badge variant="slate">{references.length}</Badge>
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTab === "recommender" ? "primary" : "ghost"}
          onClick={() => setSubTab("recommender")}
        >
          <Globe className="h-4 w-4" />
          Recomendador Científico
        </Button>
      </div>

      {/* CONTENIDO DE CADA PESTAÑA */}
      {subTab === "checklist" && (
        <EquatorChecklistPanel
          manuscript={activeManuscript}
          onUpdateItem={(id, st, note) => void handleChecklistUpdate(id, st, note)}
          onJumpToSection={(key) => {
            setActiveSection(key);
            setSubTab("editor");
          }}
        />
      )}

      {subTab === "bibliography" && (
        <BibliographyLibraryPanel
          manuscript={activeManuscript}
          references={references}
          demoModeEnabled={demoModeEnabled}
          onInsertCitation={(refId) => void handleInsertCitationInEditor(refId)}
          onInsertExtractedText={(txt) => {
            void updateActiveSection((prev) => ({
              ...prev,
              content: prev.content ? `${prev.content.trimEnd()}\n\n${txt}` : txt,
            }));
            setSubTab("editor");
          }}
          onNotify={onNotify}
        />
      )}

      {subTab === "recommender" && (
        <LiteratureRecommenderPanel
          manuscript={activeManuscript}
          activeSection={activeSection}
          existingReferences={references}
          initialSearchTerm={recommenderSeedQuery}
          onNotify={onNotify}
        />
      )}

      {subTab === "editor" && citationCtx && (
        <div className="space-y-4">
          {/* Selector de secciones IMRyD / Protocolo */}
          <div className="flex flex-wrap gap-1.5">
            {MANUSCRIPT_SECTION_ORDER.map((key, idx) => {
              const bp = SECTION_BLUEPRINTS[key];
              const active = activeSection === key;
              const hasContent =
                key === "title_abstract"
                  ? Boolean(
                      activeManuscript.title.trim() ||
                        activeManuscript.structuredAbstract.background.trim()
                    )
                  : Boolean(activeManuscript.sections[key]?.content?.trim());

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveSection(key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                    active
                      ? "border-sky-700 bg-sky-700 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="font-mono">{idx + 1}.</span>
                  <span>{bp.shortLabel}</span>
                  {hasContent && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? "bg-emerald-300" : "bg-emerald-500"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Workspace Split-Screen: Izquierda (Preguntas Socráticas + Editor) | Derecha (Tutor Didáctico) */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* COLUMNA IZQUIERDA */}
            <div className="space-y-4 xl:col-span-7">
              {/* Guía rápida de la sección */}
              <Card className="p-4 space-y-2.5 bg-slate-50/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {activeManuscript.studyDesign === "protocol"
                      ? secBlueprint.protocolTitle
                      : secBlueprint.title}
                  </h3>
                  <Badge variant={isAdv ? "purple" : "green"}>
                    Guía {isAdv ? "Avanzada" : "Fundamental"}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-slate-700">
                  {isAdv
                    ? secBlueprint.objectiveAdvanced
                    : secBlueprint.objectiveFundamental}
                </p>
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                  <div className="rounded-md border border-slate-200 bg-white p-2.5">
                    <p className="text-[11px] font-bold text-slate-800">
                      Estructura recomendada
                    </p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[11px] text-slate-600">
                      {secBlueprint.structureSteps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-md border border-amber-200/70 bg-amber-50/40 p-2.5">
                    <p className="text-[11px] font-bold text-amber-900">
                      Errores frecuentes a evitar
                    </p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[11px] text-amber-900/80">
                      {secBlueprint.commonPitfalls.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Bloque interactivo: Input Socrático vs. Revisión de Borrador Propio */}
              <Card className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditorMode("socratic")}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        editorMode === "socratic"
                          ? "bg-sky-100 text-sky-900"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      1. Preguntas guía (Input Socrático)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode("draft_review")}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        editorMode === "draft_review"
                          ? "bg-indigo-100 text-indigo-900"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      2. Revisar mi borrador (Antes vs. Después)
                    </button>
                  </div>

                  {(activeSection === "methods" || activeSection === "results") &&
                    cohortSummaryText && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          void updateActiveSection((prev) => ({
                            ...prev,
                            content: prev.content
                              ? `${prev.content.trimEnd()}\n\n${cohortSummaryText}`
                              : cohortSummaryText,
                          }));
                          onNotify(
                            "Resumen estadístico real de tu cohorte (Pasos 1–4) importado a la sección.",
                            "success"
                          );
                        }}
                      >
                        <Database className="h-3 w-3 text-sky-700" />
                        Traer datos de mi cohorte (N={patients.length})
                      </Button>
                    )}
                </div>

                {editorMode === "socratic" ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600">
                      Respondé con tus datos reales antes de construir la sección. Lo que
                      dejes vacío se marcará como{" "}
                      <code className="rounded bg-amber-100 px-1 font-mono text-[11px] text-amber-900">
                        [TU DATO AQUÍ]
                      </code>{" "}
                      en lugar de inventarse.
                    </p>
                    {socraticQuestions.map((q) => (
                      <div key={q.id} className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-800">
                          {q.label}
                        </label>
                        <Textarea
                          rows={2}
                          placeholder={q.placeholder}
                          value={secState.socraticAnswers[q.id] ?? ""}
                          onChange={(e) =>
                            void updateActiveSection((prev) => ({
                              ...prev,
                              socraticAnswers: {
                                ...prev.socraticAnswers,
                                [q.id]: e.target.value,
                              },
                            }))
                          }
                          className="text-xs"
                        />
                        <p className="flex items-start gap-1 text-[11px] text-slate-500">
                          <HelpCircle className="h-3 w-3 shrink-0 mt-0.5 text-sky-600" />
                          <span>
                            {isAdv ? q.whyWeAskAdvanced : q.whyWeAskFundamental}
                          </span>
                        </p>
                      </div>
                    ))}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        disabled={runningTutor}
                        onClick={() => void handleInvokeTutor("guided_build")}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {runningTutor
                          ? "Tutor analizando tus respuestas..."
                          : "Construir borrador guiado + Desglose Didáctico"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600">
                      Pegá un borrador propio para que el Tutor audite tono académico,
                      adjetivos subjetivos, lenguaje causal indebido y cumplimiento de{" "}
                      <strong>{STUDY_DESIGN_LABELS[activeManuscript.studyDesign].guideline}</strong>.
                    </p>
                    <Textarea
                      rows={5}
                      placeholder="Pegá aquí tu borrador para recibir una comparativa Antes vs. Después comentada..."
                      value={secState.userDraftForReview}
                      onChange={(e) =>
                        void updateActiveSection((prev) => ({
                          ...prev,
                          userDraftForReview: e.target.value,
                        }))
                      }
                      className="text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={runningTutor}
                        onClick={() => void handleInvokeTutor("draft_review")}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {runningTutor
                          ? "Auditando borrador..."
                          : "Auditar y explicar cambios (Antes vs. Después)"}
                      </Button>
                    </div>
                  </div>
                )}
              </Card>

              {/* Editor de la sección activa */}
              {activeSection === "title_abstract" ? (
                <Card className="p-4 space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Título del manuscrito (incluí el diseño del estudio)
                    </label>
                    <Input
                      value={activeManuscript.title}
                      onChange={(e) => void patchManuscript({ title: e.target.value })}
                      className="text-sm font-medium"
                    />
                  </div>

                  {/* Resumen estructurado con contador estricto 250–300 palabras */}
                  <div className="space-y-2.5 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                        Resumen Estructurado
                      </h4>
                      <Badge
                        variant={
                          abstractWordCount === 0
                            ? "slate"
                            : abstractWordCount < 200
                              ? "amber"
                              : abstractWordCount <= 300
                                ? "green"
                                : "red"
                        }
                      >
                        {abstractWordCount} / 250–300 palabras{" "}
                        {abstractWordCount > 300
                          ? "(Excede límite)"
                          : abstractWordCount >= 250
                            ? "(Óptimo)"
                            : ""}
                      </Badge>
                    </div>

                    {(
                      [
                        ["background", "Antecedentes / Background"],
                        ["methods", "Métodos / Methods"],
                        ["results", "Resultados / Results"],
                        ["conclusions", "Conclusiones / Conclusions"],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field}>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          {label}
                        </label>
                        <Textarea
                          rows={2}
                          value={activeManuscript.structuredAbstract[field]}
                          onChange={(e) =>
                            void patchManuscript({
                              structuredAbstract: {
                                ...activeManuscript.structuredAbstract,
                                [field]: e.target.value,
                              },
                            })
                          }
                          className="text-xs"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Palabras clave DeCS / MeSH */}
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-800">
                        Palabras clave DeCS (Español)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {activeManuscript.keywordsDeCS.map((kw) => (
                          <span
                            key={kw}
                            className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-medium text-sky-900"
                          >
                            {kw}
                            <button
                              type="button"
                              onClick={() =>
                                void patchManuscript({
                                  keywordsDeCS: activeManuscript.keywordsDeCS.filter(
                                    (k) => k !== kw
                                  ),
                                })
                              }
                              className="hover:text-rose-600 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <Input
                          value={decsDraft}
                          onChange={(e) => setDecsDraft(e.target.value)}
                          placeholder="Agregar descriptor DeCS..."
                          className="text-xs py-1"
                        />
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void handleAddKeyword("decs", decsDraft)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-800">
                        Keywords MeSH (Inglés / PubMed)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {activeManuscript.keywordsMeSH.map((kw) => (
                          <span
                            key={kw}
                            className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-medium text-indigo-900"
                          >
                            {kw}
                            <button
                              type="button"
                              onClick={() =>
                                void patchManuscript({
                                  keywordsMeSH: activeManuscript.keywordsMeSH.filter(
                                    (k) => k !== kw
                                  ),
                                })
                              }
                              className="hover:text-rose-600 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <Input
                          value={meshDraft}
                          onChange={(e) => setMeshDraft(e.target.value)}
                          placeholder="Add MeSH heading..."
                          className="text-xs py-1"
                        />
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void handleAddKeyword("mesh", meshDraft)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ) : (
                <Card className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-sky-700" />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                        Texto del Manuscrito — {secBlueprint.shortLabel}
                      </h4>
                      <Badge variant="slate">
                        {countWords(secState.content)} palabras
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={runningTutor || !secState.content.trim()}
                      onClick={() => {
                        const targetLang =
                          activeManuscript.language === "es" ? "en" : "es";
                        void patchManuscript({ language: targetLang });
                        void handleInvokeTutor("language_adapt", targetLang);
                      }}
                    >
                      <Languages className="h-3 w-3 text-indigo-600" />
                      {activeManuscript.language === "es"
                        ? "Adaptar a Inglés Biomédico"
                        : "Adaptar a Español Médico"}
                    </Button>
                  </div>

                  {/* Barra rápida de inserción de citas verificadas */}
                  {references.length > 0 && activeSection !== "results" && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2">
                      <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                        <Quote className="h-3 w-3 text-sky-700" /> Insertar cita real:
                      </span>
                      {citationCtx.bibliography.slice(0, 6).map((entry) => (
                        <button
                          key={entry.reference.id}
                          type="button"
                          onClick={() =>
                            void handleInsertCitationInEditor(entry.reference.id)
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
                          title={entry.reference.title}
                        >
                          {entry.inTextPreview}{" "}
                          {entry.reference.authors[0]?.family || entry.reference.title.slice(0, 14)}{" "}
                          ({entry.reference.year})
                        </button>
                      ))}
                    </div>
                  )}

                  <Textarea
                    rows={11}
                    value={secState.content}
                    onChange={(e) =>
                      void updateActiveSection((prev) => ({
                        ...prev,
                        content: e.target.value,
                      }))
                    }
                    placeholder={`Redacción de ${secBlueprint.shortLabel}... Usá los botones de arriba o las alternativas del Tutor para construir tu texto con rigor científico.`}
                    className="font-sans text-sm leading-relaxed"
                  />

                  {/* Vista previa con citas dinámicas formateadas */}
                  {secState.content.trim() && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                        <span>
                          Vista previa con citas formateadas en{" "}
                          {CITATION_STYLE_LABELS[activeManuscript.citationStyle]}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                        {renderTextWithCitations(secState.content, citationCtx)}
                      </p>
                    </div>
                  )}
                </Card>
              )}
            </div>

            {/* COLUMNA DERECHA: Panel Pedagógico del Tutor */}
            <div className="xl:col-span-5">
              <PedagogicalTutorPanel
                interaction={latestTutorInteraction}
                currentSectionText={
                  activeSection === "title_abstract"
                    ? `${activeManuscript.structuredAbstract.background}\n${activeManuscript.structuredAbstract.methods}\n${activeManuscript.structuredAbstract.results}\n${activeManuscript.structuredAbstract.conclusions}\n${secState.content}`
                    : secState.content
                }
                citationContext={citationCtx}
                explanationLevel={activeManuscript.explanationLevel}
                onApplyText={(text, mode, altId) => {
                  if (activeSection === "title_abstract") {
                    // Intentar poblar campos del resumen si vienen etiquetados
                    const bg = text.match(/(?:ANTECEDENTES|BACKGROUND)\s*:\s*([^\n]+)/i)?.[1]?.trim();
                    const mt = text.match(/(?:M[ÉE]TODOS|METHODS)\s*:\s*([^\n]+)/i)?.[1]?.trim();
                    const rs = text.match(/(?:RESULTADOS|RESULTS)\s*:\s*([^\n]+)/i)?.[1]?.trim();
                    const cn = text.match(/(?:CONCLUSIONES|CONCLUSIONS)\s*:\s*([^\n]+)/i)?.[1]?.trim();
                    const tl = text.match(/(?:T[ÍI]TULO(?:\s+PROPUESTO)?|TITLE)\s*:\s*([^\n]+)/i)?.[1]?.trim();
                    if (bg || mt || rs || cn) {
                      void patchManuscript({
                        ...(tl ? { title: tl } : {}),
                        structuredAbstract: {
                          background: bg || activeManuscript.structuredAbstract.background,
                          methods: mt || activeManuscript.structuredAbstract.methods,
                          results: rs || activeManuscript.structuredAbstract.results,
                          conclusions: cn || activeManuscript.structuredAbstract.conclusions,
                        },
                      });
                    } else {
                      void updateActiveSection((prev) => ({
                        ...prev,
                        content: mode === "replace" ? text : `${prev.content}\n\n${text}`,
                      }));
                    }
                  } else {
                    void updateActiveSection((prev) => ({
                      ...prev,
                      content:
                        mode === "replace"
                          ? text
                          : prev.content.trim()
                            ? `${prev.content.trimEnd()}\n\n${text}`
                            : text,
                      tutorHistory: prev.tutorHistory.map((h, i) =>
                        i === 0 ? { ...h, selectedAlternativeId: altId } : h
                      ),
                    }));
                  }
                  onNotify(`Opción ${altId ?? "seleccionada"} aplicada a tu manuscrito.`, "success");
                }}
                onResolvePlaceholder={(token, value) =>
                  void handleResolvePlaceholderInText(token, value)
                }
                onSearchLiteratureForClaim={(term) => {
                  setRecommenderSeedQuery(term);
                  setSubTab("recommender");
                }}
                onAddKeyword={(kind, term) => void handleAddKeyword(kind, term)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal de Exportación Profesional */}
      <Modal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        title="Exportación Académica Profesional"
        subtitle="Formato editorial estándar: 12 pt, interlineado doble, márgenes de 2.54 cm y bibliografía según la normativa activa."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tipografía académica (12 pt · interlineado doble · márgenes 2.54 cm)
            </label>
            <Select
              value={exportFont}
              onChange={(e) => setExportFont(e.target.value as AcademicFontFamily)}
            >
              <option value="Times New Roman">Times New Roman 12 pt</option>
              <option value="Arial">Arial 12 pt</option>
            </Select>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
            <h4 className="text-xs font-bold text-slate-900">
              1. Manuscrito Limpio (listo para envío a revista o comité)
            </h4>
            <p className="text-[11px] text-slate-600">
              Incluye título, resumen estructurado, palabras clave DeCS/MeSH, cuerpo IMRyD y
              bibliografía en <strong>{CITATION_STYLE_LABELS[activeManuscript.citationStyle]}</strong>{" "}
              sin notas pedagógicas internas.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  downloadManuscriptDocx(activeManuscript, references, {
                    fontFamily: exportFont,
                    includeTutorNotes: false,
                  });
                  onNotify("Manuscrito limpio exportado a Word (.docx).", "success");
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Word (.docx)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  downloadManuscriptMarkdown(activeManuscript, references, false);
                  onNotify("Manuscrito limpio exportado a Markdown (.md).", "success");
                }}
              >
                Markdown (.md)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  openPrintableAcademicPdf(activeManuscript, references, {
                    fontFamily: exportFont,
                    includeTutorNotes: false,
                  })
                }
              >
                <Printer className="h-3.5 w-3.5" />
                PDF Académico
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-3.5 space-y-2.5">
            <h4 className="text-xs font-bold text-sky-950">
              2. Guía de Estudio con Notas del Tutor (segundo archivo didáctico)
            </h4>
            <p className="text-[11px] text-sky-900/90">
              Exporta el manuscrito acompañado de tus respuestas socráticas, los desgloses
              «¿Qué hicimos y por qué?», las comparativas Antes vs. Después y el estado del
              checklist EQUATOR.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  downloadManuscriptDocx(activeManuscript, references, {
                    fontFamily: exportFont,
                    includeTutorNotes: true,
                  });
                  onNotify("Guía de estudio con notas del tutor descargada (.docx).", "success");
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Guía del Tutor (.docx)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  downloadManuscriptMarkdown(activeManuscript, references, true);
                  onNotify("Guía de estudio descargada en Markdown (.md).", "success");
                }}
              >
                Guía (.md)
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {renderNewManuscriptModal()}
    </div>
  );
}
