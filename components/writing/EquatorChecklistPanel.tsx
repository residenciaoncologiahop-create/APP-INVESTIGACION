"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  GraduationCap,
  MinusCircle,
} from "lucide-react";
import { EQUATOR_CHECKLISTS, SECTION_BLUEPRINTS } from "@/lib/writing/equator-guides";
import {
  STUDY_DESIGN_LABELS,
  type ChecklistItemStatus,
  type ManuscriptProject,
  type ManuscriptSectionKey,
} from "@/lib/writing/types";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";

interface EquatorChecklistPanelProps {
  manuscript: ManuscriptProject;
  onUpdateItem: (itemId: string, status: ChecklistItemStatus, note?: string) => void;
  onJumpToSection: (sectionKey: ManuscriptSectionKey) => void;
}

const STATUS_OPTIONS: Array<{ value: ChecklistItemStatus; label: string }> = [
  { value: "pending", label: "Pendiente" },
  { value: "in_progress", label: "En progreso" },
  { value: "completed", label: "Cumplido" },
  { value: "not_applicable", label: "No aplica" },
];

export function EquatorChecklistPanel({
  manuscript,
  onUpdateItem,
  onJumpToSection,
}: EquatorChecklistPanelProps) {
  const [sectionFilter, setSectionFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const items = useMemo(
    () => EQUATOR_CHECKLISTS[manuscript.studyDesign],
    [manuscript.studyDesign]
  );

  const stats = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    let na = 0;
    for (const item of items) {
      const st = manuscript.checklist[item.id]?.status ?? "pending";
      if (st === "completed") completed += 1;
      else if (st === "in_progress") inProgress += 1;
      else if (st === "not_applicable") na += 1;
    }
    const applicable = Math.max(1, items.length - na);
    const pct = Math.round((completed / applicable) * 100);
    return { total: items.length, completed, inProgress, na, pct };
  }, [items, manuscript.checklist]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (sectionFilter !== "all" && item.sectionKey !== sectionFilter) return false;
      const st = manuscript.checklist[item.id]?.status ?? "pending";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      return true;
    });
  }, [items, sectionFilter, statusFilter, manuscript.checklist]);

  const designInfo = STUDY_DESIGN_LABELS[manuscript.studyDesign];
  const isAdv = manuscript.explanationLevel === "avanzado";

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Checklist Interactivo {designInfo.guideline}
              </h3>
              <Badge variant="blue">{designInfo.name}</Badge>
              <Badge variant={isAdv ? "purple" : "green"}>
                <GraduationCap className="h-3 w-3" />
                Nivel {isAdv ? "Avanzado" : "Fundamental"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Cada ítem explica <strong>qué debe contener</strong> tu manuscrito y{" "}
              <strong>en qué sección ubicarlo</strong> según los estándares de la red EQUATOR.
            </p>
          </div>

          <div className="min-w-[200px] text-right">
            <div className="flex items-center justify-end gap-2 text-xs font-semibold text-slate-800">
              <span>Progreso normativo:</span>
              <span className="font-mono text-sky-700">
                {stats.completed}/{stats.total - stats.na} ({stats.pct}%)
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${Math.min(100, stats.pct)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <div className="w-48">
            <Select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="text-xs"
            >
              <option value="all">Todas las secciones</option>
              <option value="title_abstract">1. Título y Resumen</option>
              <option value="introduction">2. Introducción</option>
              <option value="methods">3. Métodos</option>
              <option value="results">4. Resultados</option>
              <option value="discussion">5. Discusión</option>
            </Select>
          </div>
          <div className="w-44">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs"
            >
              <option value="all">Todos los estados</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
          <span className="ml-auto text-[11px] text-slate-500">
            Mostrando {filteredItems.length} de {items.length} ítems
          </span>
        </div>
      </Card>

      <div className="space-y-2.5">
        {filteredItems.map((item) => {
          const entry = manuscript.checklist[item.id];
          const status: ChecklistItemStatus = entry?.status ?? "pending";
          const note = entry?.note ?? "";
          const sectionBp = SECTION_BLUEPRINTS[item.sectionKey];

          return (
            <Card
              key={item.id}
              className={`p-4 transition-colors ${
                status === "completed"
                  ? "border-emerald-200 bg-emerald-50/30"
                  : status === "in_progress"
                    ? "border-amber-200 bg-amber-50/20"
                    : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-6 items-center rounded bg-slate-900 px-2 font-mono text-[11px] font-bold text-white">
                      Ítem {item.number}
                    </span>
                    <h4 className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </h4>
                    <Badge variant="slate">Sección: {sectionBp.shortLabel}</Badge>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700">
                    {isAdv ? item.whatToIncludeAdvanced : item.whatToIncludeFundamental}
                  </p>

                  {item.exampleSnippet && (
                    <p className="rounded bg-slate-100 px-2.5 py-1.5 text-[11px] italic text-slate-600">
                      Ejemplo orientativo: «{item.exampleSnippet}»
                    </p>
                  )}

                  <div className="pt-1">
                    <Input
                      value={note}
                      onChange={(e) => onUpdateItem(item.id, status, e.target.value)}
                      placeholder="Nota personal o verificación rápida (ej. 'Incluido en párrafo 2 de Métodos')..."
                      className="text-xs py-1"
                    />
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <div className="flex items-center gap-1.5">
                    {status === "completed" && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    )}
                    {status === "in_progress" && (
                      <Clock className="h-4 w-4 text-amber-600" />
                    )}
                    {status === "pending" && (
                      <Circle className="h-4 w-4 text-slate-300" />
                    )}
                    {status === "not_applicable" && (
                      <MinusCircle className="h-4 w-4 text-slate-400" />
                    )}
                    <Select
                      value={status}
                      onChange={(e) =>
                        onUpdateItem(
                          item.id,
                          e.target.value as ChecklistItemStatus,
                          note
                        )
                      }
                      className="w-36 text-xs py-1"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => onJumpToSection(item.sectionKey)}
                  >
                    Ir a {sectionBp.shortLabel}
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
