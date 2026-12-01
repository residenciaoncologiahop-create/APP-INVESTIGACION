"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileDown,
  Globe,
  PlusCircle,
  Search,
  Sparkles,
} from "lucide-react";
import { db, generateId } from "@/lib/db";
import { SECTION_BLUEPRINTS } from "@/lib/writing/equator-guides";
import type {
  LiteratureSearchResponse,
  ManuscriptProject,
  ManuscriptReference,
  ManuscriptSectionKey,
  RecommendedArticle,
} from "@/lib/writing/types";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface LiteratureRecommenderPanelProps {
  manuscript: ManuscriptProject;
  activeSection: ManuscriptSectionKey;
  existingReferences: ManuscriptReference[];
  initialSearchTerm?: string;
  onNotify: (msg: string, tone?: "info" | "success" | "error") => void;
}

export function LiteratureRecommenderPanel({
  manuscript,
  activeSection,
  existingReferences,
  initialSearchTerm,
  onNotify,
}: LiteratureRecommenderPanelProps) {
  const [customQuery, setCustomQuery] = useState(initialSearchTerm || "");
  const [searching, setSearching] = useState(false);
  const [response, setResponse] = useState<LiteratureSearchResponse | null>(null);
  const [copiedQuery, setCopiedQuery] = useState(false);

  const sectionLabel = SECTION_BLUEPRINTS[activeSection].shortLabel;

  function isAlreadySaved(article: RecommendedArticle): boolean {
    return existingReferences.some(
      (r) =>
        (article.doi && r.doi && r.doi.toLowerCase() === article.doi.toLowerCase()) ||
        (article.pmid && r.pmid && r.pmid === article.pmid) ||
        r.title.toLowerCase().trim() === article.title.toLowerCase().trim()
    );
  }

  async function runSearch(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const topic = manuscript.title.trim();
    const keywords = [...manuscript.keywordsMeSH, ...manuscript.keywordsDeCS];

    if (!topic && !customQuery.trim() && keywords.length === 0) {
      onNotify(
        "Ingresá un término clínico o completá el título del manuscrito antes de buscar literatura.",
        "error"
      );
      return;
    }

    setSearching(true);
    try {
      const res = await fetch("/api/writing/literature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "recommend",
          topic,
          keywords,
          sectionKey: activeSection,
          studyDesign: manuscript.studyDesign,
          customQuery: customQuery.trim() || undefined,
        }),
      });
      const data = (await res.json()) as LiteratureSearchResponse & { error?: string };
      if (!res.ok) {
        onNotify(data.error || "No se pudo completar la búsqueda bibliográfica.", "error");
        return;
      }
      setResponse(data);
      if (data.results.length === 0) {
        onNotify(
          "No se encontraron resultados con esa combinación. Probá términos más amplios en inglés/MeSH.",
          "info"
        );
      } else {
        onNotify(
          `Se encontraron ${data.results.length} artículos verificados en PubMed, OpenAlex y Crossref.`,
          "success"
        );
      }
    } catch {
      onNotify("No se pudo conectar con las APIs académicas en este momento.", "error");
    } finally {
      setSearching(false);
    }
  }

  async function handleSaveArticle(art: RecommendedArticle) {
    if (isAlreadySaved(art)) {
      onNotify("Este artículo ya está en la biblioteca del proyecto.", "info");
      return;
    }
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
      url: art.openAccessPdfUrl || art.url,
      abstractText: art.abstractSnippet,
      sourceType: art.source,
      pertinenceTag: art.pertinenceTag,
      createdAt: now,
      updatedAt: now,
    });
    onNotify("Artículo guardado en la biblioteca del proyecto y listo para citar.", "success");
  }

  function handleCopyBoolean() {
    if (!response?.booleanQuery) return;
    void navigator.clipboard.writeText(response.booleanQuery);
    setCopiedQuery(true);
    setTimeout(() => setCopiedQuery(false), 2000);
    onNotify("Ecuación booleana copiada al portapapeles para replicar en PubMed.", "info");
  }

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Globe className="h-4 w-4 text-sky-700" />
              Recomendador Inteligente de Bibliografía Real (PubMed · OpenAlex · Crossref)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Todas las recomendaciones provienen de <strong>APIs académicas abiertas reales</strong>{" "}
              (cero citas inventadas). La búsqueda se adapta automáticamente al título,
              palabras clave y sección activa (<strong>{sectionLabel}</strong>).
            </p>
          </div>
          <Badge variant="green">100% fuentes verificadas</Badge>
        </div>

        <form onSubmit={runSearch} className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            placeholder={`Términos o ecuación booleana opcional (si lo dejás vacío usa el título y contexto de ${sectionLabel})...`}
            className="text-xs"
          />
          <Button type="submit" size="sm" disabled={searching} className="shrink-0">
            <Search className="h-3.5 w-3.5" />
            {searching ? "Consultando APIs..." : `Recomendar para ${sectionLabel}`}
          </Button>
        </form>
      </Card>

      {/* Bloque pedagógico: Ecuación booleana construida */}
      {response && (
        <Card className="border-sky-200 bg-sky-50/40 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-950">
              <Sparkles className="h-4 w-4 text-sky-700" />
              Ecuación de Búsqueda Booleana (Aprendé a replicarla en PubMed / LILACS)
            </div>
            <Button type="button" size="xs" variant="outline" onClick={handleCopyBoolean}>
              {copiedQuery ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              {copiedQuery ? "Copiada" : "Copiar ecuación"}
            </Button>
          </div>

          <pre className="overflow-x-auto rounded-md border border-sky-200 bg-white px-3 py-2 font-mono text-xs text-slate-800">
            {response.booleanQuery}
          </pre>

          <p className="text-xs leading-relaxed text-sky-900/90">
            {response.queryExplanation}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {response.meshTermsUsed.map((term) => (
              <Badge key={`mesh-${term}`} variant="blue">
                MeSH: {term}
              </Badge>
            ))}
            {response.decsTermsSuggested.map((term) => (
              <Badge key={`decs-${term}`} variant="purple">
                DeCS: {term}
              </Badge>
            ))}
          </div>

          {response.warnings && response.warnings.length > 0 && (
            <p className="text-[11px] text-amber-800">
              Aviso de red: {response.warnings.join(" · ")}
            </p>
          )}
        </Card>
      )}

      {/* Resultados recomendados */}
      {response && response.results.length > 0 && (
        <div className="space-y-3">
          {response.results.map((art) => {
            const saved = isAlreadySaved(art);
            const authorSummary =
              art.authors.length === 0
                ? "Autores no especificados"
                : art.authors.length <= 3
                  ? art.authors.map((a) => a.family).join(", ")
                  : `${art.authors[0].family} et al.`;

            return (
              <Card key={art.externalId} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="blue">{art.pertinenceTag}</Badge>
                      <Badge variant="slate">{art.source.toUpperCase()}</Badge>
                      {art.year && <Badge variant="slate">{art.year}</Badge>}
                      {typeof art.citationCount === "number" && art.citationCount > 0 && (
                        <Badge variant="amber">{art.citationCount} citas</Badge>
                      )}
                    </div>

                    <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                      {art.title}
                    </h4>

                    <p className="text-xs text-slate-600">
                      {authorSummary} ·{" "}
                      <span className="italic">{art.journal || "Revista indexada"}</span>
                      {art.volume ? ` ${art.volume}` : ""}
                      {art.pages ? `:${art.pages}` : ""}
                    </p>

                    <p className="rounded bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 border border-slate-100">
                      <strong>¿Por qué es pertinente?</strong> {art.pertinenceReason}
                    </p>

                    {art.abstractSnippet && (
                      <p className="text-[11px] leading-relaxed text-slate-500 line-clamp-3">
                        {art.abstractSnippet}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                      {art.url && (
                        <a
                          href={art.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline"
                        >
                          Ver en {art.source === "pubmed" ? "PubMed" : "Editorial"}{" "}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {art.openAccessPdfUrl && (
                        <a
                          href={art.openAccessPdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
                        >
                          <FileDown className="h-3 w-3" />
                          PDF Acceso Abierto
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant={saved ? "outline" : "primary"}
                      disabled={saved}
                      onClick={() => void handleSaveArticle(art)}
                    >
                      {saved ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          En biblioteca
                        </>
                      ) : (
                        <>
                          <PlusCircle className="h-3.5 w-3.5" />
                          Guardar en proyecto
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
