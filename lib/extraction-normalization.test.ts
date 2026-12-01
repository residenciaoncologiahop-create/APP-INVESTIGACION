import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  executeClinicalExtraction,
  normalizeCategoricalOptionValue,
  normalizeExtractions,
} from "./extract-service";
import { buildGeminiResponseSchema } from "./schema-builder";
import { ONCOLOGY_TEMPLATE_BLOCKS } from "./templates";
import type { StudyVariable } from "./types";

const NOW = "2026-11-27T12:00:00.000Z";

function makeVar(
  partial: Partial<StudyVariable> &
    Pick<StudyVariable, "technicalName" | "label" | "type">
): StudyVariable {
  return {
    id: `var-${partial.technicalName}`,
    studyId: "study-norm",
    section: "enfermedad",
    options: [],
    aiInstruction: "",
    missingValue: "NR",
    order: 0,
    createdAt: NOW,
    ...partial,
  };
}

const VAR_EDAD = makeVar({
  technicalName: "edad_diagnostico",
  label: "Edad al diagnóstico",
  section: "demografia",
  type: "numeric",
  unit: "años",
});

const VAR_SEXO = makeVar({
  technicalName: "sexo",
  label: "Sexo biológico",
  section: "demografia",
  type: "categorical_single",
  options: ["Femenino", "Masculino"],
});

const VAR_ECOG = makeVar({
  technicalName: "ecog_basal",
  label: "ECOG al diagnóstico",
  section: "demografia",
  type: "categorical_single",
  options: ["0", "1", "2", "3", "4"],
});

const VAR_GRADO = makeVar({
  technicalName: "grado_histologico",
  label: "Grado histológico",
  section: "enfermedad",
  type: "categorical_single",
  options: [
    "G1 (Bien diferenciado)",
    "G2 (Moderadamente diferenciado)",
    "G3 (Pobremente diferenciado)",
    "G4 (Indiferenciado)",
  ],
});

const VAR_ESTADIO = makeVar({
  technicalName: "estadio_tnm",
  label: "Estadio agrupado al diagnóstico (AJCC 8va)",
  type: "categorical_single",
  options: ["I", "II", "III", "IV"],
});

const VAR_SUBESTADIO = makeVar({
  technicalName: "subestadio_ajcc",
  label: "Subestadio al diagnóstico (AJCC 8va)",
  type: "categorical_single",
  options: [
    "I",
    "IA",
    "IB",
    "IC",
    "II",
    "IIA",
    "IIB",
    "IIC",
    "III",
    "IIIA",
    "IIIB",
    "IIIC",
    "IV",
    "IVA",
    "IVB",
    "IVC",
    "No especificado",
    "No informado",
  ],
});

const VAR_TNM_CLINICO = makeVar({
  technicalName: "tnm_clinico",
  label: "TNM clínico (cTNM)",
  type: "text",
});

const VAR_TNM_PATOLOGICO = makeVar({
  technicalName: "tnm_patologico",
  label: "TNM patológico (pTNM)",
  type: "text",
});

const VAR_METASTASIS = makeVar({
  technicalName: "sitios_metastasis",
  label: "Sitios de metástasis al diagnóstico",
  type: "categorical_multiple",
  options: [
    "Hígado",
    "Hueso",
    "SNC / Cerebro",
    "Pulmón contralateral",
    "Suprarrenal",
    "Pleura",
    "Ganglios a distancia",
    "Peritoneo",
  ],
});

const VAR_TOXICIDAD = makeVar({
  technicalName: "toxicidad_g3_mas",
  label: "Toxicidad Grado >=3",
  section: "tratamiento",
  type: "boolean",
});

describe("Normalización categórica y de arrays vacíos (lib/extract-service)", () => {
  it("convierte ECOG numérico 1 y 'ECOG 1' a la opción canónica '1' sin alterar variables numéricas", () => {
    const { normalized } = normalizeExtractions([VAR_EDAD, VAR_ECOG], {
      edad_diagnostico: {
        value: 62,
        status: "extracted",
        confidence: "alta",
        evidence_quote: "Paciente de 62 años",
        source_document: "DOC-01",
        reasoning: null,
      },
      ecog_basal: {
        value: 1,
        status: "extracted",
        confidence: "alta",
        evidence_quote: "ECOG 1",
        source_document: "DOC-01",
        reasoning: null,
      },
    });

    assert.equal(typeof normalized.edad_diagnostico.value, "number");
    assert.equal(normalized.edad_diagnostico.value, 62);
    assert.equal(typeof normalized.ecog_basal.value, "string");
    assert.equal(normalized.ecog_basal.value, "1");
    assert.equal(normalized.ecog_basal.status, "extracted");

    const ecogText = normalizeCategoricalOptionValue(
      "  ECOG 1 ",
      VAR_ECOG.options,
      "categorical_single"
    );
    assert.equal(ecogText.value, "1");
    assert.equal(ecogText.isUnmapped, false);
  });

  it("mapea 'G2' a la opción canónica 'G2 (Moderadamente diferenciado)'", () => {
    const { normalized } = normalizeExtractions([VAR_GRADO], {
      grado_histologico: {
        value: "G2",
        status: "extracted",
        confidence: "alta",
        evidence_quote: "Adenocarcinoma G2",
        source_document: "DOC-01",
        reasoning: null,
      },
    });

    assert.equal(normalized.grado_histologico.value, "G2 (Moderadamente diferenciado)");
    assert.equal(normalized.grado_histologico.status, "extracted");
    assert.equal(normalized.grado_histologico.confidence, "alta");
  });

  it("normaliza 'femenino' / 'Mujer' -> 'Femenino' y 'masculino' / 'Varón' -> 'Masculino'", () => {
    assert.deepEqual(
      normalizeCategoricalOptionValue("femenino", VAR_SEXO.options, "categorical_single"),
      { value: "Femenino", isUnmapped: false }
    );
    assert.deepEqual(
      normalizeCategoricalOptionValue("Mujer", VAR_SEXO.options, "categorical_single"),
      { value: "Femenino", isUnmapped: false }
    );
    assert.deepEqual(
      normalizeCategoricalOptionValue("masculino", VAR_SEXO.options, "categorical_single"),
      { value: "Masculino", isUnmapped: false }
    );
    assert.deepEqual(
      normalizeCategoricalOptionValue("Varón", VAR_SEXO.options, "categorical_single"),
      { value: "Masculino", isUnmapped: false }
    );
  });

  it("conserva un valor desconocido fuera de catálogo para revisión sin convertirlo a NR", () => {
    const { normalized } = normalizeExtractions([VAR_GRADO], {
      grado_histologico: {
        value: "GX indeterminado",
        status: "extracted",
        confidence: "alta",
        evidence_quote: "Grado histológico GX indeterminado",
        source_document: "DOC-01",
        reasoning: null,
      },
    });

    assert.equal(normalized.grado_histologico.status, "extracted");
    assert.equal(normalized.grado_histologico.value, "GX indeterminado");
    assert.equal(normalized.grado_histologico.confidence, "baja");
    assert.match(normalized.grado_histologico.reasoning || "", /fuera de catálogo/i);
    assert.equal(
      normalized.grado_histologico.evidence_quote,
      "Grado histológico GX indeterminado"
    );
  });

  it("convierte valor null a status missing (NR) y nunca fabrica un valor", () => {
    const { normalized } = normalizeExtractions([VAR_SEXO], {
      sexo: {
        value: null,
        status: "missing",
        confidence: "baja",
        evidence_quote: null,
        source_document: null,
        reasoning: "No se consigna sexo en el informe.",
      },
    });

    assert.equal(normalized.sexo.status, "missing");
    assert.equal(normalized.sexo.value, null);
    assert.equal(normalized.sexo.reasoning, "No se consigna sexo en el informe.");
  });

  it("normaliza categorical_multiple [] a status missing y value null conservando reasoning, sin inferir M0", () => {
    const { normalized } = normalizeExtractions(
      [VAR_METASTASIS, VAR_TNM_CLINICO, VAR_TNM_PATOLOGICO],
      {
        sitios_metastasis: {
          value: [],
          status: "extracted",
          confidence: "media",
          evidence_quote: null,
          source_document: null,
          reasoning: "No se mencionan lesiones metastásicas en el informe.",
        },
        tnm_clinico: {
          value: null,
          status: "missing",
          confidence: "baja",
          evidence_quote: null,
          source_document: null,
          reasoning: null,
        },
        tnm_patologico: {
          value: null,
          status: "missing",
          confidence: "baja",
          evidence_quote: null,
          source_document: null,
          reasoning: null,
        },
      }
    );

    assert.equal(normalized.sitios_metastasis.status, "missing");
    assert.equal(normalized.sitios_metastasis.value, null);
    assert.equal(
      normalized.sitios_metastasis.reasoning,
      "No se mencionan lesiones metastásicas en el informe."
    );
    // Nunca inferir M0 por ausencia de sitios metastásicos
    assert.equal(normalized.tnm_clinico.status, "missing");
    assert.equal(normalized.tnm_clinico.value, null);
    assert.equal(normalized.tnm_patologico.status, "missing");
    assert.equal(normalized.tnm_patologico.value, null);
  });
});

describe("Estadio AJCC, subestadio y TNM clínico/patológico", () => {
  it("conserva estadio IIA como IIA en subestadio_ajcc y II en estadio_tnm", async () => {
    const result = await executeClinicalExtraction(
      {
        studyName: "Cohorte Pulmón",
        model: "gemini-2.5-flash",
        apiKey: "test-gemini-key-placeholder",
        redactionEnabled: true,
        redactionConfirmed: true,
        variables: [VAR_ESTADIO, VAR_SUBESTADIO, VAR_TNM_CLINICO],
        documents: [
          {
            id: "doc-1",
            filename: "DOC-01",
            category: "epicrisis",
            redactedText:
              "Paciente [REDACTADO] con diagnóstico de adenocarcinoma estadio IIA (cT2N0M0).",
            redactionConfirmed: true,
          },
        ],
      },
      {
        generateContent: async () => ({
          text: JSON.stringify({
            extractions: {
              estadio_tnm: {
                value: "II",
                status: "extracted",
                confidence: "alta",
                evidence_quote: "estadio IIA (cT2N0M0)",
                source_document: "DOC-01",
                reasoning: null,
              },
              subestadio_ajcc: {
                value: "IIA",
                status: "extracted",
                confidence: "alta",
                evidence_quote: "estadio IIA (cT2N0M0)",
                source_document: "DOC-01",
                reasoning: null,
              },
              tnm_clinico: {
                value: "cT2N0M0",
                status: "extracted",
                confidence: "alta",
                evidence_quote: "estadio IIA (cT2N0M0)",
                source_document: "DOC-01",
                reasoning: null,
              },
            },
          }),
        }),
      }
    );

    assert.equal(result.status, 200);
    assert.ok("extractions" in result.body);
    assert.equal(result.body.extractions.estadio_tnm.value, "II");
    assert.equal(result.body.extractions.subestadio_ajcc.value, "IIA");
    assert.equal(result.body.extractions.tnm_clinico.value, "cT2N0M0");
  });

  it("estadio II sin subestadio explícito mantiene subestadio_ajcc en missing (NR) y no infiere IIA", () => {
    const { normalized } = normalizeExtractions(
      [VAR_ESTADIO, VAR_SUBESTADIO, VAR_TNM_CLINICO],
      {
        estadio_tnm: {
          value: "II",
          status: "extracted",
          confidence: "alta",
          evidence_quote: "Estadio II al diagnóstico",
          source_document: "DOC-01",
          reasoning: null,
        },
        subestadio_ajcc: {
          value: null,
          status: "missing",
          confidence: "baja",
          evidence_quote: null,
          source_document: null,
          reasoning: "Solo figura estadio agrupado II sin subestadio explícito.",
        },
        tnm_clinico: {
          value: null,
          status: "missing",
          confidence: "baja",
          evidence_quote: null,
          source_document: null,
          reasoning: null,
        },
      }
    );

    assert.equal(normalized.estadio_tnm.value, "II");
    assert.equal(normalized.subestadio_ajcc.status, "missing");
    assert.equal(normalized.subestadio_ajcc.value, null);
    assert.equal(normalized.tnm_clinico.status, "missing");
    assert.equal(normalized.tnm_clinico.value, null);
  });

  it("conserva cTNM y pTNM independientemente respetando los prefijos c y p", () => {
    const { normalized } = normalizeExtractions(
      [VAR_TNM_CLINICO, VAR_TNM_PATOLOGICO],
      {
        tnm_clinico: {
          value: "cT2N0M0",
          status: "extracted",
          confidence: "alta",
          evidence_quote: "Estadificación clínica inicial cT2N0M0",
          source_document: "DOC-01",
          reasoning: null,
        },
        tnm_patologico: {
          value: "pT2N1M0",
          status: "extracted",
          confidence: "alta",
          evidence_quote: "Anatomía patológica quirúrgica: pT2N1M0",
          source_document: "DOC-02",
          reasoning: null,
        },
      }
    );

    assert.equal(normalized.tnm_clinico.value, "cT2N0M0");
    assert.equal(normalized.tnm_patologico.value, "pT2N1M0");
    assert.notEqual(normalized.tnm_clinico.value, normalized.tnm_patologico.value);
  });

  it("la plantilla tpl-enfermedad incluye estadio_tnm, subestadio_ajcc, tnm_clinico y tnm_patologico con sus opciones exactas", () => {
    const enfBlock = ONCOLOGY_TEMPLATE_BLOCKS.find((b) => b.id === "tpl-enfermedad");
    assert.ok(enfBlock);

    const byName = new Map(enfBlock.variables.map((v) => [v.technicalName, v]));
    assert.deepEqual(byName.get("estadio_tnm")?.options, ["I", "II", "III", "IV"]);
    assert.deepEqual(byName.get("subestadio_ajcc")?.options, [
      "I",
      "IA",
      "IB",
      "IC",
      "II",
      "IIA",
      "IIB",
      "IIC",
      "III",
      "IIIA",
      "IIIB",
      "IIIC",
      "IV",
      "IVA",
      "IVB",
      "IVC",
      "No especificado",
      "No informado",
    ]);
    assert.equal(byName.get("tnm_clinico")?.type, "text");
    assert.equal(byName.get("tnm_patologico")?.type, "text");
  });
});

describe("JSON Schema anulable con anyOf (lib/schema-builder)", () => {
  it("genera anyOf con rama string+enum y rama null para categorical_single y boolean", () => {
    const schema = buildGeminiResponseSchema([VAR_SEXO, VAR_TOXICIDAD, VAR_EDAD]);
    const props = schema.properties?.extractions?.properties;
    assert.ok(props);

    const sexoValueSchema = props.sexo.properties?.value;
    assert.ok(sexoValueSchema?.anyOf);
    assert.equal(sexoValueSchema.type, undefined);
    assert.equal(sexoValueSchema.enum, undefined);
    assert.deepEqual(sexoValueSchema.anyOf, [
      { type: "string", enum: ["Femenino", "Masculino"] },
      { type: "null" },
    ]);

    const toxValueSchema = props.toxicidad_g3_mas.properties?.value;
    assert.ok(toxValueSchema?.anyOf);
    assert.equal(toxValueSchema.type, undefined);
    assert.deepEqual(toxValueSchema.anyOf, [
      { type: "string", enum: ["Sí", "No", "Desconocido"] },
      { type: "null" },
    ]);

    const edadValueSchema = props.edad_diagnostico.properties?.value;
    assert.deepEqual(edadValueSchema?.type, ["number", "null"]);
  });
});
