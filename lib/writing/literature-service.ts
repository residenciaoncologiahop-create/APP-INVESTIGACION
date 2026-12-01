import { parseAuthorsString } from "./citation-engine";
import type {
  LiteratureSearchResponse,
  ManuscriptSectionKey,
  RecommendedArticle,
  ReferenceAuthor,
  StudyDesignTemplate,
} from "./types";

const REQUEST_TIMEOUT_MS = 10_000;
const USER_AGENT =
  "OncoDataExtract-ScientificTutor/1.0 (mailto:residenciaoncologiahop@example.org)";

interface TermMapping {
  patterns: RegExp[];
  mesh: string;
  decs: string;
}

const BILINGUAL_ONCO_MESH_DICT: TermMapping[] = [
  {
    patterns: [/pulm[oó]n|nsclc|lung|bronco/i],
    mesh: "Lung Neoplasms",
    decs: "Neoplasias Pulmonares",
  },
  {
    patterns: [/mama|breast|mamari/i],
    mesh: "Breast Neoplasms",
    decs: "Neoplasias de la Mama",
  },
  {
    patterns: [/colorrectal|colon|recto|colorectal/i],
    mesh: "Colorectal Neoplasms",
    decs: "Neoplasias Colorrectales",
  },
  {
    patterns: [/pr[oó]stata|prostate/i],
    mesh: "Prostatic Neoplasms",
    decs: "Neoplasias de la Próstata",
  },
  {
    patterns: [/melanoma/i],
    mesh: "Melanoma",
    decs: "Melanoma",
  },
  {
    patterns: [/g[aá]stric|est[oó]mago|stomach|gastric/i],
    mesh: "Stomach Neoplasms",
    decs: "Neoplasias Gástricas",
  },
  {
    patterns: [/p[aá]ncreas|pancrea/i],
    mesh: "Pancreatic Neoplasms",
    decs: "Neoplasias Pancreáticas",
  },
  {
    patterns: [/renal|ri[ñn][oó]n|kidney/i],
    mesh: "Carcinoma, Renal Cell",
    decs: "Carcinoma de Células Renales",
  },
  {
    patterns: [/linfoma|lymphoma/i],
    mesh: "Lymphoma",
    decs: "Linfoma",
  },
  {
    patterns: [/leucemia|leukemia/i],
    mesh: "Leukemia",
    decs: "Leucemia",
  },
  {
    patterns: [/neuroendocrin|tne|net\b/i],
    mesh: "Neuroendocrine Tumors",
    decs: "Tumores Neuroendocrinos",
  },
  {
    patterns: [/inmunoterap|checkpoint|pd-?l?1|pembrolizumab|nivolumab|immunotherap/i],
    mesh: "Immunotherapy",
    decs: "Inmunoterapia",
  },
  {
    patterns: [/quimioterap|chemotherap|platino|cisplatino|carboplatino/i],
    mesh: "Antineoplastic Combined Chemotherapy Protocols",
    decs: "Protocolos de Quimioterapia Combinada Antineoplásica",
  },
  {
    patterns: [/terapia\s+dirigida|targeted|egfr|alk|her2|brca|biomarcador|biomarker/i],
    mesh: "Molecular Targeted Therapy",
    decs: "Terapia Dirigida Molecular",
  },
  {
    patterns: [/radioterap|radiation/i],
    mesh: "Radiotherapy",
    decs: "Radioterapia",
  },
  {
    patterns: [/supervivencia|survival|kaplan|sobrevida/i],
    mesh: "Survival Analysis",
    decs: "Análisis de Supervivencia",
  },
  {
    patterns: [/toxicidad|advers|ctcae|safety|seguridad/i],
    mesh: "Drug-Related Side Effects and Adverse Reactions",
    decs: "Efectos Colaterales y Reacciones Adversas Relacionados con Medicamentos",
  },
  {
    patterns: [/retrospectiv|cohorte|cohort|vida\s+real|real[- ]world/i],
    mesh: "Retrospective Studies",
    decs: "Estudios Retrospectivos",
  },
  {
    patterns: [/ensayo\s+cl[ií]nico|randomized|aleatoriz/i],
    mesh: "Randomized Controlled Trial",
    decs: "Ensayo Clínico Controlado Aleatorio",
  },
  {
    patterns: [/revisi[oó]n\s+sistem[aá]tica|metaan[aá]lisis|meta-analysis/i],
    mesh: "Systematic Review",
    decs: "Revisión Sistemática",
  },
  {
    patterns: [/oncolog|c[aá]ncer|neoplas|tumor/i],
    mesh: "Neoplasms",
    decs: "Neoplasias",
  },
];

export function buildBooleanSearchStrategy(params: {
  topic: string;
  keywords?: string[];
  sectionKey?: ManuscriptSectionKey;
  studyDesign?: StudyDesignTemplate;
  customQuery?: string;
}): {
  booleanQuery: string;
  plainSearchQuery: string;
  queryExplanation: string;
  meshTermsUsed: string[];
  decsTermsSuggested: string[];
} {
  const combinedInput = [params.topic, ...(params.keywords ?? []), params.customQuery ?? ""]
    .join(" ")
    .trim();

  const meshTerms: string[] = [];
  const decsTerms: string[] = [];

  for (const mapping of BILINGUAL_ONCO_MESH_DICT) {
    if (mapping.patterns.some((rx) => rx.test(combinedInput))) {
      if (!meshTerms.includes(mapping.mesh)) meshTerms.push(mapping.mesh);
      if (!decsTerms.includes(mapping.decs)) decsTerms.push(mapping.decs);
    }
  }

  // Extraer términos libres limpios si el usuario ingresó una búsqueda específica
  const rawBase = (params.customQuery || params.topic || "").trim();
  const stopWords = new Set([
    "de", "del", "la", "las", "el", "los", "en", "con", "por", "para", "un", "una",
    "estudio", "pacientes", "analisis", "evaluacion", "the", "of", "and", "in", "with", "for",
    "hospital", "clinico", "clinica", "sobre", "entre", "durante",
  ]);
  const freeTokens = rawBase
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w.toLowerCase()))
    .slice(0, 4);

  if (params.customQuery && /\b(AND|OR|\[MeSH\]|\[tiab\])\b/i.test(params.customQuery)) {
    return {
      booleanQuery: params.customQuery.trim(),
      plainSearchQuery: params.customQuery
        .replace(/\[[^\]]+\]/g, "")
        .replace(/\b(AND|OR|NOT)\b/gi, " ")
        .replace(/[()"]/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
      queryExplanation:
        "Se ejecutó tu ecuación booleana personalizada directamente. Podés refinarla combinando descriptores [MeSH] con sinónimos de texto libre [tiab] usando OR dentro del mismo concepto y AND entre conceptos distintos.",
      meshTermsUsed: meshTerms.slice(0, 5),
      decsTermsSuggested: decsTerms.slice(0, 5),
    };
  }

  const conceptBlocks: string[] = [];
  if (meshTerms.length > 0) {
    const primaryMesh = meshTerms[0];
    conceptBlocks.push(`("${primaryMesh}"[MeSH] OR "${primaryMesh}"[tiab])`);
    if (meshTerms.length > 1) {
      const secondaryMesh = meshTerms[1];
      conceptBlocks.push(`("${secondaryMesh}"[MeSH] OR "${secondaryMesh}"[tiab])`);
    }
  } else if (freeTokens.length > 0) {
    conceptBlocks.push(freeTokens.map((t) => `"${t}"[tiab]`).join(" AND "));
  } else {
    conceptBlocks.push(`("Neoplasms"[MeSH] AND "Clinical Oncology"[tiab])`);
  }

  // Enfoque contextual por sección
  let sectionNote = "";
  if (params.sectionKey === "introduction") {
    conceptBlocks.push(`("epidemiology"[Subheading] OR "guideline"[pt] OR "review"[pt])`);
    sectionNote =
      "Para Introducción priorizamos revisiones, guías y antecedentes epidemiológicos que fundamentan el problema.";
  } else if (params.sectionKey === "discussion") {
    conceptBlocks.push(`("cohort studies"[MeSH] OR "clinical trial"[pt] OR "real-world"[tiab])`);
    sectionNote =
      "Para Discusión priorizamos cohortes comparables, estudios de vida real y ensayos pivotales para contrastar tus hallazgos.";
  } else if (params.sectionKey === "methods") {
    conceptBlocks.push(`("methods"[tiab] OR "criteria"[tiab] OR "guideline"[pt])`);
    sectionNote =
      "Para Métodos priorizamos consensos, criterios diagnósticos/estadificación y estándares metodológicos.";
  } else {
    sectionNote =
      "La búsqueda balancea literatura clave reciente en inglés/español para sustentar tu manuscrito.";
  }

  const booleanQuery = conceptBlocks.join(" AND ");
  const plainSearchQuery =
    [...meshTerms.slice(0, 2), ...freeTokens.slice(0, 2)].join(" ").trim() ||
    rawBase ||
    "clinical oncology cohort";

  const queryExplanation = `Ecuación estructurada con operadores booleanos: se agrupan sinónimos con OR y se intersectan conceptos clave con AND usando descriptores normalizados MeSH ([MeSH]) y texto libre en título/resumen ([tiab]). ${sectionNote} En LILACS/BVS podés replicarla con los equivalentes DeCS sugeridos.`;

  return {
    booleanQuery,
    plainSearchQuery,
    queryExplanation,
    meshTermsUsed: meshTerms.slice(0, 5),
    decsTermsSuggested: decsTerms.slice(0, 5),
  };
}

function classifyPertinence(
  article: { title: string; journal: string; abstractSnippet?: string; citationCount?: number },
  sectionKey?: ManuscriptSectionKey
): {
  tag: RecommendedArticle["pertinenceTag"];
  reason: string;
} {
  const combined = `${article.title} ${article.abstractSnippet ?? ""}`.toLowerCase();

  if (/guideline|consensus|recommendation|esmo|asco|nccn|gu[ií]a|consenso/i.test(combined)) {
    return {
      tag: "Consenso / Guía clínica",
      reason:
        "Útil para respaldar estándares diagnósticos, terapéuticos o definiciones operativas en Introducción y Métodos.",
    };
  }
  if (/systematic review|meta-analysis|meta-analisis|revisi[oó]n sistem[aá]tica/i.test(combined)) {
    return {
      tag: "Revisión sistemática relevante",
      reason:
        "Sintetiza el estado del arte global; ideal para encuadrar el vacío de conocimiento en Introducción o contrastar magnitud del efecto.",
    };
  }
  if (/phase\s*(ii|iii|3|2)|randomized|randomised|placebo-controlled|trial/i.test(combined)) {
    return {
      tag: "Ensayo pivotal / Evidencia clave",
      reason:
        "Aporta referencia de eficacia bajo condiciones controladas para contrastar con tus hallazgos en Discusión.",
    };
  }
  if (/epidemiolog|incidence|mortality|burden|global cancer|globocan|prevalence/i.test(combined)) {
    return {
      tag: "Antecedente epidemiológico",
      reason:
        "Respalda con cifras verificadas el primer párrafo de la Introducción (magnitud del problema).",
    };
  }

  if (sectionKey === "discussion") {
    return {
      tag: "Comparador metodológico para Discusión",
      reason:
        "Estudio clínico/observacional pertinente para contrastar características basales y desenlaces con tu serie.",
    };
  }
  return {
    tag:
      (article.citationCount ?? 0) >= 80
        ? "Ensayo pivotal / Evidencia clave"
        : "Comparador metodológico para Discusión",
    reason:
      "Referencia real indexada útil para fundamentar antecedentes o contrastar resultados en la Discusión.",
  };
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
        ...(init?.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function reconstructOpenAlexAbstract(
  invertedIndex?: Record<string, number[]> | null
): string | undefined {
  if (!invertedIndex || typeof invertedIndex !== "object") return undefined;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === "number" && pos >= 0 && pos < 600) {
        words[pos] = word;
      }
    }
  }
  const joined = words.filter(Boolean).join(" ").trim();
  return joined ? joined.slice(0, 600) : undefined;
}

async function searchPubMed(
  query: string,
  limit = 6,
  sectionKey?: ManuscriptSectionKey
): Promise<RecommendedArticle[]> {
  const esearchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(
    query
  )}&retmax=${limit}&sort=relevance&retmode=json`;

  const searchRes = await fetchWithTimeout(esearchUrl);
  if (!searchRes.ok) return [];
  const searchJson = (await searchRes.json()) as {
    esearchresult?: { idlist?: string[] };
  };
  const pmids = searchJson.esearchresult?.idlist ?? [];
  if (pmids.length === 0) return [];

  const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${pmids.join(
    ","
  )}&retmode=json`;
  const sumRes = await fetchWithTimeout(summaryUrl);
  if (!sumRes.ok) return [];
  const sumJson = (await sumRes.json()) as {
    result?: Record<
      string,
      {
        uid?: string;
        title?: string;
        authors?: Array<{ name?: string }>;
        fulljournalname?: string;
        source?: string;
        pubdate?: string;
        volume?: string;
        issue?: string;
        pages?: string;
        articleids?: Array<{ idtype?: string; value?: string }>;
      }
    >;
  };

  const results: RecommendedArticle[] = [];
  for (const pmid of pmids) {
    const item = sumJson.result?.[pmid];
    if (!item || !item.title) continue;
    const doiObj = item.articleids?.find((a) => a.idtype === "doi");
    const year = (item.pubdate || "").match(/\b(19|20)\d{2}\b/)?.[0] || "";
    const authors: ReferenceAuthor[] = (item.authors ?? [])
      .filter((a) => a.name)
      .flatMap((a) => parseAuthorsString(a.name!));
    const title = item.title.replace(/\.$/, "").trim();
    const journal = item.fulljournalname || item.source || "";
    const { tag, reason } = classifyPertinence({ title, journal }, sectionKey);

    results.push({
      externalId: `pubmed:${pmid}`,
      source: "pubmed",
      title,
      authors,
      journal,
      journalAbbrev: item.source || undefined,
      year,
      volume: item.volume || undefined,
      issue: item.issue || undefined,
      pages: item.pages || undefined,
      doi: doiObj?.value || undefined,
      pmid,
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      pertinenceTag: tag,
      pertinenceReason: reason,
    });
  }
  return results;
}

async function searchOpenAlex(
  plainQuery: string,
  limit = 6,
  sectionKey?: ManuscriptSectionKey
): Promise<RecommendedArticle[]> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(
    plainQuery
  )}&per-page=${limit}&filter=type:article|review&sort=cited_by_count:desc`;

  const res = await fetchWithTimeout(url);
  if (!res.ok) return [];
  const json = (await res.json()) as {
    results?: Array<{
      id?: string;
      display_name?: string;
      publication_year?: number;
      doi?: string;
      cited_by_count?: number;
      ids?: { pmid?: string };
      authorships?: Array<{ author?: { display_name?: string } }>;
      primary_location?: {
        source?: { display_name?: string };
        landing_page_url?: string;
      };
      best_oa_location?: { pdf_url?: string; landing_page_url?: string } | null;
      biblio?: {
        volume?: string;
        issue?: string;
        first_page?: string;
        last_page?: string;
      };
      abstract_inverted_index?: Record<string, number[]> | null;
    }>;
  };

  const results: RecommendedArticle[] = [];
  for (const w of json.results ?? []) {
    if (!w.display_name) continue;
    const authors: ReferenceAuthor[] = (w.authorships ?? [])
      .map((a) => a.author?.display_name || "")
      .filter(Boolean)
      .flatMap((name) => parseAuthorsString(name));
    const doi = w.doi ? w.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "") : undefined;
    const pmid = w.ids?.pmid
      ? w.ids.pmid.replace(/^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\//i, "").replace(/\/$/, "")
      : undefined;
    const pages =
      w.biblio?.first_page && w.biblio?.last_page
        ? `${w.biblio.first_page}-${w.biblio.last_page}`
        : w.biblio?.first_page || undefined;
    const abstractSnippet = reconstructOpenAlexAbstract(w.abstract_inverted_index);
    const journal = w.primary_location?.source?.display_name || "";
    const { tag, reason } = classifyPertinence(
      {
        title: w.display_name,
        journal,
        abstractSnippet,
        citationCount: w.cited_by_count,
      },
      sectionKey
    );

    results.push({
      externalId: w.id || `openalex:${doi || w.display_name.slice(0, 30)}`,
      source: "openalex",
      title: w.display_name.trim(),
      authors,
      journal,
      year: w.publication_year ? String(w.publication_year) : "",
      volume: w.biblio?.volume || undefined,
      issue: w.biblio?.issue || undefined,
      pages,
      doi,
      pmid,
      url: w.primary_location?.landing_page_url || (doi ? `https://doi.org/${doi}` : w.id),
      openAccessPdfUrl: w.best_oa_location?.pdf_url || undefined,
      abstractSnippet,
      citationCount: w.cited_by_count,
      pertinenceTag: tag,
      pertinenceReason: reason,
    });
  }
  return results;
}

async function searchCrossref(
  plainQuery: string,
  limit = 4,
  sectionKey?: ManuscriptSectionKey
): Promise<RecommendedArticle[]> {
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(
    plainQuery
  )}&rows=${limit}&filter=type:journal-article`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) return [];
  const json = (await res.json()) as {
    message?: {
      items?: Array<{
        DOI?: string;
        title?: string[];
        author?: Array<{ family?: string; given?: string }>;
        "container-title"?: string[];
        "short-container-title"?: string[];
        volume?: string;
        issue?: string;
        page?: string;
        URL?: string;
        published?: { "date-parts"?: number[][] };
        "is-referenced-by-count"?: number;
      }>;
    };
  };

  const results: RecommendedArticle[] = [];
  for (const item of json.message?.items ?? []) {
    const title = item.title?.[0]?.trim();
    if (!title) continue;
    const authors: ReferenceAuthor[] = (item.author ?? [])
      .filter((a) => a.family)
      .map((a) => ({ family: a.family!.trim(), given: (a.given || "").trim() }));
    const year = item.published?.["date-parts"]?.[0]?.[0]
      ? String(item.published["date-parts"][0][0])
      : "";
    const journal = item["container-title"]?.[0] || "";
    const { tag, reason } = classifyPertinence(
      {
        title,
        journal,
        citationCount: item["is-referenced-by-count"],
      },
      sectionKey
    );

    results.push({
      externalId: `crossref:${item.DOI || title.slice(0, 30)}`,
      source: "crossref",
      title,
      authors,
      journal,
      journalAbbrev: item["short-container-title"]?.[0] || undefined,
      year,
      volume: item.volume || undefined,
      issue: item.issue || undefined,
      pages: item.page || undefined,
      doi: item.DOI || undefined,
      url: item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : undefined),
      citationCount: item["is-referenced-by-count"],
      pertinenceTag: tag,
      pertinenceReason: reason,
    });
  }
  return results;
}

/**
 * Resuelve metadatos reales desde Crossref (por DOI) o PubMed (por PMID).
 */
export async function lookupReferenceByIdentifier(params: {
  doi?: string;
  pmid?: string;
}): Promise<RecommendedArticle | null> {
  const cleanDoi = (params.doi || "")
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  const cleanPmid = (params.pmid || "").trim().replace(/^PMID\s*[:#]?\s*/i, "");

  if (cleanPmid && /^\d{5,10}$/.test(cleanPmid)) {
    const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${cleanPmid}&retmode=json`;
    const res = await fetchWithTimeout(summaryUrl);
    if (res.ok) {
      const json = (await res.json()) as {
        result?: Record<
          string,
          {
            title?: string;
            authors?: Array<{ name?: string }>;
            fulljournalname?: string;
            source?: string;
            pubdate?: string;
            volume?: string;
            issue?: string;
            pages?: string;
            articleids?: Array<{ idtype?: string; value?: string }>;
          }
        >;
      };
      const item = json.result?.[cleanPmid];
      if (item && item.title) {
        const doiObj = item.articleids?.find((a) => a.idtype === "doi");
        return {
          externalId: `pubmed:${cleanPmid}`,
          source: "pubmed",
          title: item.title.replace(/\.$/, "").trim(),
          authors: (item.authors ?? [])
            .filter((a) => a.name)
            .flatMap((a) => parseAuthorsString(a.name!)),
          journal: item.fulljournalname || item.source || "",
          journalAbbrev: item.source || undefined,
          year: (item.pubdate || "").match(/\b(19|20)\d{2}\b/)?.[0] || "",
          volume: item.volume || undefined,
          issue: item.issue || undefined,
          pages: item.pages || undefined,
          doi: doiObj?.value || undefined,
          pmid: cleanPmid,
          url: `https://pubmed.ncbi.nlm.nih.gov/${cleanPmid}/`,
          pertinenceTag: "Comparador metodológico para Discusión",
          pertinenceReason: "Metadatos verificados directamente desde PubMed (NCBI E-utilities).",
        };
      }
    }
  }

  if (cleanDoi) {
    const url = `https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`;
    const res = await fetchWithTimeout(url);
    if (res.ok) {
      const json = (await res.json()) as {
        message?: {
          DOI?: string;
          title?: string[];
          author?: Array<{ family?: string; given?: string }>;
          "container-title"?: string[];
          "short-container-title"?: string[];
          volume?: string;
          issue?: string;
          page?: string;
          URL?: string;
          published?: { "date-parts"?: number[][] };
          abstract?: string;
        };
      };
      const m = json.message;
      if (m && m.title?.[0]) {
        return {
          externalId: `crossref:${m.DOI || cleanDoi}`,
          source: "crossref",
          title: m.title[0].trim(),
          authors: (m.author ?? [])
            .filter((a) => a.family)
            .map((a) => ({ family: a.family!.trim(), given: (a.given || "").trim() })),
          journal: m["container-title"]?.[0] || "",
          journalAbbrev: m["short-container-title"]?.[0] || undefined,
          year: m.published?.["date-parts"]?.[0]?.[0]
            ? String(m.published["date-parts"][0][0])
            : "",
          volume: m.volume || undefined,
          issue: m.issue || undefined,
          pages: m.page || undefined,
          doi: m.DOI || cleanDoi,
          url: m.URL || `https://doi.org/${m.DOI || cleanDoi}`,
          abstractSnippet: m.abstract
            ? m.abstract.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600)
            : undefined,
          pertinenceTag: "Comparador metodológico para Discusión",
          pertinenceReason: "Metadatos verificados directamente desde Crossref por DOI.",
        };
      }
    }
  }

  return null;
}

/**
 * Busca y recomienda literatura científica real consultando PubMed, OpenAlex y Crossref.
 */
export async function searchAcademicLiterature(params: {
  topic: string;
  keywords?: string[];
  sectionKey?: ManuscriptSectionKey;
  studyDesign?: StudyDesignTemplate;
  customQuery?: string;
}): Promise<LiteratureSearchResponse> {
  const strategy = buildBooleanSearchStrategy(params);
  const warnings: string[] = [];
  const sourcesQueried: Array<"pubmed" | "openalex" | "crossref"> = [];

  const [pubmedRes, openAlexRes, crossrefRes] = await Promise.allSettled([
    searchPubMed(strategy.booleanQuery, 6, params.sectionKey),
    searchOpenAlex(strategy.plainSearchQuery, 6, params.sectionKey),
    searchCrossref(strategy.plainSearchQuery, 4, params.sectionKey),
  ]);

  const rawResults: RecommendedArticle[] = [];

  if (pubmedRes.status === "fulfilled") {
    sourcesQueried.push("pubmed");
    rawResults.push(...pubmedRes.value);
  } else {
    warnings.push("PubMed no respondió dentro del tiempo límite.");
  }

  if (openAlexRes.status === "fulfilled") {
    sourcesQueried.push("openalex");
    rawResults.push(...openAlexRes.value);
  } else {
    warnings.push("OpenAlex no respondió dentro del tiempo límite.");
  }

  if (crossrefRes.status === "fulfilled") {
    sourcesQueried.push("crossref");
    rawResults.push(...crossrefRes.value);
  } else {
    warnings.push("Crossref no respondió dentro del tiempo límite.");
  }

  // Fallback si la ecuación booleana estricta de PubMed devolvió 0 resultados: reintentar con query simple en PubMed
  if (
    pubmedRes.status === "fulfilled" &&
    pubmedRes.value.length === 0 &&
    strategy.plainSearchQuery &&
    strategy.plainSearchQuery !== strategy.booleanQuery
  ) {
    try {
      const relaxedPubMed = await searchPubMed(
        strategy.plainSearchQuery,
        5,
        params.sectionKey
      );
      rawResults.push(...relaxedPubMed);
    } catch {
      // Ignorar fallo en reintento
    }
  }

  // Deduplicar priorizando entradas con DOI/PMID/openAccessPdfUrl
  const deduped = new Map<string, RecommendedArticle>();
  for (const item of rawResults) {
    const key =
      item.doi?.toLowerCase().trim() ||
      (item.pmid ? `pmid:${item.pmid}` : "") ||
      item.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "")
        .slice(0, 60);
    if (!key) continue;

    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, item);
    } else {
      // Fusionar campos útiles (ej. pmid de PubMed + openAccessPdfUrl/abstract de OpenAlex)
      deduped.set(key, {
        ...existing,
        pmid: existing.pmid || item.pmid,
        doi: existing.doi || item.doi,
        journalAbbrev: existing.journalAbbrev || item.journalAbbrev,
        openAccessPdfUrl: existing.openAccessPdfUrl || item.openAccessPdfUrl,
        abstractSnippet: existing.abstractSnippet || item.abstractSnippet,
        citationCount: existing.citationCount ?? item.citationCount,
      });
    }
  }

  return {
    booleanQuery: strategy.booleanQuery,
    queryExplanation: strategy.queryExplanation,
    meshTermsUsed: strategy.meshTermsUsed,
    decsTermsSuggested: strategy.decsTermsSuggested,
    sourcesQueried,
    results: Array.from(deduped.values()).slice(0, 12),
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}
