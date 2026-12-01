"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  GitCompare,
  GraduationCap,
  HelpCircle,
  Languages,
  Plus,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import {
  extractInteractivePlaceholders,
  renderTextWithCitations,
  type ManuscriptCitationContext,
} from "@/lib/writing/citation-engine";
import {
  CITATION_STYLE_LABELS,
  type ExplanationLevel,
  type TutorInteractionRecord,
} from "@/lib/writing/types";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface PedagogicalTutorPanelProps {
  interaction: TutorInteractionRecord | null;
  currentSectionText: string;
  citationContext: ManuscriptCitationContext;
  explanationLevel: ExplanationLevel;
  onApplyText: (text: string, mode: "replace" | "append", alternativeId?: "A" | "B") => void;
  onResolvePlaceholder: (token: string, value: string) => void;
  onSearchLiteratureForClaim: (searchTerm: string) => void;
  onAddKeyword?: (kind: "decs" | "mesh", term: string) => void;
}

const CHANGE_CATEGORY_LABELS: Record<
  string,
  { label: string; variant: "amber" | "red" | "blue" | "purple" | "green" | "slate" }
> = {
  causalidad: { label: "Causalidad vs. Asociación", variant: "red" },
  tono_subjetivo: { label: "Tono Subjetivo", variant: "amber" },
  estructura: { label: "Estructura IMRyD", variant: "blue" },
  normativa: { label: "Normativa / EQUATOR", variant: "purple" },
  gramatica_en: { label: "Inglés Biomédico", variant: "green" },
  precision: { label: "Precisión Científica", variant: "slate" },
};

export function PedagogicalTutorPanel({
  interaction,
  currentSectionText,
  citationContext,
  explanationLevel,
  onApplyText,
  onResolvePlaceholder,
  onSearchLiteratureForClaim,
  onAddKeyword,
}: PedagogicalTutorPanelProps) {
  const [activeAltId, setActiveAltId] = useState<"A" | "B">("A");
  const [placeholderDrafts, setPlaceholderDrafts] = useState<Record<string, string>>({});

  // Detectar etiquetas [TU DATO AQUÍ: ...] presentes en el editor actual O en la sugerencia del tutor
  const activePlaceholders = extractInteractivePlaceholders(currentSectionText);

  if (!interaction) {
    return (
      <Card className="p-5 space-y-3 border-dashed border-slate-300 bg-slate-50/70">
        <div className="flex items-center gap-2 text-slate-800">
          <GraduationCap className="h-5 w-5 text-sky-700" />
          <h3 className="text-sm font-bold">
            Panel del Tutor: «¿Cómo y por qué se generó esto?»
          </h3>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          Este asistente aplica el método <strong>«aprender haciendo»</strong>: primero
          respondé las preguntas socráticas de la izquierda (o pegá un borrador propio) y
          solicitá ayuda al Tutor. Aquí aparecerán:
        </p>
        <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
          <li>
            <strong>2 alternativas de redacción</strong> explicando el matiz entre ambas para
            que vos decidas cuál adoptar.
          </li>
          <li>
            <strong>Desglose didáctico</strong>: lógica estructural, ítems EQUATOR y reglas
            de {CITATION_STYLE_LABELS[citationContext.style]} aplicadas.
          </li>
          <li>
            <strong>Comparativa Antes vs. Después</strong> cuando revises tu propio borrador
            (control de causalidad y tono académico).
          </li>
          <li>
            <strong>Etiquetas interactivas [TU DATO AQUÍ]</strong> para completar vacíos sin
            inventar datos jamás.
          </li>
        </ul>
      </Card>
    );
  }

  const activeAlt =
    interaction.alternatives.find((a) => a.id === activeAltId) ??
    interaction.alternatives[0];

  const renderedAltPreview = activeAlt
    ? renderTextWithCitations(activeAlt.text, citationContext)
    : renderTextWithCitations(interaction.suggestedText, citationContext);

  return (
    <div className="space-y-4">
      {/* 1. Puntos de decisión activa: 2 alternativas de redacción */}
      <Card className="p-4 space-y-3 border-sky-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-700" />
            <h3 className="text-sm font-bold text-slate-900">
              Punto de Decisión Activa: Elegí el matiz de redacción
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge variant={explanationLevel === "avanzado" ? "purple" : "green"}>
              Nivel {explanationLevel === "avanzado" ? "Avanzado" : "Fundamental"}
            </Badge>
            {interaction.isDemoMode && <Badge variant="amber">Tutor Local</Badge>}
          </div>
        </div>

        {/* Selector Opción A / Opción B */}
        {interaction.alternatives.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {interaction.alternatives.map((alt) => {
              const selected = alt.id === (activeAlt?.id ?? "A");
              return (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => setActiveAltId(alt.id)}
                  className={`rounded-lg border p-2.5 text-left transition cursor-pointer ${
                    selected
                      ? "border-sky-600 bg-sky-50/70 ring-1 ring-sky-600/30"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{alt.label}</span>
                    {selected && <CheckCircle2 className="h-3.5 w-3.5 text-sky-700 shrink-0" />}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-600">
                    {alt.nuanceExplanation}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* Vista previa con citas formateadas */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Vista previa ({CITATION_STYLE_LABELS[citationContext.style]})
            </span>
            <span className="font-mono">{interaction.modelUsed}</span>
          </div>
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
            {renderedAltPreview}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() =>
              onApplyText(
                activeAlt ? activeAlt.text : interaction.suggestedText,
                "replace",
                activeAlt?.id
              )
            }
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Aplicar Opción {activeAlt?.id ?? "A"} al editor
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              onApplyText(
                activeAlt ? activeAlt.text : interaction.suggestedText,
                "append",
                activeAlt?.id
              )
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Anexar al final de mi texto
          </Button>
        </div>
      </Card>

      {/* 2. Etiquetas interactivas [TU DATO AQUÍ: ...] */}
      {activePlaceholders.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40 p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-amber-700" />
            <h4 className="text-xs font-bold uppercase tracking-wide text-amber-950">
              Datos propios pendientes en tu texto ({activePlaceholders.length})
            </h4>
          </div>
          <p className="text-[11px] text-amber-900/90">
            El Tutor no inventa cifras ni criterios de tu estudio. Completá cada campo para
            reemplazar la etiqueta directamente en tu manuscrito:
          </p>
          <div className="space-y-2">
            {activePlaceholders.map((ph, idx) => {
              const key = `${ph.fullMatch}-${idx}`;
              const val = placeholderDrafts[key] ?? "";
              return (
                <div
                  key={key}
                  className="rounded-md border border-amber-200 bg-white p-2.5 space-y-1.5"
                >
                  <p className="text-xs font-semibold text-slate-900">
                    Falta: {ph.missingItem}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    <strong>Por qué es importante:</strong> {ph.whyImportant}
                  </p>
                  <div className="flex gap-2">
                    <Input
                      value={val}
                      onChange={(e) =>
                        setPlaceholderDrafts((p) => ({ ...p, [key]: e.target.value }))
                      }
                      placeholder="Escribí el dato real de tu estudio..."
                      className="text-xs py-1"
                    />
                    <Button
                      type="button"
                      size="xs"
                      disabled={!val.trim()}
                      onClick={() => {
                        onResolvePlaceholder(ph.fullMatch, val.trim());
                        setPlaceholderDrafts((p) => ({ ...p, [key]: "" }));
                      }}
                    >
                      Reemplazar
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* 3. Panel "Cómo y por qué se generó esto" (Desglose Didáctico) */}
      <Card className="p-4 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <GraduationCap className="h-4 w-4 text-sky-700" />
          <h3 className="text-sm font-bold text-slate-900">
            ¿Qué hicimos aquí y por qué? (Desglose Didáctico)
          </h3>
        </div>

        {/* Lógica estructural */}
        {interaction.structuralLogic.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <BookOpen className="h-3.5 w-3.5 text-sky-700" />
              1. Lógica estructural aplicada
            </h4>
            <ul className="space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 list-disc">
              {interaction.structuralLogic.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Reglas normativas / EQUATOR */}
        {interaction.normativeRulesApplied.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              2. Reglas normativas y guías cumplidas
            </h4>
            <ul className="space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 list-disc">
              {interaction.normativeRulesApplied.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Comparativa Antes vs. Después comentado */}
        {interaction.changesComparison.length > 0 && (
          <div className="space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <GitCompare className="h-3.5 w-3.5 text-indigo-600" />
              3. Comparativa de cambios (Antes vs. Después comentado)
            </h4>
            <div className="space-y-2">
              {interaction.changesComparison.map((chg, i) => {
                const cat = CHANGE_CATEGORY_LABELS[chg.category] ?? {
                  label: chg.category,
                  variant: "slate" as const,
                };
                return (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant={cat.variant}>{cat.label}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-800 line-through">
                        {chg.original}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-900">
                        {chg.revised}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      <strong>Razón científica:</strong> {chg.scientificReason}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Notas bilingües (inglés biomédico) */}
        {interaction.bilingualNotes && interaction.bilingualNotes.length > 0 && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
              <Languages className="h-3.5 w-3.5 text-indigo-600" />
              Ajustes gramaticales del inglés biomédico
            </h4>
            <ul className="space-y-1 pl-4 text-xs text-indigo-900 list-disc">
              {interaction.bilingualNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Fuentes / PDFs reales utilizados */}
        {interaction.sourcesUsed.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <FileText className="h-3.5 w-3.5 text-purple-600" />
              Fuentes verificadas de tu biblioteca citadas aquí
            </h4>
            <div className="space-y-1">
              {interaction.sourcesUsed.map((s) => (
                <div
                  key={s.referenceId}
                  className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700"
                >
                  <strong>{s.label}</strong>
                  {s.pdfFilename ? ` · PDF: ${s.pdfFilename}` : ""}
                  {s.extractedDatum ? ` — ${s.extractedDatum}` : ""}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Alertas [CITA REQUERIDA] */}
        {interaction.citationWarnings.length > 0 && (
          <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-rose-900">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
              Citas requeridas (Guardrail Cero Alucinación)
            </h4>
            <p className="text-[11px] text-rose-800">
              No se inventaron referencias para estas afirmaciones. Buscá artículos reales en
              PubMed/OpenAlex y agregalos a tu biblioteca:
            </p>
            <div className="space-y-1.5">
              {interaction.citationWarnings.map((w, i) => (
                <div
                  key={i}
                  className="flex flex-wrap items-center justify-between gap-2 rounded bg-white p-2 border border-rose-100"
                >
                  <span className="text-xs text-slate-800">{w.claim}</span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      onSearchLiteratureForClaim(
                        w.suggestedSearchTerms.join(" ") || w.claim
                      )
                    }
                  >
                    <Search className="h-3 w-3 text-sky-700" />
                    Buscar literatura real
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Descriptores DeCS / MeSH sugeridos */}
        {interaction.suggestedKeywords && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/30 p-3 space-y-2.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
              <Tag className="h-3.5 w-3.5 text-emerald-700" />
              Palabras clave indexadas sugeridas (DeCS / MeSH)
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  DeCS (Español / LILACS)
                </span>
                {interaction.suggestedKeywords.decs.map((k, i) => (
                  <div
                    key={i}
                    className="rounded border border-emerald-100 bg-white p-2 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-slate-900">{k.term}</strong>
                      {onAddKeyword && (
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => onAddKeyword("decs", k.term)}
                        >
                          <Plus className="h-3 w-3" /> Agregar
                        </Button>
                      )}
                    </div>
                    <p className="mt-0.5 text-slate-600">{k.rationale}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  MeSH (Inglés / PubMed)
                </span>
                {interaction.suggestedKeywords.mesh.map((k, i) => (
                  <div
                    key={i}
                    className="rounded border border-emerald-100 bg-white p-2 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-slate-900">{k.term}</strong>
                      {onAddKeyword && (
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => onAddKeyword("mesh", k.term)}
                        >
                          <Plus className="h-3 w-3" /> Agregar
                        </Button>
                      )}
                    </div>
                    <p className="mt-0.5 text-slate-600">{k.rationale}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
