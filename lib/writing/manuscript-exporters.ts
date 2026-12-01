import {
  buildManuscriptCitationContext,
  renderTextWithCitations,
} from "./citation-engine";
import { EQUATOR_CHECKLISTS, SECTION_BLUEPRINTS } from "./equator-guides";
import {
  CITATION_STYLE_LABELS,
  MANUSCRIPT_SECTION_ORDER,
  STUDY_DESIGN_LABELS,
  type ManuscriptProject,
  type ManuscriptReference,
} from "./types";

export type AcademicFontFamily = "Times New Roman" | "Arial";

export interface ManuscriptExportOptions {
  fontFamily: AcademicFontFamily;
  includeTutorNotes: boolean;
}

function xmlEscape(str: string): string {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function htmlEscape(str: string): string {
  return xmlEscape(str);
}

function slugifyFilename(name: string): string {
  return (name || "manuscrito")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

// ============================================================================
// Generador ZIP (Store, CRC32 estándar) en TypeScript puro para archivos .docx
// ============================================================================
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipArchive(entries: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const checksum = crc32(dataBytes);

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // compression: store
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalLen);
  let cursor = 0;
  for (const p of localParts) {
    output.set(p, cursor);
    cursor += p.length;
  }
  for (const p of centralParts) {
    output.set(p, cursor);
    cursor += p.length;
  }
  output.set(eocd, cursor);
  return output;
}

interface DocxParagraphSpec {
  text: string;
  bold?: boolean;
  italic?: boolean;
  fontSizeHalfPt?: number; // 24 = 12pt
  align?: "left" | "center" | "both";
  hangingIndentTwips?: number; // 720 = 0.5 inch (1.27 cm) para APA
  spaceBeforeTwips?: number;
  spaceAfterTwips?: number;
  pageBreakBefore?: boolean;
  leadBoldPrefix?: string;
}

function buildDocxParagraphXml(spec: DocxParagraphSpec, fontFamily: AcademicFontFamily): string {
  const sz = spec.fontSizeHalfPt ?? 24;
  const pPrParts: string[] = [
    `<w:spacing w:line="480" w:lineRule="auto"${
      spec.spaceBeforeTwips ? ` w:before="${spec.spaceBeforeTwips}"` : ""
    }${spec.spaceAfterTwips !== undefined ? ` w:after="${spec.spaceAfterTwips}"` : ` w:after="120"`}/>`,
  ];

  if (spec.align) {
    pPrParts.push(`<w:jc w:val="${spec.align}"/>`);
  }
  if (spec.hangingIndentTwips) {
    pPrParts.push(
      `<w:ind w:left="${spec.hangingIndentTwips}" w:hanging="${spec.hangingIndentTwips}"/>`
    );
  }
  if (spec.pageBreakBefore) {
    pPrParts.push(`<w:pageBreakBefore/>`);
  }

  const makeRun = (txt: string, bold?: boolean, italic?: boolean) => {
    const rPrParts = [
      `<w:rFonts w:ascii="${fontFamily}" w:hAnsi="${fontFamily}" w:cs="${fontFamily}"/>`,
      `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`,
    ];
    if (bold) rPrParts.push("<w:b/>");
    if (italic) rPrParts.push("<w:i/>");
    return `<w:r><w:rPr>${rPrParts.join("")}</w:rPr><w:t xml:space="preserve">${xmlEscape(
      txt
    )}</w:t></w:r>`;
  };

  const runs: string[] = [];
  if (spec.leadBoldPrefix) {
    runs.push(makeRun(spec.leadBoldPrefix, true, false));
  }
  runs.push(makeRun(spec.text, spec.bold, spec.italic));

  return `<w:p><w:pPr>${pPrParts.join("")}</w:pPr>${runs.join("")}</w:p>`;
}

/**
 * Construye el binario .docx (OOXML estándar) con formato académico:
 * - Fuente Times New Roman o Arial 12 pt
 * - Interlineado doble (480 twips = 2.0)
 * - Márgenes de 2.54 cm (1440 twips = 1 pulgada) en los 4 lados
 * - Sangría francesa automática para referencias en formato APA 7.ª
 */
export function buildManuscriptDocxBytes(
  manuscript: ManuscriptProject,
  references: ManuscriptReference[],
  options: ManuscriptExportOptions
): Uint8Array {
  const citationCtx = buildManuscriptCitationContext(manuscript, references);
  const isEn = manuscript.language === "en";
  const isProtocol = manuscript.studyDesign === "protocol";
  const fontFamily = options.fontFamily;
  const paragraphs: DocxParagraphSpec[] = [];

  const pushMultiLine = (raw: string, align: "left" | "both" = "both") => {
    const rendered = renderTextWithCitations(raw || "", citationCtx);
    const blocks = rendered
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);
    for (const block of blocks) {
      paragraphs.push({
        text: block.replace(/\n+/g, " "),
        align,
      });
    }
  };

  // Título principal
  paragraphs.push({
    text: manuscript.title || (isEn ? "Untitled Manuscript" : "Manuscrito sin título"),
    bold: true,
    fontSizeHalfPt: 28,
    align: "center",
    spaceAfterTwips: 240,
  });

  if (options.includeTutorNotes) {
    paragraphs.push({
      text: `GUÍA DE ESTUDIO CON NOTAS DEL TUTOR · Diseño: ${
        STUDY_DESIGN_LABELS[manuscript.studyDesign].name
      } (${STUDY_DESIGN_LABELS[manuscript.studyDesign].guideline}) · Normativa: ${
        CITATION_STYLE_LABELS[manuscript.citationStyle]
      }`,
      italic: true,
      align: "center",
      spaceAfterTwips: 240,
    });
  }

  // Resumen estructurado
  const abs = manuscript.structuredAbstract;
  const hasAbstract = Boolean(
    abs.background.trim() ||
      abs.methods.trim() ||
      abs.results.trim() ||
      abs.conclusions.trim()
  );
  if (hasAbstract) {
    paragraphs.push({
      text: isEn ? "ABSTRACT" : "RESUMEN",
      bold: true,
      spaceBeforeTwips: 200,
      spaceAfterTwips: 120,
    });
    if (abs.background.trim()) {
      paragraphs.push({
        leadBoldPrefix: isEn ? "Background: " : "Antecedentes: ",
        text: renderTextWithCitations(abs.background.trim(), citationCtx),
        align: "both",
      });
    }
    if (abs.methods.trim()) {
      paragraphs.push({
        leadBoldPrefix: isEn ? "Methods: " : "Métodos: ",
        text: renderTextWithCitations(abs.methods.trim(), citationCtx),
        align: "both",
      });
    }
    if (abs.results.trim()) {
      paragraphs.push({
        leadBoldPrefix: isEn ? "Results: " : "Resultados: ",
        text: renderTextWithCitations(abs.results.trim(), citationCtx),
        align: "both",
      });
    }
    if (abs.conclusions.trim()) {
      paragraphs.push({
        leadBoldPrefix: isEn ? "Conclusions: " : "Conclusiones: ",
        text: renderTextWithCitations(abs.conclusions.trim(), citationCtx),
        align: "both",
      });
    }
  }

  // Palabras clave DeCS / MeSH
  if (manuscript.keywordsDeCS.length > 0) {
    paragraphs.push({
      leadBoldPrefix: "Palabras clave (DeCS): ",
      text: manuscript.keywordsDeCS.join("; ") + ".",
    });
  }
  if (manuscript.keywordsMeSH.length > 0) {
    paragraphs.push({
      leadBoldPrefix: "Keywords (MeSH): ",
      text: manuscript.keywordsMeSH.join("; ") + ".",
    });
  }

  // Secciones del manuscrito (IMRyD o Protocolo)
  const sectionHeadings: Record<string, { es: string; en: string; protocol: string }> = {
    introduction: {
      es: "INTRODUCCIÓN",
      en: "INTRODUCTION",
      protocol: "PLANTEAMIENTO DEL PROBLEMA, MARCO TEÓRICO Y OBJETIVOS",
    },
    methods: {
      es: "MATERIALES Y MÉTODOS",
      en: "MATERIALS AND METHODS",
      protocol: "DISEÑO METODOLÓGICO, VARIABLES Y ASPECTOS ÉTICOS",
    },
    results: {
      es: "RESULTADOS",
      en: "RESULTS",
      protocol: "RESULTADOS ESPERADOS Y CRONOGRAMA",
    },
    discussion: {
      es: "DISCUSIÓN",
      en: "DISCUSSION",
      protocol: "IMPACTO ESPERADO, LIMITACIONES ANTICIPADAS Y DIFUSIÓN",
    },
  };

  for (const key of MANUSCRIPT_SECTION_ORDER) {
    if (key === "title_abstract") continue;
    const sec = manuscript.sections[key];
    const heading = isProtocol
      ? sectionHeadings[key].protocol
      : isEn
        ? sectionHeadings[key].en
        : sectionHeadings[key].es;

    paragraphs.push({
      text: heading,
      bold: true,
      spaceBeforeTwips: 240,
      spaceAfterTwips: 120,
    });

    if (sec?.content?.trim()) {
      pushMultiLine(sec.content, "both");
    } else {
      paragraphs.push({
        text: isEn ? "[Section pending completion]" : "[Sección pendiente de redacción]",
        italic: true,
      });
    }
  }

  // Referencias bibliográficas formateadas según la normativa elegida
  paragraphs.push({
    text: isEn ? "REFERENCES" : "REFERENCIAS BIBLIOGRÁFICAS",
    bold: true,
    pageBreakBefore: true,
    spaceAfterTwips: 180,
  });

  if (citationCtx.bibliography.length === 0) {
    paragraphs.push({
      text: isEn
        ? "No references added to the project library."
        : "No se han cargado referencias en la biblioteca del proyecto.",
      italic: true,
    });
  } else {
    const useHanging = manuscript.citationStyle === "apa";
    for (const entry of citationCtx.bibliography) {
      paragraphs.push({
        text: entry.formattedCitation,
        hangingIndentTwips: useHanging ? 720 : undefined,
        align: "left",
      });
    }
  }

  // Anexo pedagógico opcional (Guía de estudio con notas del tutor)
  if (options.includeTutorNotes) {
    paragraphs.push({
      text: "ANEXO PEDAGÓGICO: GUÍA DE ESTUDIO Y NOTAS DEL TUTOR",
      bold: true,
      pageBreakBefore: true,
      spaceAfterTwips: 180,
    });

    // Estado del checklist EQUATOR
    const items = EQUATOR_CHECKLISTS[manuscript.studyDesign];
    paragraphs.push({
      text: `Checklist ${STUDY_DESIGN_LABELS[manuscript.studyDesign].guideline}`,
      bold: true,
      spaceBeforeTwips: 120,
    });
    for (const item of items) {
      const status = manuscript.checklist[item.id]?.status ?? "pending";
      const statusLabel =
        status === "completed"
          ? "[CUMPLIDO]"
          : status === "in_progress"
            ? "[EN PROGRESO]"
            : status === "not_applicable"
              ? "[NO APLICA]"
              : "[PENDIENTE]";
      paragraphs.push({
        leadBoldPrefix: `${statusLabel} Ítem ${item.number} (${item.title}): `,
        text:
          manuscript.explanationLevel === "avanzado"
            ? item.whatToIncludeAdvanced
            : item.whatToIncludeFundamental,
      });
    }

    // Desglose por sección: respuestas socráticas e interacciones del tutor
    for (const key of MANUSCRIPT_SECTION_ORDER) {
      const sec = manuscript.sections[key];
      const bp = SECTION_BLUEPRINTS[key];
      const hasSocratic = Object.values(sec?.socraticAnswers ?? {}).some((v) => v.trim());
      const latestTutor = sec?.tutorHistory?.[0];
      if (!hasSocratic && !latestTutor) continue;

      paragraphs.push({
        text: `Notas del Tutor — ${bp.title}`,
        bold: true,
        spaceBeforeTwips: 200,
      });

      if (hasSocratic) {
        for (const q of bp.socraticQuestions[manuscript.studyDesign]) {
          const ans = sec.socraticAnswers[q.id]?.trim();
          if (ans) {
            paragraphs.push({
              leadBoldPrefix: `Pregunta guía (${q.label}): `,
              text: ans,
            });
          }
        }
      }

      if (latestTutor) {
        if (latestTutor.structuralLogic.length > 0) {
          paragraphs.push({
            leadBoldPrefix: "Lógica estructural aplicada: ",
            text: latestTutor.structuralLogic.join(" | "),
          });
        }
        if (latestTutor.normativeRulesApplied.length > 0) {
          paragraphs.push({
            leadBoldPrefix: "Reglas normativas cumplidas: ",
            text: latestTutor.normativeRulesApplied.join(" | "),
          });
        }
        for (const diff of latestTutor.changesComparison) {
          paragraphs.push({
            leadBoldPrefix: `Antes vs. Después (${diff.category}): `,
            text: `"${diff.original}" → "${diff.revised}". Razón científica: ${diff.scientificReason}`,
          });
        }
      }
    }
  }

  const bodyXml = paragraphs.map((p) => buildDocxParagraphXml(p, fontFamily)).join("");

  // Márgenes exactos de 2.54 cm = 1440 twips (1 pulgada), tamaño carta/A4 estándar
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${fontFamily}" w:hAnsi="${fontFamily}" w:cs="${fontFamily}"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:line="480" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
</w:styles>`;

  return buildZipArchive([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: relsXml },
    { name: "word/_rels/document.xml.rels", content: docRelsXml },
    { name: "word/styles.xml", content: stylesXml },
    { name: "word/document.xml", content: documentXml },
  ]);
}

export function buildManuscriptMarkdown(
  manuscript: ManuscriptProject,
  references: ManuscriptReference[],
  includeTutorNotes: boolean
): string {
  const ctx = buildManuscriptCitationContext(manuscript, references);
  const isEn = manuscript.language === "en";
  const lines: string[] = [];

  lines.push(`# ${manuscript.title || "Manuscrito Científico"}`);
  lines.push("");

  const abs = manuscript.structuredAbstract;
  if (abs.background || abs.methods || abs.results || abs.conclusions) {
    lines.push(`## ${isEn ? "Abstract" : "Resumen"}`);
    lines.push("");
    if (abs.background.trim()) {
      lines.push(
        `**${isEn ? "Background" : "Antecedentes"}:** ${renderTextWithCitations(abs.background, ctx)}`
      );
      lines.push("");
    }
    if (abs.methods.trim()) {
      lines.push(
        `**${isEn ? "Methods" : "Métodos"}:** ${renderTextWithCitations(abs.methods, ctx)}`
      );
      lines.push("");
    }
    if (abs.results.trim()) {
      lines.push(
        `**${isEn ? "Results" : "Resultados"}:** ${renderTextWithCitations(abs.results, ctx)}`
      );
      lines.push("");
    }
    if (abs.conclusions.trim()) {
      lines.push(
        `**${isEn ? "Conclusions" : "Conclusiones"}:** ${renderTextWithCitations(abs.conclusions, ctx)}`
      );
      lines.push("");
    }
  }

  if (manuscript.keywordsDeCS.length > 0) {
    lines.push(`**Palabras clave (DeCS):** ${manuscript.keywordsDeCS.join("; ")}.`);
    lines.push("");
  }
  if (manuscript.keywordsMeSH.length > 0) {
    lines.push(`**Keywords (MeSH):** ${manuscript.keywordsMeSH.join("; ")}.`);
    lines.push("");
  }

  for (const key of MANUSCRIPT_SECTION_ORDER) {
    if (key === "title_abstract") continue;
    const bp = SECTION_BLUEPRINTS[key];
    const heading =
      manuscript.studyDesign === "protocol" ? bp.protocolTitle : bp.title;
    lines.push(`## ${heading}`);
    lines.push("");
    const text = renderTextWithCitations(manuscript.sections[key]?.content || "", ctx);
    lines.push(text || "_Pendiente de redacción_");
    lines.push("");
  }

  lines.push(`## ${isEn ? "References" : "Referencias Bibliográficas"} (${CITATION_STYLE_LABELS[manuscript.citationStyle]})`);
  lines.push("");
  for (const entry of ctx.bibliography) {
    lines.push(
      manuscript.citationStyle === "apa"
        ? `- ${entry.formattedCitation}`
        : entry.formattedCitation
    );
  }

  if (includeTutorNotes) {
    lines.push("");
    lines.push("---");
    lines.push("");
    lines.push("## Anexo Pedagógico: Notas del Tutor y Checklist EQUATOR");
    lines.push("");
    for (const item of EQUATOR_CHECKLISTS[manuscript.studyDesign]) {
      const st = manuscript.checklist[item.id]?.status ?? "pending";
      const mark = st === "completed" ? "x" : " ";
      lines.push(`- [${mark}] **Ítem ${item.number} (${item.title})**: ${item.whatToIncludeFundamental}`);
    }
    for (const key of MANUSCRIPT_SECTION_ORDER) {
      const latest = manuscript.sections[key]?.tutorHistory?.[0];
      if (!latest) continue;
      lines.push("");
      lines.push(`### Desglose Didáctico — ${SECTION_BLUEPRINTS[key].shortLabel}`);
      for (const l of latest.structuralLogic) lines.push(`- **Estructura:** ${l}`);
      for (const r of latest.normativeRulesApplied) lines.push(`- **Normativa:** ${r}`);
      for (const c of latest.changesComparison) {
        lines.push(`- **Antes → Después:** "${c.original}" → "${c.revised}" (${c.scientificReason})`);
      }
    }
  }

  return lines.join("\n");
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadManuscriptDocx(
  manuscript: ManuscriptProject,
  references: ManuscriptReference[],
  options: ManuscriptExportOptions
) {
  const bytes = buildManuscriptDocxBytes(manuscript, references, options);
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const suffix = options.includeTutorNotes ? "_GUIA_TUTOR" : "_MANUSCRITO_LIMPIO";
  const filename = `${slugifyFilename(manuscript.title)}${suffix}_${new Date()
    .toISOString()
    .slice(0, 10)}.docx`;
  triggerDownload(blob, filename);
}

export function downloadManuscriptMarkdown(
  manuscript: ManuscriptProject,
  references: ManuscriptReference[],
  includeTutorNotes: boolean
) {
  const md = buildManuscriptMarkdown(manuscript, references, includeTutorNotes);
  const blob = new Blob(["\uFEFF" + md], { type: "text/markdown;charset=utf-8" });
  const suffix = includeTutorNotes ? "_GUIA_TUTOR" : "_MANUSCRITO_LIMPIO";
  const filename = `${slugifyFilename(manuscript.title)}${suffix}_${new Date()
    .toISOString()
    .slice(0, 10)}.md`;
  triggerDownload(blob, filename);
}

/**
 * Abre una vista de impresión PDF académica lista para guardar como PDF
 * (márgenes 2.54 cm, 12 pt Times New Roman o Arial, interlineado doble, sangría francesa APA).
 */
export function openPrintableAcademicPdf(
  manuscript: ManuscriptProject,
  references: ManuscriptReference[],
  options: ManuscriptExportOptions
) {
  if (typeof window === "undefined") return;
  const ctx = buildManuscriptCitationContext(manuscript, references);
  const isEn = manuscript.language === "en";
  const abs = manuscript.structuredAbstract;
  const fontCss =
    options.fontFamily === "Arial"
      ? '"Arial", Helvetica, sans-serif'
      : '"Times New Roman", Times, serif';

  const sectionsHtml = MANUSCRIPT_SECTION_ORDER.filter((k) => k !== "title_abstract")
    .map((key) => {
      const bp = SECTION_BLUEPRINTS[key];
      const heading = manuscript.studyDesign === "protocol" ? bp.protocolTitle : bp.title;
      const rendered = renderTextWithCitations(manuscript.sections[key]?.content || "", ctx);
      const paras = rendered
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => `<p>${htmlEscape(p).replace(/\n/g, "<br/>")}</p>`)
        .join("");
      return `<h2>${htmlEscape(heading)}</h2>${paras || "<p><em>Pendiente de redacción</em></p>"}`;
    })
    .join("");

  const refsHtml = ctx.bibliography
    .map(
      (entry) =>
        `<p class="${manuscript.citationStyle === "apa" ? "apa-ref" : "num-ref"}">${htmlEscape(
          entry.formattedCitation
        )}</p>`
    )
    .join("");

  const tutorHtml = options.includeTutorNotes
    ? `<div class="page-break"></div>
       <h2>Anexo Pedagógico: Notas del Tutor y Checklist ${htmlEscape(
         STUDY_DESIGN_LABELS[manuscript.studyDesign].guideline
       )}</h2>
       ${EQUATOR_CHECKLISTS[manuscript.studyDesign]
         .map((item) => {
           const st = manuscript.checklist[item.id]?.status ?? "pending";
           return `<p><strong>[${st.toUpperCase()}] Ítem ${htmlEscape(item.number)} — ${htmlEscape(
             item.title
           )}:</strong> ${htmlEscape(item.whatToIncludeFundamental)}</p>`;
         })
         .join("")}`
    : "";

  const html = `<!doctype html>
<html lang="${manuscript.language}">
<head>
<meta charset="utf-8"/>
<title>${htmlEscape(manuscript.title || "Manuscrito Científico")}</title>
<style>
  @page { size: A4; margin: 2.54cm; }
  body {
    font-family: ${fontCss};
    font-size: 12pt;
    line-height: 2;
    color: #000;
    margin: 0;
    padding: 0;
  }
  h1 { font-size: 14pt; text-align: center; margin-bottom: 18pt; }
  h2 { font-size: 12pt; text-transform: uppercase; margin-top: 18pt; margin-bottom: 6pt; }
  p { text-align: justify; margin: 0 0 10pt 0; }
  .apa-ref { text-align: left; padding-left: 1.27cm; text-indent: -1.27cm; }
  .num-ref { text-align: left; }
  .page-break { page-break-before: always; }
</style>
</head>
<body>
  <h1>${htmlEscape(manuscript.title || "Manuscrito Científico")}</h1>
  ${
    abs.background || abs.methods || abs.results || abs.conclusions
      ? `<h2>${isEn ? "Abstract" : "Resumen"}</h2>
         ${abs.background ? `<p><strong>${isEn ? "Background" : "Antecedentes"}:</strong> ${htmlEscape(renderTextWithCitations(abs.background, ctx))}</p>` : ""}
         ${abs.methods ? `<p><strong>${isEn ? "Methods" : "Métodos"}:</strong> ${htmlEscape(renderTextWithCitations(abs.methods, ctx))}</p>` : ""}
         ${abs.results ? `<p><strong>${isEn ? "Results" : "Resultados"}:</strong> ${htmlEscape(renderTextWithCitations(abs.results, ctx))}</p>` : ""}
         ${abs.conclusions ? `<p><strong>${isEn ? "Conclusions" : "Conclusiones"}:</strong> ${htmlEscape(renderTextWithCitations(abs.conclusions, ctx))}</p>` : ""}`
      : ""
  }
  ${manuscript.keywordsDeCS.length ? `<p><strong>Palabras clave (DeCS):</strong> ${htmlEscape(manuscript.keywordsDeCS.join("; "))}.</p>` : ""}
  ${manuscript.keywordsMeSH.length ? `<p><strong>Keywords (MeSH):</strong> ${htmlEscape(manuscript.keywordsMeSH.join("; "))}.</p>` : ""}
  ${sectionsHtml}
  <div class="page-break"></div>
  <h2>${isEn ? "References" : "Referencias Bibliográficas"}</h2>
  ${refsHtml || "<p><em>Sin referencias cargadas.</em></p>"}
  ${tutorHtml}
</body>
</html>`;

  const printWin = window.open("", "_blank", "width=900,height=750");
  if (!printWin) return;
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => {
    printWin.print();
  }, 300);
}
