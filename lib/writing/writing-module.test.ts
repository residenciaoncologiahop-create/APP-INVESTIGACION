import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mammoth from "mammoth";
import {
  abbreviateJournalNLM,
  buildManuscriptCitationContext,
  explainStyleTransition,
  extractInteractivePlaceholders,
  formatSingleReference,
  renderTextWithCitations,
} from "./citation-engine";
import { buildBooleanSearchStrategy } from "./literature-service";
import {
  buildManuscriptDocxBytes,
  buildManuscriptMarkdown,
} from "./manuscript-exporters";
import {
  extractReferenceMetadataFromPdfText,
  parseBibTeX,
  parseRIS,
} from "./reference-parsers";
import {
  auditScientificToneAndCausality,
  runLocalPedagogicalTutor,
  sanitizeHallucinatedCitations,
} from "./tutor-service";
import type { ManuscriptProject, ManuscriptReference } from "./types";

const NOW = "2026-11-30T12:00:00.000Z";

function makeRef(partial: Partial<ManuscriptReference> & { id: string; title: string }): ManuscriptReference {
  return {
    studyId: "study-1",
    manuscriptId: "ms-1",
    authors: [{ family: "Reck", given: "Martin" }],
    journal: "Journal of Clinical Oncology",
    year: "2021",
    volume: "39",
    issue: "21",
    pages: "2339-2349",
    doi: "10.1200/JCO.21.00174",
    sourceType: "manual",
    createdAt: NOW,
    updatedAt: NOW,
    ...partial,
  };
}

function makeManuscript(partial: Partial<ManuscriptProject> = {}): ManuscriptProject {
  return {
    id: "ms-1",
    studyId: "study-1",
    title: "Supervivencia en cáncer de pulmón avanzado: estudio de cohorte retrospectiva",
    studyDesign: "strobe",
    citationStyle: "vancouver",
    vancouverMarkerStyle: "brackets",
    explanationLevel: "fundamental",
    language: "es",
    keywordsDeCS: ["Neoplasias Pulmonares"],
    keywordsMeSH: ["Lung Neoplasms"],
    structuredAbstract: {
      background: "El cáncer de pulmón tiene alta mortalidad.",
      methods: "Cohorte retrospectiva.",
      results: "N=84 pacientes.",
      conclusions: "Datos locales útiles.",
    },
    sections: {
      title_abstract: { key: "title_abstract", content: "", socraticAnswers: {}, userDraftForReview: "", tutorHistory: [], updatedAt: NOW },
      introduction: {
        key: "introduction",
        content: "El cáncer de pulmón es frecuente [@ref:r2]. Los ensayos pivotales mostraron beneficio [@ref:r1].",
        socraticAnswers: {},
        userDraftForReview: "",
        tutorHistory: [],
        updatedAt: NOW,
      },
      methods: { key: "methods", content: "Estudio retrospectivo unicéntrico.", socraticAnswers: {}, userDraftForReview: "", tutorHistory: [], updatedAt: NOW },
      results: { key: "results", content: "Se analizaron 84 pacientes.", socraticAnswers: {}, userDraftForReview: "", tutorHistory: [], updatedAt: NOW },
      discussion: { key: "discussion", content: "Nuestros hallazgos concuerdan con la literatura [@ref:r1,r2].", socraticAnswers: {}, userDraftForReview: "", tutorHistory: [], updatedAt: NOW },
    },
    checklist: {},
    createdAt: NOW,
    updatedAt: NOW,
    ...partial,
  };
}

describe("Citation Engine (Vancouver, APA 7th, AMA 11th)", () => {
  const refA = makeRef({
    id: "r1",
    title: "Global Cancer Statistics 2022",
    authors: [
      { family: "Bray", given: "Freddie" },
      { family: "Laversanne", given: "Mathieu" },
      { family: "Sung", given: "Hyuna" },
      { family: "Ferlay", given: "Jacques" },
      { family: "Siegel", given: "Rebecca L" },
      { family: "Soerjomataram", given: "Isabelle" },
      { family: "Jemal", given: "Ahmedin" },
    ],
    journal: "CA: A Cancer Journal for Clinicians",
    year: "2024",
    volume: "74",
    issue: "3",
    pages: "229-263",
    doi: "10.3322/caac.21834",
  });

  const refB = makeRef({
    id: "r2",
    title: "Five-Year Outcomes With Pembrolizumab",
    authors: [
      { family: "Reck", given: "Martin" },
      { family: "Rodríguez-Abreu", given: "Delvys" },
    ],
    journal: "Journal of Clinical Oncology",
    year: "2021",
  });

  it("orders Vancouver citations strictly by appearance and formats ICMJE 6-author rule", () => {
    const ms = makeManuscript({ citationStyle: "vancouver", vancouverMarkerStyle: "brackets" });
    const ctx = buildManuscriptCitationContext(ms, [refA, refB]);

    // r2 aparece primero en la Introducción, por lo tanto r2 = 1 y r1 = 2
    assert.equal(ctx.orderMap.get("r2"), 1);
    assert.equal(ctx.orderMap.get("r1"), 2);

    const renderedIntro = renderTextWithCitations(ms.sections.introduction.content, ctx);
    assert.equal(
      renderedIntro,
      "El cáncer de pulmón es frecuente [1]. Los ensayos pivotales mostraron beneficio [2]."
    );

    const vancouver7Authors = formatSingleReference(refA, "vancouver", 2);
    assert.match(vancouver7Authors, /Soerjomataram I, et al\./);
    assert.match(vancouver7Authors, /CA Cancer J Clin/);
  });

  it("converts dynamically to APA 7th with alphabetical order and author-date in-text citations", () => {
    const ms = makeManuscript({ citationStyle: "apa" });
    const ctx = buildManuscriptCitationContext(ms, [refB, refA]);

    // En APA Bray (r1) va antes que Reck (r2) alfabéticamente
    assert.equal(ctx.bibliography[0].reference.id, "r1");
    assert.equal(ctx.bibliography[1].reference.id, "r2");

    const renderedIntro = renderTextWithCitations(ms.sections.introduction.content, ctx);
    assert.equal(
      renderedIntro,
      "El cáncer de pulmón es frecuente (Reck & Rodríguez-Abreu, 2021). Los ensayos pivotales mostraron beneficio (Bray et al., 2024)."
    );

    const transition = explainStyleTransition("vancouver", "apa");
    assert.match(transition.title, /APA/);
    assert.ok(transition.changes.length >= 3);
  });

  it("formats AMA 11th superscripts outside punctuation and applies 3-author rule for >6 authors", () => {
    const ms = makeManuscript({ citationStyle: "ama" });
    const ctx = buildManuscriptCitationContext(ms, [refA, refB]);

    const renderedIntro = renderTextWithCitations(ms.sections.introduction.content, ctx);
    assert.equal(
      renderedIntro,
      "El cáncer de pulmón es frecuente.¹ Los ensayos pivotales mostraron beneficio.²"
    );

    const ama7Authors = formatSingleReference(refA, "ama", 2);
    // AMA lista 3 autores + et al cuando hay > 6
    assert.match(ama7Authors, /^2\. Bray F, Laversanne M, Sung H, et al\./);
    assert.equal(abbreviateJournalNLM("JAMA Oncology"), "JAMA Oncol");
  });

  it("extracts interactive [TU DATO AQUÍ] placeholders cleanly", () => {
    const parsed = extractInteractivePlaceholders(
      "Se incluyeron [TU DATO AQUÍ: N total — define el denominador] en [TU DATO AQUÍ: período de reclutamiento — ítem 5 STROBE]."
    );
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].missingItem, "N total");
    assert.match(parsed[0].whyImportant, /denominador/);
  });
});

describe("Reference Parsers (BibTeX, RIS, PDF metadata)", () => {
  it("parses BibTeX entries accurately", () => {
    const bib = `@article{reck2021,
      title = {Five-Year Outcomes With Pembrolizumab},
      author = {Reck, Martin and Rodriguez-Abreu, Delvys},
      journal = {Journal of Clinical Oncology},
      year = {2021},
      volume = {39},
      number = {21},
      pages = {2339--2349},
      doi = {10.1200/JCO.21.00174}
    }`;
    const parsed = parseBibTeX(bib);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].title, "Five-Year Outcomes With Pembrolizumab");
    assert.equal(parsed[0].authors.length, 2);
    assert.equal(parsed[0].pages, "2339-2349");
    assert.equal(parsed[0].doi, "10.1200/JCO.21.00174");
  });

  it("parses RIS entries accurately", () => {
    const ris = `TY  - JOUR
TI  - Real-world immunotherapy outcomes in NSCLC
AU  - Pérez, Juan
AU  - Gómez, María
JF  - Lancet Oncology
PY  - 2024
VL  - 25
IS  - 4
SP  - 410
EP  - 422
DO  - 10.1016/S1470-2045(24)00001-2
ER  - `;
    const parsed = parseRIS(ris);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].authors.length, 2);
    assert.equal(parsed[0].pages, "410-422");
    assert.equal(parsed[0].year, "2024");
  });

  it("extracts DOI, PMID, title and abstract from raw PDF text", () => {
    const text = `Original Article
Real-world survival of stage IV lung adenocarcinoma treated with immunotherapy
Pérez J, Gómez M, Silva R
J Clin Oncol 2023;41(12):1500-1510
DOI: 10.1200/JCO.23.00011 PMID: 37123456
Abstract
We evaluated 120 patients with stage IV lung adenocarcinoma and observed a median overall survival of 15.4 months in real-world clinical practice.
Introduction
Lung cancer remains a leading cause of mortality.`;
    const meta = extractReferenceMetadataFromPdfText(text, "paper.pdf");
    assert.equal(meta.doi, "10.1200/JCO.23.00011");
    assert.equal(meta.pmid, "37123456");
    assert.equal(meta.volume, "41");
    assert.equal(meta.pages, "1500-1510");
    assert.match(meta.abstractText || "", /120 patients/);
  });
});

describe("Literature Strategy & Anti-Hallucination Pedagogical Guardrails", () => {
  it("builds MeSH/DeCS Boolean search query adapted to section", () => {
    const strategy = buildBooleanSearchStrategy({
      topic: "Supervivencia en cáncer de pulmón tratado con inmunoterapia",
      sectionKey: "discussion",
      studyDesign: "strobe",
    });
    assert.match(strategy.booleanQuery, /"Lung Neoplasms"\[MeSH\]/);
    assert.match(strategy.booleanQuery, /"Immunotherapy"\[MeSH\]/);
    assert.match(strategy.booleanQuery, /cohort studies/i);
    assert.ok(strategy.decsTermsSuggested.includes("Neoplasias Pulmonares"));
  });

  it("strips hallucinated reference IDs not present in project library", () => {
    const allowed = new Set(["real-1"]);
    const res = sanitizeHallucinatedCitations(
      "Dato real [@ref:real-1]. Dato inventado [@ref:fake-999].",
      allowed
    );
    assert.equal(res.strippedCount, 1);
    assert.match(res.sanitized, /\[@ref:real-1\]/);
    assert.doesNotMatch(res.sanitized, /fake-999/);
    assert.match(res.sanitized, /\[CITA REQUERIDA:/);
  });

  it("detects subjective adjectives and causal overstatement in observational drafts", () => {
    const diffs = auditScientificToneAndCausality(
      "El tratamiento demostró eficacia con una respuesta excelente y un cambio dramático.",
      "strobe"
    );
    assert.ok(diffs.some((d) => d.category === "causalidad"));
    assert.ok(diffs.some((d) => d.category === "tono_subjetivo"));
  });

  it("produces 2 alternatives, placeholders, and PDF attribution in local Tutor mode", () => {
    const res = runLocalPedagogicalTutor({
      mode: "pdf_extract",
      manuscriptTitle: "Cohorte de cáncer de pulmón",
      studyDesign: "strobe",
      sectionKey: "discussion",
      citationStyle: "vancouver",
      explanationLevel: "avanzado",
      language: "es",
      socraticAnswers: {},
      allowedReferences: [
        {
          id: "pdf-1",
          label: "Reck (2021)",
          title: "KEYNOTE-024 5-year outcomes",
          authorsSummary: "Reck et al.",
          journal: "J Clin Oncol",
          year: "2021",
          pdfFilename: "keynote024.pdf",
          textExcerpt:
            "A total of 305 patients were randomized. Median overall survival was 26.3 months with pembrolizumab. Response rate was 46.1%.",
        },
      ],
    });
    assert.equal(res.alternatives.length, 2);
    assert.equal(res.sourcesUsed[0]?.pdfFilename, "keynote024.pdf");
    assert.match(res.suggestedText, /\[@ref:pdf-1\]/);
    assert.match(res.suggestedText, /305/);
  });
});

describe("Academic DOCX & Markdown Exporters", () => {
  it("generates a valid OOXML .docx readable by mammoth with formatted citations and tutor guide", async () => {
    const ref1 = makeRef({ id: "r1", title: "Study One", year: "2024" });
    const ref2 = makeRef({
      id: "r2",
      title: "Study Two",
      authors: [{ family: "Alvarez", given: "Ana" }],
      year: "2023",
    });
    const ms = makeManuscript({ citationStyle: "apa" });

    const cleanBytes = buildManuscriptDocxBytes(ms, [ref1, ref2], {
      fontFamily: "Times New Roman",
      includeTutorNotes: false,
    });
    const extracted = await mammoth.extractRawText({
      buffer: Buffer.from(cleanBytes),
    });

    assert.match(extracted.value, /Supervivencia en cáncer de pulmón avanzado/);
    assert.match(extracted.value, /\(Alvarez, 2023\)/);
    assert.match(extracted.value, /REFERENCIAS BIBLIOGRÁFICAS/);
    assert.doesNotMatch(extracted.value, /ANEXO PEDAGÓGICO/);

    const guideBytes = buildManuscriptDocxBytes(ms, [ref1, ref2], {
      fontFamily: "Arial",
      includeTutorNotes: true,
    });
    const guideText = await mammoth.extractRawText({
      buffer: Buffer.from(guideBytes),
    });
    assert.match(guideText.value, /ANEXO PEDAGÓGICO/);
    assert.match(guideText.value, /Checklist STROBE/);

    const md = buildManuscriptMarkdown(ms, [ref1, ref2], true);
    assert.match(md, /# Supervivencia en cáncer de pulmón avanzado/);
    assert.match(md, /Anexo Pedagógico/);
  });
});
