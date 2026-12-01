"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  BookMarked,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  FileUp,
  Plus,
  Quote,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { db, generateId, getAppSettings } from "@/lib/db";
import {
  buildManuscriptCitationContext,
  parseAuthorsString,
} from "@/lib/writing/citation-engine";
import {
  parseBibTeX,
  parseRIS,
  parseScientificPdfFile,
} from "@/lib/writing/reference-parsers";
import {
  CITATION_STYLE_LABELS,
  type ManuscriptProject,
  type ManuscriptReference,
  type RecommendedArticle,
  type TutorInteractionRecord,
} from "@/lib/writing/types";
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Textarea,
} from "@/components/ui/primitives";

interface BibliographyLibraryPanelProps {
  manuscript: ManuscriptProject;
  references: ManuscriptReference[];
  demoModeEnabled: boolean;
  onInsertCitation: (refId: string) => void;
  onInsertExtractedText: (text: string) => void;
  onNotify: (msg: string, tone?: "info" | "success" | "error") => void;
}

interface RefFormState {
  id?: string;
  title: string;
  authorsText: string;
  journal: string;
  journalAbbrev: string;
  year: string;
  volume: string;
  issue: string;
  pages: string;
  doi: string;
  pmid: string;
  url: string;
  abstractText: string;
}

const EMPTY_FORM: RefFormState = {
  title: "",
  authorsText: "",
  journal: "",
  journalAbbrev: "",
  year: String(new Date().getFullYear()),
  volume: "",
  issue: "",
  pages: "",
  doi: "",
  pmid: "",
  url: "",
  abstractText: "",
};

export function BibliographyLibraryPanel({
  manuscript,
  references,
  demoModeEnabled,
  onInsertCitation,
  onInsertExtractedText,
  onNotify,
}: BibliographyLibraryPanelProps) {
  const [draggingPdf, setDraggingPdf] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [lookupInput, setLookupInput] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [formState, setFormState] = useState<RefFormState>(EMPTY_FORM);

  // Asistente contextual sobre PDFs cargados
  const [selectedPdfIds, setSelectedPdfIds] = useState<string[]>([]);
  const [pdfQuestion, setPdfQuestion] = useState(
    "Extraer tamaño muestral (N), diseño del estudio, tasas de respuesta, supervivencia (SG/SLP) y conclusiones principales con trazabilidad al PDF."
  );
  const [analyzingPdfs, setAnalyzingPdfs] = useState(false);
  const [pdfAnalysisResult, setPdfAnalysisResult] =
    useState<TutorInteractionRecord | null>(null);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const bibInputRef = useRef<HTMLInputElement>(null);

  const citationCtx = useMemo(
    () => buildManuscriptCitationContext(manuscript, references),
    [manuscript, references]
  );

  const pdfReferences = useMemo(
    () => references.filter((r) => Boolean(r.pdfFilename || r.pdfExtractedText)),
    [references]
  );

  async function enrichMetadataByIdentifier(doi?: string, pmid?: string) {
    if (!doi && !pmid) return null;
    try {
      const res = await fetch("/api/writing/literature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "lookup", doi, pmid }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { article?: RecommendedArticle };
      return data.article ?? null;
    } catch {
      return null;
    }
  }

  async function handlePdfFiles(files: FileList | File[]) {
    const pdfs = Array.from(files).filter((f) =>
      f.name.toLowerCase().endsWith(".pdf")
    );
    if (pdfs.length === 0) {
      onNotify("Seleccioná uno o más artículos científicos en formato .pdf.", "error");
      return;
    }

    setUploadingPdf(true);
    let added = 0;
    try {
      for (const file of pdfs) {
        const parsed = await parseScientificPdfFile(file);
        const now = new Date().toISOString();

        // Si detectó DOI o PMID dentro del PDF, intentar enriquecer metadatos exactos desde Crossref/PubMed
        let enriched: RecommendedArticle | null = null;
        if (parsed.metadata.doi || parsed.metadata.pmid) {
          enriched = await enrichMetadataByIdentifier(
            parsed.metadata.doi,
            parsed.metadata.pmid
          );
        }

        const ref: ManuscriptReference = {
          id: generateId(),
          studyId: manuscript.studyId,
          manuscriptId: manuscript.id,
          title: enriched?.title || parsed.metadata.title,
          authors:
            enriched && enriched.authors.length > 0
              ? enriched.authors
              : parsed.metadata.authors,
          journal: enriched?.journal || parsed.metadata.journal,
          journalAbbrev: enriched?.journalAbbrev || parsed.metadata.journalAbbrev,
          year: enriched?.year || parsed.metadata.year,
          volume: enriched?.volume || parsed.metadata.volume,
          issue: enriched?.issue || parsed.metadata.issue,
          pages: enriched?.pages || parsed.metadata.pages,
          doi: enriched?.doi || parsed.metadata.doi,
          pmid: enriched?.pmid || parsed.metadata.pmid,
          url: enriched?.url,
          abstractText: enriched?.abstractSnippet || parsed.metadata.abstractText,
          sourceType: "pdf",
          pdfFilename: parsed.filename,
          pdfExtractedText: parsed.extractedText.slice(0, 120_000),
          pdfPageCount: parsed.pageCount,
          pdfFileSize: parsed.fileSize,
          createdAt: now,
          updatedAt: now,
        };

        await db.manuscriptReferences.add(ref);
        added += 1;
      }

      onNotify(
        `${added} artículo(s) PDF cargado(s) y dados de alta en la bibliografía. Podés editar cualquier metadato o analizarlos con el Tutor.`,
        "success"
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "No se pudo procesar uno de los PDFs.",
        "error"
      );
    } finally {
      setUploadingPdf(false);
    }
  }

  async function handleLookupDoiPmid(e: React.FormEvent) {
    e.preventDefault();
    const raw = lookupInput.trim();
    if (!raw) return;
    setLookingUp(true);
    try {
      const isPmid = /^\d{5,10}$/.test(raw.replace(/^PMID\s*[:#]?\s*/i, ""));
      const res = await fetch("/api/writing/literature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "lookup",
          ...(isPmid ? { pmid: raw } : { doi: raw }),
        }),
      });
      const data = (await res.json()) as {
        article?: RecommendedArticle;
        error?: string;
      };
      if (!res.ok || !data.article) {
        onNotify(
          data.error || "No se encontraron metadatos para ese identificador.",
          "error"
        );
        return;
      }
      const art = data.article;
      const now = new Date().toISOString();
      await db.manuscriptReferences.add({
        id: generateId(),
        studyId: manuscript.studyId,
        manuscriptId: manuscript.id,
        title: art.title,
        authors: art.authors,
        journal: art.journal,
        journalAbbrev: art.journalAbbrev,
        year: art.year,
        volume: art.volume,
        issue: art.issue,
        pages: art.pages,
        doi: art.doi,
        pmid: art.pmid,
        url: art.url,
        abstractText: art.abstractSnippet,
        sourceType: art.source,
        createdAt: now,
        updatedAt: now,
      });
      setLookupInput("");
      onNotify(
        `Referencia verificada e incorporada desde ${art.source.toUpperCase()}.`,
        "success"
      );
    } catch {
      onNotify("No se pudo consultar el servicio de DOI/PMID en este momento.", "error");
    } finally {
      setLookingUp(false);
    }
  }

  async function handleImportBibOrRis(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();
      const parsed = lower.endsWith(".ris") ? parseRIS(text) : parseBibTeX(text);
      if (parsed.length === 0) {
        onNotify(
          "No se detectaron entradas bibliográficas válidas en el archivo.",
          "error"
        );
        return;
      }
      const now = new Date().toISOString();
      const toAdd: ManuscriptReference[] = parsed.map((c) => ({
        id: generateId(),
        studyId: manuscript.studyId,
        manuscriptId: manuscript.id,
        title: c.title,
        authors: c.authors,
        journal: c.journal,
        journalAbbrev: c.journalAbbrev,
        year: c.year,
        volume: c.volume,
        issue: c.issue,
        pages: c.pages,
        doi: c.doi,
        pmid: c.pmid,
        url: c.url,
        abstractText: c.abstractText,
        sourceType: lower.endsWith(".ris") ? "ris" : "bibtex",
        createdAt: now,
        updatedAt: now,
      }));
      await db.manuscriptReferences.bulkAdd(toAdd);
      onNotify(
        `Se importaron ${toAdd.length} referencia(s) desde ${file.name}.`,
        "success"
      );
    } catch {
      onNotify("Error al leer el archivo .bib / .ris.", "error");
    } finally {
      e.target.value = "";
    }
  }

  function openNewManualModal() {
    setFormState(EMPTY_FORM);
    setEditModalOpen(true);
  }

  function openEditModal(ref: ManuscriptReference) {
    setFormState({
      id: ref.id,
      title: ref.title,
      authorsText: ref.authors
        .map((a) => (a.given ? `${a.family}, ${a.given}` : a.family))
        .join("; "),
      journal: ref.journal,
      journalAbbrev: ref.journalAbbrev || "",
      year: ref.year,
      volume: ref.volume || "",
      issue: ref.issue || "",
      pages: ref.pages || "",
      doi: ref.doi || "",
      pmid: ref.pmid || "",
      url: ref.url || "",
      abstractText: ref.abstractText || "",
    });
    setEditModalOpen(true);
  }

  async function handleSaveManualRef(e: React.FormEvent) {
    e.preventDefault();
    if (!formState.title.trim()) return;
    const now = new Date().toISOString();
    const authors = parseAuthorsString(formState.authorsText);

    if (formState.id) {
      await db.manuscriptReferences.update(formState.id, {
        title: formState.title.trim(),
        authors,
        journal: formState.journal.trim(),
        journalAbbrev: formState.journalAbbrev.trim() || undefined,
        year: formState.year.trim(),
        volume: formState.volume.trim() || undefined,
        issue: formState.issue.trim() || undefined,
        pages: formState.pages.trim() || undefined,
        doi: formState.doi.trim() || undefined,
        pmid: formState.pmid.trim() || undefined,
        url: formState.url.trim() || undefined,
        abstractText: formState.abstractText.trim() || undefined,
        updatedAt: now,
      });
      onNotify("Metadatos bibliográficos actualizados.", "success");
    } else {
      await db.manuscriptReferences.add({
        id: generateId(),
        studyId: manuscript.studyId,
        manuscriptId: manuscript.id,
        title: formState.title.trim(),
        authors,
        journal: formState.journal.trim(),
        journalAbbrev: formState.journalAbbrev.trim() || undefined,
        year: formState.year.trim(),
        volume: formState.volume.trim() || undefined,
        issue: formState.issue.trim() || undefined,
        pages: formState.pages.trim() || undefined,
        doi: formState.doi.trim() || undefined,
        pmid: formState.pmid.trim() || undefined,
        url: formState.url.trim() || undefined,
        abstractText: formState.abstractText.trim() || undefined,
        sourceType: "manual",
        createdAt: now,
        updatedAt: now,
      });
      onNotify("Referencia agregada manualmente a la biblioteca.", "success");
    }
    setEditModalOpen(false);
  }

  async function handleDeleteReference(ref: ManuscriptReference) {
    if (!window.confirm(`¿Eliminar la referencia "${ref.title}" del proyecto?`)) {
      return;
    }
    await db.manuscriptReferences.delete(ref.id);
    setSelectedPdfIds((prev) => prev.filter((id) => id !== ref.id));
    onNotify("Referencia eliminada.", "info");
  }

  async function handleAnalyzeSelectedPdfs() {
    const targets =
      selectedPdfIds.length > 0
        ? pdfReferences.filter((r) => selectedPdfIds.includes(r.id))
        : pdfReferences.slice(0, 3);
    if (targets.length === 0) {
      onNotify("Subí al menos un artículo PDF para usar el Asistente de Lectura.", "error");
      return;
    }

    setAnalyzingPdfs(true);
    try {
      const settings = await getAppSettings();
      const res = await fetch("/api/writing/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "pdf_extract",
          manuscriptTitle: manuscript.title,
          studyDesign: manuscript.studyDesign,
          sectionKey: "discussion",
          citationStyle: manuscript.citationStyle,
          explanationLevel: manuscript.explanationLevel,
          language: manuscript.language,
          socraticAnswers: {},
          pdfQuestion,
          allowedReferences: targets.map((r) => ({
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
            textExcerpt: (r.pdfExtractedText || r.abstractText || "").slice(0, 12_000),
          })),
          apiKey: settings.geminiApiKey || undefined,
          model: settings.customModel || settings.defaultModel || undefined,
          forceMock: demoModeEnabled || settings.useDemoMode,
        }),
      });
      const data = (await res.json()) as {
        interaction?: TutorInteractionRecord;
        error?: string;
        warning?: string;
      };
      if (!res.ok || !data.interaction) {
        onNotify(data.error || "No se pudo analizar los PDFs.", "error");
        return;
      }
      setPdfAnalysisResult(data.interaction);
      onNotify(
        data.warning ||
          `Lectura asistida completada sobre ${targets.length} PDF(s) con trazabilidad documental.`,
        "success"
      );
    } catch {
      onNotify("Error de red al consultar el asistente de lectura de PDFs.", "error");
    } finally {
      setAnalyzingPdfs(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Zona de ingesta múltiple: PDF drag-and-drop, DOI/PMID, BibTeX/RIS y Manual */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="p-4 lg:col-span-7">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FileUp className="h-4 w-4 text-sky-700" />
            Subir artículos científicos en PDF (Extracción automática)
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Arrastrá uno o varios archivos <code className="font-mono">.pdf</code>. La app
            extrae título, autores, revista, año, volumen, páginas y DOI/PMID (validando
            contra Crossref/PubMed si detecta identificador) y guarda el texto para lectura
            asistida del Tutor.
          </p>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingPdf(true);
            }}
            onDragLeave={() => setDraggingPdf(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingPdf(false);
              void handlePdfFiles(e.dataTransfer.files);
            }}
            onClick={() => pdfInputRef.current?.click()}
            className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-5 text-center transition ${
              draggingPdf
                ? "border-sky-600 bg-sky-50"
                : "border-slate-300 bg-slate-50/70 hover:border-sky-400 hover:bg-sky-50/40"
            }`}
          >
            <Upload className="h-6 w-6 text-sky-700" />
            <p className="mt-2 text-xs font-semibold text-slate-800">
              {uploadingPdf
                ? "Extrayendo texto y metadatos del PDF..."
                : "Arrastrá artículos .pdf aquí o hacé clic para elegir archivos"}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Procesamiento 100% local en tu navegador · Se formatea automáticamente en{" "}
              {CITATION_STYLE_LABELS[manuscript.citationStyle]}
            </p>
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void handlePdfFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </Card>

        <Card className="p-4 lg:col-span-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Search className="h-4 w-4 text-sky-700" />
              Alta rápida por DOI / PMID o archivo .bib / .ris
            </h3>
            <form onSubmit={handleLookupDoiPmid} className="mt-2.5 flex gap-2">
              <Input
                placeholder="Ej. 10.1056/NEJMoa... o PMID 34567890"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                className="text-xs font-mono"
              />
              <Button type="submit" size="sm" disabled={lookingUp || !lookupInput.trim()}>
                {lookingUp ? "Buscando..." : "Buscar"}
              </Button>
            </form>
            <p className="mt-1 text-[11px] text-slate-500">
              Consulta metadatos oficiales en Crossref (DOI) y PubMed E-utilities (PMID).
            </p>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => bibInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Importar .bib / .ris
            </Button>
            <input
              ref={bibInputRef}
              type="file"
              accept=".bib,.ris,text/plain"
              className="hidden"
              onChange={handleImportBibOrRis}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openNewManualModal}
            >
              <Plus className="h-3.5 w-3.5" />
              Alta manual
            </Button>
          </div>
        </Card>
      </div>

      {/* Asistente contextual sobre los PDFs cargados */}
      {pdfReferences.length > 0 && (
        <Card className="border-indigo-200 bg-indigo-50/30 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Asistente Contextual sobre PDFs Cargados ({pdfReferences.length})
              </h3>
              <p className="mt-0.5 text-xs text-indigo-900/80">
                Seleccioná uno o más artículos PDF para extraer datos reales (tamaño
                muestral, tasas de respuesta, supervivencia, conclusiones) con trazabilidad
                exacta de qué PDF proviene cada cifra.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {pdfReferences.map((r) => {
              const checked = selectedPdfIds.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() =>
                    setSelectedPdfIds((prev) =>
                      prev.includes(r.id)
                        ? prev.filter((id) => id !== r.id)
                        : [...prev, r.id]
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer transition ${
                    checked
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-indigo-200 bg-white text-indigo-900 hover:bg-indigo-100"
                  }`}
                >
                  <FileText className="h-3 w-3" />
                  <span className="max-w-[220px] truncate">
                    {r.pdfFilename || r.title}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={pdfQuestion}
              onChange={(e) => setPdfQuestion(e.target.value)}
              placeholder="¿Qué datos querés extraer de los PDFs seleccionados?"
              className="text-xs bg-white"
            />
            <Button
              type="button"
              size="sm"
              onClick={handleAnalyzeSelectedPdfs}
              disabled={analyzingPdfs}
              className="shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {analyzingPdfs ? "Analizando PDFs..." : "Extraer datos citables"}
            </Button>
          </div>

          {pdfAnalysisResult && (
            <div className="rounded-lg border border-indigo-200 bg-white p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  Síntesis extraída con atribución de fuente PDF
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    onInsertExtractedText(pdfAnalysisResult.suggestedText);
                    onNotify("Síntesis con citas vinculadas enviada a la sección activa.", "success");
                  }}
                >
                  <Quote className="h-3 w-3" />
                  Insertar en sección activa
                </Button>
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {pdfAnalysisResult.suggestedText}
              </p>
              {pdfAnalysisResult.sourcesUsed.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                  {pdfAnalysisResult.sourcesUsed.map((s) => (
                    <Badge key={s.referenceId} variant="purple">
                      Fuente: {s.pdfFilename || s.label}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Lista bibliográfica formateada en vivo según Vancouver / APA / AMA */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookMarked className="h-4 w-4 text-sky-700" />
              Biblioteca del Proyecto ({references.length} referencias)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Formateada dinámicamente en{" "}
              <strong>{CITATION_STYLE_LABELS[manuscript.citationStyle]}</strong> ·{" "}
              {citationCtx.citedCount} citada(s) en el manuscrito.
            </p>
          </div>
          {manuscript.citationStyle === "apa" && (
            <Badge variant="blue">Orden alfabético · Sangría francesa</Badge>
          )}
        </div>

        {citationCtx.bibliography.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Todavía no hay referencias en este manuscrito. Subí un PDF, buscá por DOI/PMID o
            usá la pestaña <strong>Recomendador Científico</strong> para agregar artículos reales.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {citationCtx.bibliography.map((entry) => {
              const ref = entry.reference;
              return (
                <div
                  key={ref.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={entry.citedInManuscript ? "green" : "slate"}>
                        {entry.citedInManuscript ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            Citada {entry.inTextPreview}
                          </>
                        ) : (
                          `En biblioteca (${entry.inTextPreview})`
                        )}
                      </Badge>
                      {ref.pdfFilename && (
                        <Badge variant="purple">
                          <FileText className="h-3 w-3" />
                          PDF: {ref.pdfFilename}
                        </Badge>
                      )}
                      {ref.pertinenceTag && (
                        <Badge variant="blue">{ref.pertinenceTag}</Badge>
                      )}
                      {ref.doi && (
                        <a
                          href={`https://doi.org/${ref.doi}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] font-mono text-sky-700 hover:underline"
                        >
                          DOI <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {ref.pmid && (
                        <a
                          href={`https://pubmed.ncbi.nlm.nih.gov/${ref.pmid}/`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] font-mono text-sky-700 hover:underline"
                        >
                          PMID:{ref.pmid} <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>

                    <p
                      className={`text-xs leading-relaxed text-slate-800 ${
                        manuscript.citationStyle === "apa" ? "pl-6 -indent-6" : ""
                      }`}
                    >
                      {entry.formattedCitation}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => onInsertCitation(ref.id)}
                      title="Insertar esta cita en el editor de la sección activa"
                    >
                      <Quote className="h-3 w-3 text-sky-700" />
                      Citar
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => openEditModal(ref)}
                      title="Editar metadatos"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => void handleDeleteReference(ref)}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      title="Eliminar referencia"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Modal edición / alta manual de referencia */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={formState.id ? "Editar metadatos bibliográficos" : "Nueva referencia manual"}
        subtitle="Ajustá los campos si el PDF tenía metadatos incompletos; el formato Vancouver/APA/AMA se actualiza automáticamente."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveManualRef} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Título del artículo *
            </label>
            <Input
              required
              value={formState.title}
              onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Autores (separados por punto y coma, ej. Pérez, Juan; Gómez, María)
            </label>
            <Input
              value={formState.authorsText}
              onChange={(e) =>
                setFormState((p) => ({ ...p, authorsText: e.target.value }))
              }
              placeholder="Apellido, Nombre; Apellido2, Nombre2"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Revista (nombre completo)
              </label>
              <Input
                value={formState.journal}
                onChange={(e) => setFormState((p) => ({ ...p, journal: e.target.value }))}
                placeholder="Ej. Journal of Clinical Oncology"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Abreviatura NLM / Index Medicus (opcional)
              </label>
              <Input
                value={formState.journalAbbrev}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, journalAbbrev: e.target.value }))
                }
                placeholder="Ej. J Clin Oncol"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Año</label>
              <Input
                value={formState.year}
                onChange={(e) => setFormState((p) => ({ ...p, year: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Volumen
              </label>
              <Input
                value={formState.volume}
                onChange={(e) => setFormState((p) => ({ ...p, volume: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Número
              </label>
              <Input
                value={formState.issue}
                onChange={(e) => setFormState((p) => ({ ...p, issue: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Páginas
              </label>
              <Input
                value={formState.pages}
                onChange={(e) => setFormState((p) => ({ ...p, pages: e.target.value }))}
                placeholder="123-130"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">DOI</label>
              <Input
                value={formState.doi}
                onChange={(e) => setFormState((p) => ({ ...p, doi: e.target.value }))}
                placeholder="10.1200/JCO...."
                className="font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">PMID</label>
              <Input
                value={formState.pmid}
                onChange={(e) => setFormState((p) => ({ ...p, pmid: e.target.value }))}
                placeholder="34567890"
                className="font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Resumen / notas clave del artículo (opcional)
            </label>
            <Textarea
              rows={3}
              value={formState.abstractText}
              onChange={(e) =>
                setFormState((p) => ({ ...p, abstractText: e.target.value }))
              }
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">Guardar referencia</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
