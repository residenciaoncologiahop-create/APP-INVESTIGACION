import {
  MANUSCRIPT_SECTION_ORDER,
  type CitationStyle,
  type ManuscriptProject,
  type ManuscriptReference,
  type ManuscriptSectionKey,
  type ReferenceAuthor,
  type VancouverMarkerStyle,
} from "./types";

const SUPERSCRIPT_MAP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  ",": "˒",
  "-": "⁻",
  "–": "⁻",
};

export function toSuperscript(input: string): string {
  return input
    .split("")
    .map((ch) => SUPERSCRIPT_MAP[ch] ?? ch)
    .join("");
}

/**
 * Mapa curado de abreviaturas Index Medicus / NLM frecuentes en medicina y oncología.
 */
const NLM_JOURNAL_ABBREVS: Record<string, string> = {
  "new england journal of medicine": "N Engl J Med",
  "the new england journal of medicine": "N Engl J Med",
  "the lancet": "Lancet",
  "lancet oncology": "Lancet Oncol",
  "the lancet oncology": "Lancet Oncol",
  "journal of clinical oncology": "J Clin Oncol",
  "jama oncology": "JAMA Oncol",
  "jama": "JAMA",
  "annals of oncology": "Ann Oncol",
  "european journal of cancer": "Eur J Cancer",
  "clinical cancer research": "Clin Cancer Res",
  "cancer discovery": "Cancer Discov",
  "nature medicine": "Nat Med",
  "nature reviews clinical oncology": "Nat Rev Clin Oncol",
  "journal of thoracic oncology": "J Thorac Oncol",
  "breast cancer research and treatment": "Breast Cancer Res Treat",
  "journal of the national cancer institute": "J Natl Cancer Inst",
  "british journal of cancer": "Br J Cancer",
  "international journal of cancer": "Int J Cancer",
  "cancer research": "Cancer Res",
  "cancer": "Cancer",
  "oncologist": "Oncologist",
  "the oncologist": "Oncologist",
  "bmj": "BMJ",
  "british medical journal": "BMJ",
  "annals of internal medicine": "Ann Intern Med",
  "ca: a cancer journal for clinicians": "CA Cancer J Clin",
  "medicina (buenos aires)": "Medicina (B Aires)",
  "revista medica de chile": "Rev Med Chil",
  "gaceta medica de mexico": "Gac Med Mex",
  "plos one": "PLoS One",
  "scientific reports": "Sci Rep",
  "frontiers in oncology": "Front Oncol",
  "bmc cancer": "BMC Cancer",
  "cancers": "Cancers (Basel)",
  "esmo open": "ESMO Open",
};

const WORD_ABBREVS: Record<string, string> = {
  journal: "J",
  clinical: "Clin",
  oncology: "Oncol",
  medicine: "Med",
  medical: "Med",
  cancer: "Cancer",
  research: "Res",
  international: "Int",
  european: "Eur",
  american: "Am",
  british: "Br",
  national: "Natl",
  annals: "Ann",
  archives: "Arch",
  review: "Rev",
  reviews: "Rev",
  revista: "Rev",
  surgery: "Surg",
  surgical: "Surg",
  pathology: "Pathol",
  radiology: "Radiol",
  radiation: "Radiat",
  therapy: "Ther",
  therapeutics: "Ther",
  treatment: "Treat",
  hematology: "Hematol",
  thoracic: "Thorac",
  gastroenterology: "Gastroenterol",
  urology: "Urol",
  gynecology: "Gynecol",
  pediatric: "Pediatr",
  society: "Soc",
  association: "Assoc",
  science: "Sci",
  reports: "Rep",
  experimental: "Exp",
  molecular: "Mol",
  cellular: "Cell",
  biology: "Biol",
  immunology: "Immunol",
  immunotherapy: "Immunother",
  epidemiology: "Epidemiol",
  preventive: "Prev",
  public: "Public",
  health: "Health",
};

export function abbreviateJournalNLM(journal: string, explicitAbbrev?: string): string {
  if (explicitAbbrev && explicitAbbrev.trim()) {
    return explicitAbbrev.trim().replace(/\.$/, "");
  }
  const clean = (journal || "").trim();
  if (!clean) return "";
  const exact = NLM_JOURNAL_ABBREVS[clean.toLowerCase()];
  if (exact) return exact;

  // Si ya parece abreviada (<= 22 chars y palabras cortas), conservar sin puntos
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 2 && clean.length <= 18) {
    return clean.replace(/\./g, "");
  }

  const stopWords = new Set(["of", "the", "and", "in", "for", "de", "del", "la", "las", "el", "los", "y", "a", "on"]);
  const abbrevParts: string[] = [];
  for (const w of words) {
    const bare = w.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ-]/g, "");
    const lower = bare.toLowerCase();
    if (!bare || stopWords.has(lower)) continue;
    if (WORD_ABBREVS[lower]) {
      abbrevParts.push(WORD_ABBREVS[lower]);
    } else {
      abbrevParts.push(bare.charAt(0).toUpperCase() + bare.slice(1));
    }
  }
  return abbrevParts.join(" ") || clean;
}

export function extractInitials(given: string): string {
  if (!given || !given.trim()) return "";
  return given
    .trim()
    .split(/[\s.-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function formatInitialsApa(given: string): string {
  if (!given || !given.trim()) return "";
  return given
    .trim()
    .split(/[\s.-]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}.`)
    .join(" ");
}

export function parseAuthorsString(raw: string): ReferenceAuthor[] {
  const clean = raw.trim();
  if (!clean) return [];
  const segments = clean
    .split(/\s*;\s*|\s+and\s+|\s*&\s*|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Si todo vino separado por comas tipo "Pérez J, Gómez M"
  const parts =
    segments.length === 1 && clean.includes(",") && clean.split(",").length >= 2
      ? (() => {
          const commaParts = clean.split(",").map((p) => p.trim()).filter(Boolean);
          // Caso "Apellido, Nombre" (un solo autor)
          if (commaParts.length === 2 && !/\s/.test(commaParts[0])) {
            return [clean];
          }
          return commaParts;
        })()
      : segments;

  return parts.map((segment) => {
    if (segment.includes(",")) {
      const [family, ...rest] = segment.split(",").map((s) => s.trim());
      return { family: family || segment, given: rest.join(" ") };
    }
    const tokens = segment.split(/\s+/).filter(Boolean);
    if (tokens.length === 1) {
      return { family: tokens[0], given: "" };
    }
    // Detectar patrón Vancouver "Pérez JA" (último token son 1-3 iniciales mayúsculas)
    const lastToken = tokens[tokens.length - 1];
    if (/^[A-Z]{1,3}$/.test(lastToken)) {
      return {
        family: tokens.slice(0, -1).join(" "),
        given: lastToken.split("").join(" "),
      };
    }
    return {
      family: tokens[tokens.length - 1],
      given: tokens.slice(0, -1).join(" "),
    };
  });
}

function formatAuthorsVancouver(authors: ReferenceAuthor[]): string {
  if (authors.length === 0) return "Anónimo";
  const formatOne = (a: ReferenceAuthor) => {
    const ini = extractInitials(a.given);
    return ini ? `${a.family} ${ini}` : a.family;
  };
  if (authors.length <= 6) {
    return authors.map(formatOne).join(", ");
  }
  return `${authors.slice(0, 6).map(formatOne).join(", ")}, et al`;
}

function formatAuthorsAMA(authors: ReferenceAuthor[]): string {
  if (authors.length === 0) return "Anonymous";
  const formatOne = (a: ReferenceAuthor) => {
    const ini = extractInitials(a.given);
    return ini ? `${a.family} ${ini}` : a.family;
  };
  if (authors.length <= 6) {
    return authors.map(formatOne).join(", ");
  }
  // AMA 11th ed: si > 6 autores, listar los primeros 3 seguidos de ", et al"
  return `${authors.slice(0, 3).map(formatOne).join(", ")}, et al`;
}

function formatAuthorsAPA(authors: ReferenceAuthor[]): string {
  if (authors.length === 0) return "Anónimo";
  const formatOne = (a: ReferenceAuthor) => {
    const ini = formatInitialsApa(a.given);
    return ini ? `${a.family}, ${ini}` : a.family;
  };
  if (authors.length === 1) return formatOne(authors[0]);
  if (authors.length <= 20) {
    const head = authors.slice(0, -1).map(formatOne).join(", ");
    return `${head}, & ${formatOne(authors[authors.length - 1])}`;
  }
  const first19 = authors.slice(0, 19).map(formatOne).join(", ");
  return `${first19}, ... ${formatOne(authors[authors.length - 1])}`;
}

export function formatSingleReference(
  ref: ManuscriptReference,
  style: CitationStyle,
  indexNumber?: number
): string {
  const cleanTitle = (ref.title || "Sin título").trim().replace(/\.$/, "");
  const year = (ref.year || "s.f.").trim();
  const vol = ref.volume?.trim() || "";
  const issue = ref.issue?.trim() || "";
  const pages = ref.pages?.trim() || "";
  const doi = ref.doi?.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "") || "";
  const pmid = ref.pmid?.trim() || "";

  if (style === "vancouver") {
    const authors = formatAuthorsVancouver(ref.authors);
    const journal = abbreviateJournalNLM(ref.journal, ref.journalAbbrev);
    const volIssue = vol ? (issue ? `${vol}(${issue})` : vol) : "";
    const dateVolPages = [
      year,
      volIssue ? `;${volIssue}` : "",
      pages ? `:${pages}` : "",
    ]
      .join("")
      .trim();
    const parts = [
      `${authors}.`,
      `${cleanTitle}.`,
      journal ? `${journal}.` : "",
      dateVolPages ? `${dateVolPages}.` : "",
      doi ? `doi:${doi}.` : "",
      pmid ? `PMID: ${pmid}.` : "",
    ].filter(Boolean);
    const body = parts.join(" ");
    return indexNumber !== undefined ? `${indexNumber}. ${body}` : body;
  }

  if (style === "ama") {
    const authors = formatAuthorsAMA(ref.authors);
    const journal = abbreviateJournalNLM(ref.journal, ref.journalAbbrev);
    const volIssue = vol ? (issue ? `${vol}(${issue})` : vol) : "";
    const dateVolPages = [
      year,
      volIssue ? `;${volIssue}` : "",
      pages ? `:${pages}` : "",
    ]
      .join("")
      .trim();
    const parts = [
      `${authors}.`,
      `${cleanTitle}.`,
      journal ? `${journal}.` : "",
      dateVolPages ? `${dateVolPages}.` : "",
      doi ? `doi:${doi}` : "",
    ].filter(Boolean);
    const body = parts.join(" ");
    return indexNumber !== undefined ? `${indexNumber}. ${body}` : body;
  }

  // APA 7th edition
  const authors = formatAuthorsAPA(ref.authors);
  const journal = (ref.journal || "").trim();
  const volIssue = vol ? (issue ? `${vol}(${issue})` : vol) : "";
  const journalBlock = [journal, volIssue, pages].filter(Boolean).join(", ");
  const doiUrl = doi ? `https://doi.org/${doi}` : ref.url?.trim() || "";
  const parts = [
    `${authors} (${year}).`,
    `${cleanTitle}.`,
    journalBlock ? `${journalBlock}.` : "",
    doiUrl,
  ].filter(Boolean);
  return parts.join(" ");
}

export function formatApaInTextSingle(ref: ManuscriptReference): string {
  const year = ref.year?.trim() || "s.f.";
  if (ref.authors.length === 0) return `Anónimo, ${year}`;
  if (ref.authors.length === 1) return `${ref.authors[0].family}, ${year}`;
  if (ref.authors.length === 2) {
    return `${ref.authors[0].family} & ${ref.authors[1].family}, ${year}`;
  }
  return `${ref.authors[0].family} et al., ${year}`;
}

function collapseNumberRanges(nums: number[]): string {
  const uniqueSorted = Array.from(new Set(nums)).sort((a, b) => a - b);
  if (uniqueSorted.length === 0) return "";
  const ranges: string[] = [];
  let start = uniqueSorted[0];
  let end = uniqueSorted[0];
  for (let i = 1; i < uniqueSorted.length; i++) {
    if (uniqueSorted[i] === end + 1) {
      end = uniqueSorted[i];
    } else {
      ranges.push(end - start >= 2 ? `${start}-${end}` : start === end ? `${start}` : `${start},${end}`);
      start = uniqueSorted[i];
      end = uniqueSorted[i];
    }
  }
  ranges.push(end - start >= 2 ? `${start}-${end}` : start === end ? `${start}` : `${start},${end}`);
  return ranges.join(",");
}

export const CITATION_TOKEN_REGEX = /\[@ref:([a-zA-Z0-9_,-]+)\]/g;

export interface OrderedBibliographyEntry {
  reference: ManuscriptReference;
  orderNumber: number;
  citedInManuscript: boolean;
  formattedCitation: string;
  inTextPreview: string;
}

export interface ManuscriptCitationContext {
  style: CitationStyle;
  vancouverMarkerStyle: VancouverMarkerStyle;
  orderMap: Map<string, number>;
  refMap: Map<string, ManuscriptReference>;
  bibliography: OrderedBibliographyEntry[];
  citedCount: number;
}

/**
 * Construye el índice de citas real del manuscrito completo:
 * - Vancouver / AMA: orden estricto de aparición en el manuscrito (secciones en orden IMRyD).
 * - APA 7.ª: orden alfabético por apellido del primer autor y luego año.
 */
export function buildManuscriptCitationContext(
  manuscript: ManuscriptProject,
  references: ManuscriptReference[]
): ManuscriptCitationContext {
  const refMap = new Map(references.map((r) => [r.id, r]));
  const appearanceOrder: string[] = [];
  const seen = new Set<string>();

  const scanText = (text: string) => {
    if (!text) return;
    let m: RegExpExecArray | null;
    const regex = new RegExp(CITATION_TOKEN_REGEX.source, "g");
    while ((m = regex.exec(text)) !== null) {
      const ids = m[1]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      for (const id of ids) {
        if (refMap.has(id) && !seen.has(id)) {
          seen.add(id);
          appearanceOrder.push(id);
        }
      }
    }
  };

  // Escanear resumen y todas las secciones en orden estándar
  scanText(manuscript.structuredAbstract.background);
  scanText(manuscript.structuredAbstract.methods);
  scanText(manuscript.structuredAbstract.results);
  scanText(manuscript.structuredAbstract.conclusions);
  for (const key of MANUSCRIPT_SECTION_ORDER) {
    scanText(manuscript.sections[key]?.content ?? "");
  }

  let orderedIds: string[];
  if (manuscript.citationStyle === "apa") {
    orderedIds = [...references]
      .sort((a, b) => {
        const famA = (a.authors[0]?.family || a.title || "").toLowerCase();
        const famB = (b.authors[0]?.family || b.title || "").toLowerCase();
        const cmp = famA.localeCompare(famB, "es");
        if (cmp !== 0) return cmp;
        return (a.year || "").localeCompare(b.year || "");
      })
      .map((r) => r.id);
  } else {
    const uncitedIds = references
      .filter((r) => !seen.has(r.id))
      .map((r) => r.id);
    orderedIds = [...appearanceOrder, ...uncitedIds];
  }

  const orderMap = new Map<string, number>();
  const bibliography: OrderedBibliographyEntry[] = orderedIds
    .map((id, idx) => {
      const ref = refMap.get(id)!;
      const num = idx + 1;
      orderMap.set(id, num);
      const cited = seen.has(id);
      const formattedCitation = formatSingleReference(
        ref,
        manuscript.citationStyle,
        manuscript.citationStyle === "apa" ? undefined : num
      );
      const inTextPreview = formatInTextCitationGroup(
        [id],
        manuscript.citationStyle,
        manuscript.vancouverMarkerStyle,
        orderMap,
        refMap
      );
      return {
        reference: ref,
        orderNumber: num,
        citedInManuscript: cited,
        formattedCitation,
        inTextPreview,
      };
    });

  return {
    style: manuscript.citationStyle,
    vancouverMarkerStyle: manuscript.vancouverMarkerStyle,
    orderMap,
    refMap,
    bibliography,
    citedCount: appearanceOrder.length,
  };
}

export function formatInTextCitationGroup(
  refIds: string[],
  style: CitationStyle,
  vancouverMarkerStyle: VancouverMarkerStyle,
  orderMap: Map<string, number>,
  refMap: Map<string, ManuscriptReference>
): string {
  const validIds = refIds.filter((id) => refMap.has(id));
  if (validIds.length === 0) return "[CITA NO ENCONTRADA]";

  if (style === "apa") {
    const sortedRefs = validIds
      .map((id) => refMap.get(id)!)
      .sort((a, b) => {
        const famA = (a.authors[0]?.family || a.title).toLowerCase();
        const famB = (b.authors[0]?.family || b.title).toLowerCase();
        return famA.localeCompare(famB, "es");
      });
    return `(${sortedRefs.map(formatApaInTextSingle).join("; ")})`;
  }

  const numbers = validIds
    .map((id) => orderMap.get(id))
    .filter((n): n is number => typeof n === "number");
  const collapsed = collapseNumberRanges(numbers);

  if (style === "ama") {
    return toSuperscript(collapsed);
  }

  // Vancouver
  if (vancouverMarkerStyle === "parentheses") {
    return `(${collapsed})`;
  }
  if (vancouverMarkerStyle === "superscript") {
    return toSuperscript(collapsed);
  }
  return `[${collapsed}]`;
}

/**
 * Renderiza texto con marcadores canónicos [@ref:id1,id2] al formato de citación activo,
 * ajustando automáticamente la posición respecto de la puntuación según Vancouver, APA o AMA.
 */
export function renderTextWithCitations(
  rawText: string,
  context: ManuscriptCitationContext
): string {
  if (!rawText) return "";

  let text = rawText;

  // Ajuste normativo de posición respecto de puntuación:
  // - AMA (11.ª): superíndice VA DESPUÉS del punto y la coma ("...tratamiento.1"), ANTES de : y ;
  // - Vancouver / APA: la cita VA ANTES del punto y la coma ("...tratamiento [1]." / "...tratamiento (Pérez, 2023).")
  if (context.style === "ama") {
    // Mover "[@ref:...]." o " [@ref:...]." -> ".[@ref:...]"
    text = text.replace(/\s*(\[@ref:[a-zA-Z0-9_,-]+\])([.,])/g, "$2$1");
  } else {
    // Asegurar que ".[@ref:...]" o ",[@ref:...]" se normalice a " [@ref:...]."
    text = text.replace(/([.,])\s*(\[@ref:[a-zA-Z0-9_,-]+\])/g, " $2$1");
  }

  return text.replace(CITATION_TOKEN_REGEX, (_, idList: string) => {
    const ids = idList
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return formatInTextCitationGroup(
      ids,
      context.style,
      context.vancouverMarkerStyle,
      context.orderMap,
      context.refMap
    );
  });
}

export interface StyleTransitionExplanation {
  title: string;
  summary: string;
  changes: string[];
  pedagogicalTip: string;
}

/**
 * Explica didácticamente al usuario qué cambió en las reglas editoriales al convertir
 * dinámicamente la normativa de citación del proyecto.
 */
export function explainStyleTransition(
  from: CitationStyle,
  to: CitationStyle,
  vancouverMarkerStyle: VancouverMarkerStyle = "brackets"
): StyleTransitionExplanation {
  if (from === to) {
    return {
      title: `Normativa activa: ${to.toUpperCase()}`,
      summary: "Todas las citas y la bibliografía se mantienen sincronizadas con esta normativa.",
      changes: [],
      pedagogicalTip: "Usá citas vinculadas desde la biblioteca del proyecto para mantener la numeración automática.",
    };
  }

  if (to === "apa") {
    return {
      title: `Conversión completada: ${from.toUpperCase()} → APA (7.ª edición)`,
      summary:
        "Se reemplazaron los marcadores numéricos por citas autor-fecha en el texto y se reordenó la lista de referencias alfabéticamente.",
      changes: [
        "Citas en el texto: ahora muestran (Apellido, Año); con 3 o más autores se abrevia desde la primera cita como (PrimerAutor et al., Año).",
        "Orden de la bibliografía: dejó de seguir el orden de aparición y pasó a orden alfabético estricto por apellido del primer autor.",
        "Sangría francesa (hanging indent): la primera línea de cada referencia queda al margen izquierdo y las siguientes con sangría de 1.27 cm (0.5 in).",
        "Revistas y DOI: el nombre de la revista se presenta completo en cursiva y el DOI como enlace completo (https://doi.org/...).",
      ],
      pedagogicalTip:
        "En APA 7.ª, la cita siempre va antes del punto final de la oración y no se numeran las entradas de la lista de referencias.",
    };
  }

  if (to === "ama") {
    return {
      title: `Conversión completada: ${from.toUpperCase()} → AMA (11.ª edición)`,
      summary:
        "Se adoptó el estándar de revistas médicas/oncológicas como JAMA Oncology: citas en superíndice sin paréntesis y referencias abreviadas según MEDLINE.",
      changes: [
        "Posición de la puntuación: en AMA 11.ª el superíndice se coloca FUERA de puntos y comas (ej. «...supervivencia global.¹»), pero DENTRO de dos puntos y punto y coma.",
        "Regla de autores (6/3): si un artículo tiene más de 6 autores, AMA lista solo los primeros 3 seguidos de «et al» (a diferencia de Vancouver que lista 6).",
        "Orden numérico consecutivo: las referencias se reordenaron por orden estricto de primera aparición en el manuscrito.",
        "Abreviaturas Index Medicus: los nombres de revistas se abreviaron según el catálogo NLM/MEDLINE (ej. JAMA Oncol, J Clin Oncol, N Engl J Med).",
      ],
      pedagogicalTip:
        "AMA es el formato preferido en revistas del grupo JAMA y gran parte de la literatura oncológica norteamericana.",
    };
  }

  // to === "vancouver"
  const markerDesc =
    vancouverMarkerStyle === "brackets"
      ? "corchetes [1]"
      : vancouverMarkerStyle === "parentheses"
        ? "paréntesis (1)"
        : "superíndice ¹";
  return {
    title: `Conversión completada: ${from.toUpperCase()} → Vancouver (ICMJE)`,
    summary:
      "Se aplicó el estándar internacional de revistas biomédicas (ICMJE): numeración consecutiva por orden de aparición y formato NLM.",
    changes: [
      `Citas en el texto: se convirtieron a numeración consecutiva en formato ${markerDesc}, ubicadas antes del signo de puntuación final.`,
      "Orden de aparición: la lista bibliográfica se reordenó según la primera vez que cada artículo aparece citado en el texto.",
      "Regla de autores ICMJE: se listan hasta 6 autores con apellido e iniciales sin puntos (ej. Pérez JA); a partir del 7.º autor se abrevia tras el sexto con «et al.».",
      "Formato de revista y volumen: se usan abreviaturas NLM/MEDLINE y el bloque compacto Año;Volumen(Número):Páginas.",
    ],
    pedagogicalTip:
      "Si reordenás párrafos durante la edición, el sistema recalcula automáticamente los números de cita para evitar desfasajes.",
  };
}

export interface ParsedPlaceholder {
  fullMatch: string;
  innerText: string;
  missingItem: string;
  whyImportant: string;
}

export function extractInteractivePlaceholders(text: string): ParsedPlaceholder[] {
  if (!text) return [];
  const regex = /\[TU DATO AQUÍ:\s*([^\]]+)\]/gi;
  const results: ParsedPlaceholder[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const innerText = m[1].trim();
    const splitIdx = innerText.search(/\s*[—–|-]\s*|\s*;\s*|\s+por qué[:\s]+/i);
    const missingItem =
      splitIdx > 0 ? innerText.slice(0, splitIdx).trim() : innerText;
    const whyImportant =
      splitIdx > 0
        ? innerText.slice(splitIdx).replace(/^[\s—–|;-]+/, "").trim()
        : "Este dato propio de tu estudio garantiza rigor metodológico y evita completar información supuesta.";
    results.push({
      fullMatch: m[0],
      innerText,
      missingItem,
      whyImportant,
    });
  }
  return results;
}

export function extractCitationRequiredTags(text: string): string[] {
  if (!text) return [];
  const regex = /\[CITA REQUERIDA:\s*([^\]]+)\]/gi;
  const claims: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    claims.push(m[1].trim());
  }
  return claims;
}

export function countWords(text: string): number {
  const clean = (text || "")
    .replace(/\[@ref:[^\]]+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return 0;
  return clean.split(" ").filter(Boolean).length;
}
