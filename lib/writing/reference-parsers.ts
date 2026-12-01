import { parseAuthorsString } from "./citation-engine";
import type { ReferenceAuthor } from "./types";

export interface ExtractedReferenceCandidate {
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
}

const DOI_REGEX = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)\b/;
const PMID_REGEX = /\bPMID\s*[:#]?\s*(\d{6,9})\b/i;

function cleanDoi(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/[.,;)\]]+$/, "");
}

/**
 * Extrae metadatos bibliográficos heurísticos desde el texto de un PDF científico
 * y el diccionario info del PDF (si está disponible).
 */
export function extractReferenceMetadataFromPdfText(
  rawText: string,
  filename: string,
  pdfInfo?: { Title?: string; Author?: string; Subject?: string }
): ExtractedReferenceCandidate {
  const normalized = (rawText || "").replace(/\r\n/g, "\n");
  const head = normalized.slice(0, 6000);
  const lines = head
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const doiMatch = normalized.match(DOI_REGEX);
  const doi = doiMatch ? cleanDoi(doiMatch[1]) : undefined;

  const pmidMatch = normalized.match(PMID_REGEX);
  const pmid = pmidMatch ? pmidMatch[1] : undefined;

  // Año: buscar entre 1950 y 2030 cerca del encabezado
  const yearMatches = head.match(/\b(19[5-9]\d|20[0-3]\d)\b/g) ?? [];
  const year = yearMatches[0] || String(new Date().getFullYear());

  // Título: priorizar pdfInfo.Title si es sustancial y no es un nombre de archivo genérico
  let title = "";
  if (
    pdfInfo?.Title &&
    pdfInfo.Title.trim().length >= 15 &&
    !/\.pdf$/i.test(pdfInfo.Title.trim()) &&
    !/^microsoft word/i.test(pdfInfo.Title.trim())
  ) {
    title = pdfInfo.Title.trim();
  } else {
    // Elegir la primera línea/bloque sustancial que no sea encabezado de revista/copyright/URL
    const candidateLines = lines.filter(
      (l) =>
        l.length >= 20 &&
        l.length <= 260 &&
        !/^(original article|review article|case report|research article|clinical trial|special article|doi:|http|www\.|©|copyright|issn|received|accepted|published|available online|vol\.|volume|page)/i.test(
          l
        )
    );
    title = candidateLines[0] || filename.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");
  }

  // Autores
  let authors: ReferenceAuthor[] = [];
  if (pdfInfo?.Author && pdfInfo.Author.trim().length >= 3) {
    authors = parseAuthorsString(pdfInfo.Author);
  } else {
    const titleIdx = lines.findIndex((l) => l.includes(title.slice(0, 25)));
    const authorCandidate =
      titleIdx >= 0
        ? lines.slice(titleIdx + 1, titleIdx + 5).find((l) => {
            const commaCount = (l.match(/,/g) || []).length;
            return (
              l.length >= 6 &&
              l.length <= 300 &&
              (commaCount >= 1 || /\band\b/i.test(l)) &&
              !/abstract|resumen|introduction|background|department|hospital|university|universidad|@|http/i.test(
                l
              )
            );
          })
        : undefined;
    if (authorCandidate) {
      const cleanedAuthorLine = authorCandidate
        .replace(/[\d*†‡§¶¹²³⁴⁵⁶⁷⁸⁹⁰]+/g, "")
        .replace(/\b(MD|PhD|MSc|MPH|Dr\.?)\b/gi, "")
        .replace(/\s+/g, " ")
        .trim();
      authors = parseAuthorsString(cleanedAuthorLine);
    }
  }

  // Revista + volumen/páginas
  let journal = "";
  let volume: string | undefined;
  let issue: string | undefined;
  let pages: string | undefined;

  const citationLineMatch = head.match(
    /([A-Z][A-Za-z\s.&-]{3,60})\s+(?:19|20)\d{2}\s*[;,]\s*(\d{1,4})(?:\((\d{1,4})\))?\s*[:;,]\s*(\d{1,5}\s*[-–]\s*\d{1,5}|e\d+)/
  );
  if (citationLineMatch) {
    journal = citationLineMatch[1].trim();
    volume = citationLineMatch[2];
    issue = citationLineMatch[3];
    pages = citationLineMatch[4].replace(/\s+/g, "");
  } else if (pdfInfo?.Subject && pdfInfo.Subject.trim().length > 3) {
    journal = pdfInfo.Subject.trim().slice(0, 120);
  } else {
    const knownJournalLine = lines.slice(0, 8).find((l) =>
      /(journal|lancet|jama|oncolog|medicin|cancer|annals|bmj|nature|revista|plos|frontiers|bmc)/i.test(
        l
      ) && l.length <= 100
    );
    journal = knownJournalLine || "Revista científica (verificar)";
  }

  // Abstract
  let abstractText: string | undefined;
  const absMatch = normalized.match(
    /(?:^|\n)\s*(?:abstract|resumen)\s*[:.]?\s*\n?([\s\S]{80,1800}?)(?:\n\s*(?:keywords?|palabras\s+clave|introduction|introducci[óo]n|1\.\s+introduction))/i
  );
  if (absMatch) {
    abstractText = absMatch[1].replace(/\s+/g, " ").trim();
  }

  return {
    title,
    authors,
    journal,
    year,
    volume,
    issue,
    pages,
    doi,
    pmid,
    abstractText,
  };
}

export interface ParsedScientificPdf {
  filename: string;
  fileSize: number;
  pageCount: number;
  extractedText: string;
  metadata: ExtractedReferenceCandidate;
  isLowTextPdf: boolean;
}

/**
 * Parsea un PDF científico en el navegador usando pdfjs-dist y extrae tanto su texto completo
 * como sus metadatos bibliográficos iniciales.
 */
export async function parseScientificPdfFile(file: File): Promise<ParsedScientificPdf> {
  const pdfjsLib = await import("pdfjs-dist");
  if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  let pdfInfo: { Title?: string; Author?: string; Subject?: string } | undefined;
  try {
    const meta = await pdf.getMetadata();
    const info = meta.info as Record<string, unknown> | undefined;
    if (info) {
      pdfInfo = {
        Title: typeof info.Title === "string" ? info.Title : undefined,
        Author: typeof info.Author === "string" ? info.Author : undefined,
        Subject: typeof info.Subject === "string" ? info.Subject : undefined,
      };
    }
  } catch {
    // Continuar solo con texto extraído
  }

  const pageTexts: string[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const lines: string[] = [];
    let lastY: number | null = null;
    let currentLine = "";

    for (const item of content.items) {
      if (!("str" in item)) continue;
      const textItem = item as { str: string; transform?: number[] };
      const y = textItem.transform ? Math.round(textItem.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = textItem.str;
      } else {
        currentLine += (currentLine && !currentLine.endsWith(" ") ? " " : "") + textItem.str;
      }
      lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    pageTexts.push(lines.join("\n"));
  }

  const extractedText = pageTexts.join("\n\n--- Página siguiente ---\n\n").trim();
  const isLowTextPdf = extractedText.replace(/\s+/g, "").length < 50;
  const metadata = extractReferenceMetadataFromPdfText(extractedText, file.name, pdfInfo);

  return {
    filename: file.name,
    fileSize: file.size,
    pageCount: pdf.numPages,
    extractedText,
    metadata,
    isLowTextPdf,
  };
}

function stripBibBraces(val: string): string {
  return val
    .trim()
    .replace(/^[{"']+|[}"',]+$/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parsea archivos BibTeX (.bib) con múltiples entradas.
 */
export function parseBibTeX(rawContent: string): ExtractedReferenceCandidate[] {
  const results: ExtractedReferenceCandidate[] = [];
  const content = (rawContent || "").trim();
  if (!content) return results;

  const entryStarts = [...content.matchAll(/@[a-zA-Z]+\s*[{(]/g)];
  for (let i = 0; i < entryStarts.length; i++) {
    const startIdx = entryStarts[i].index ?? 0;
    const endIdx =
      i + 1 < entryStarts.length
        ? (entryStarts[i + 1].index ?? content.length)
        : content.length;
    const block = content.slice(startIdx, endIdx);

    const fields: Record<string, string> = {};
    // Extraer pares key = {value} o key = "value" o key = 2024
    const fieldRegex = /([a-zA-Z0-9_-]+)\s*=\s*(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*"|\d+)/g;
    let m: RegExpExecArray | null;
    while ((m = fieldRegex.exec(block)) !== null) {
      fields[m[1].toLowerCase()] = stripBibBraces(m[2]);
    }

    if (!fields.title && !fields.author) continue;

    const authors = fields.author
      ? fields.author
          .split(/\s+and\s+/i)
          .map((a) => a.trim())
          .filter(Boolean)
          .flatMap((a) => parseAuthorsString(a))
      : [];

    results.push({
      title: fields.title || "Referencia sin título",
      authors,
      journal: fields.journal || fields.booktitle || fields.publisher || "",
      year: (fields.year || "").match(/\d{4}/)?.[0] || "",
      volume: fields.volume || undefined,
      issue: fields.number || undefined,
      pages: fields.pages ? fields.pages.replace(/--/g, "-") : undefined,
      doi: fields.doi ? cleanDoi(fields.doi) : undefined,
      pmid: fields.pmid || undefined,
      url: fields.url || undefined,
      abstractText: fields.abstract || undefined,
    });
  }

  return results;
}

/**
 * Parsea archivos RIS (.ris) estándar (PubMed, EndNote, Mendeley, Zotero).
 */
export function parseRIS(rawContent: string): ExtractedReferenceCandidate[] {
  const results: ExtractedReferenceCandidate[] = [];
  const lines = (rawContent || "").replace(/\r\n/g, "\n").split("\n");

  let current: {
    title: string;
    authors: ReferenceAuthor[];
    journal: string;
    journalAbbrev?: string;
    year: string;
    volume?: string;
    issue?: string;
    sp?: string;
    ep?: string;
    doi?: string;
    pmid?: string;
    url?: string;
    abstractText?: string;
  } | null = null;

  const flush = () => {
    if (!current) return;
    if (current.title || current.authors.length > 0) {
      const pages =
        current.sp && current.ep
          ? `${current.sp}-${current.ep}`
          : current.sp || undefined;
      results.push({
        title: current.title || "Referencia sin título",
        authors: current.authors,
        journal: current.journal || current.journalAbbrev || "",
        journalAbbrev: current.journalAbbrev,
        year: current.year,
        volume: current.volume,
        issue: current.issue,
        pages,
        doi: current.doi,
        pmid: current.pmid,
        url: current.url,
        abstractText: current.abstractText,
      });
    }
    current = null;
  };

  for (const line of lines) {
    const match = line.match(/^([A-Z0-9]{2})\s{1,4}-\s?(.*)$/);
    if (!match) continue;
    const tag = match[1];
    const value = match[2].trim();

    if (tag === "TY") {
      flush();
      current = { title: "", authors: [], journal: "", year: "" };
      continue;
    }
    if (tag === "ER") {
      flush();
      continue;
    }
    if (!current) {
      current = { title: "", authors: [], journal: "", year: "" };
    }

    switch (tag) {
      case "TI":
      case "T1":
        if (!current.title) current.title = value;
        break;
      case "AU":
      case "A1":
        current.authors.push(...parseAuthorsString(value));
        break;
      case "JF":
      case "T2":
        if (!current.journal) current.journal = value;
        break;
      case "JO":
      case "JA":
        current.journalAbbrev = value;
        if (!current.journal) current.journal = value;
        break;
      case "PY":
      case "Y1": {
        const y = value.match(/\d{4}/)?.[0];
        if (y) current.year = y;
        break;
      }
      case "VL":
        current.volume = value;
        break;
      case "IS":
        current.issue = value;
        break;
      case "SP":
        current.sp = value;
        break;
      case "EP":
        current.ep = value;
        break;
      case "DO":
        current.doi = cleanDoi(value);
        break;
      case "AN":
        if (/^\d{6,9}$/.test(value)) current.pmid = value;
        break;
      case "UR":
        if (!current.url) current.url = value;
        break;
      case "AB":
      case "N2":
        current.abstractText = current.abstractText
          ? `${current.abstractText} ${value}`
          : value;
        break;
      default:
        break;
    }
  }
  flush();

  return results;
}
