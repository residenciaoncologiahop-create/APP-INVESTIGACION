import { NextResponse } from "next/server";
import { classifyAndFormatAiError } from "@/lib/ai-errors";
import {
  getClientRateLimitKey,
  InstanceRateAndConcurrencyLimiter,
  readAndParseBoundedJson,
  validateJsonContentType,
  validateRequestOrigin,
  verifyRequestAuth,
} from "@/lib/api-security";
import {
  executeScientificTutor,
  type TutorRequestBody,
} from "@/lib/writing/tutor-service";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  Vary: "Origin, Authorization",
} as const;

const tutorLimiter = new InstanceRateAndConcurrencyLimiter({
  windowMs: 60_000,
  maxRequestsPerWindow: 20,
  maxConcurrentPerKey: 2,
  maxTotalConcurrent: 6,
});

const VALID_MODES = new Set([
  "guided_build",
  "draft_review",
  "pdf_extract",
  "language_adapt",
]);
const VALID_SECTIONS = new Set([
  "title_abstract",
  "introduction",
  "methods",
  "results",
  "discussion",
]);
const VALID_STYLES = new Set(["vancouver", "apa", "ama"]);
const VALID_DESIGNS = new Set(["strobe", "care", "consort", "prisma", "protocol"]);

export async function POST(request: Request) {
  let release: (() => void) | null = null;
  try {
    const auth = await verifyRequestAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { error: auth.error || "Autenticación requerida.", code: "unauthorized" },
        { status: auth.status, headers: NO_STORE_HEADERS }
      );
    }

    const originCheck = validateRequestOrigin(request);
    if (!originCheck.ok) {
      return NextResponse.json(
        { error: originCheck.error || "Origen no permitido.", code: "forbidden_origin" },
        { status: originCheck.status, headers: NO_STORE_HEADERS }
      );
    }

    const contentTypeCheck = validateJsonContentType(request);
    if (!contentTypeCheck.ok) {
      return NextResponse.json(
        { error: contentTypeCheck.error, code: "unsupported_media_type" },
        { status: contentTypeCheck.status, headers: NO_STORE_HEADERS }
      );
    }

    const clientKey = getClientRateLimitKey(request, auth.principal);
    const rate = tutorLimiter.checkRateLimit(clientKey);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Se alcanzó el límite temporal de consultas al Tutor IA. Esperá unos segundos.",
          code: "rate_limit",
          retryable: true,
        },
        {
          status: 429,
          headers: { ...NO_STORE_HEADERS, "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

    const parsed = await readAndParseBoundedJson(request, 1.5 * 1024 * 1024);
    if (!parsed.ok || typeof parsed.data !== "object" || parsed.data === null) {
      return NextResponse.json(
        { error: parsed.ok ? "Payload inválido." : parsed.error, code: "invalid_payload" },
        { status: parsed.ok ? 400 : parsed.status, headers: NO_STORE_HEADERS }
      );
    }

    const raw = parsed.data as Record<string, unknown>;
    if (
      typeof raw.mode !== "string" ||
      !VALID_MODES.has(raw.mode) ||
      typeof raw.sectionKey !== "string" ||
      !VALID_SECTIONS.has(raw.sectionKey) ||
      typeof raw.citationStyle !== "string" ||
      !VALID_STYLES.has(raw.citationStyle) ||
      typeof raw.studyDesign !== "string" ||
      !VALID_DESIGNS.has(raw.studyDesign)
    ) {
      return NextResponse.json(
        { error: "Parámetros de sección, modo, diseño o normativa inválidos.", code: "invalid_payload" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const slot = tutorLimiter.acquireConcurrency(clientKey);
    if (!slot.allowed) {
      return NextResponse.json(
        { error: "Hay demasiadas solicitudes al Tutor en curso. Intentá nuevamente.", code: "concurrency_limit" },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }
    release = slot.release;

    const payload: TutorRequestBody = {
      mode: raw.mode as TutorRequestBody["mode"],
      manuscriptTitle:
        typeof raw.manuscriptTitle === "string" ? raw.manuscriptTitle.slice(0, 400) : "",
      studyDesign: raw.studyDesign as TutorRequestBody["studyDesign"],
      sectionKey: raw.sectionKey as TutorRequestBody["sectionKey"],
      citationStyle: raw.citationStyle as TutorRequestBody["citationStyle"],
      explanationLevel: raw.explanationLevel === "avanzado" ? "avanzado" : "fundamental",
      language: raw.language === "en" ? "en" : "es",
      socraticAnswers:
        raw.socraticAnswers && typeof raw.socraticAnswers === "object"
          ? (raw.socraticAnswers as Record<string, string>)
          : {},
      currentSectionText:
        typeof raw.currentSectionText === "string"
          ? raw.currentSectionText.slice(0, 40_000)
          : undefined,
      userDraftForReview:
        typeof raw.userDraftForReview === "string"
          ? raw.userDraftForReview.slice(0, 40_000)
          : undefined,
      cohortSummaryContext:
        typeof raw.cohortSummaryContext === "string"
          ? raw.cohortSummaryContext.slice(0, 12_000)
          : undefined,
      pdfQuestion:
        typeof raw.pdfQuestion === "string" ? raw.pdfQuestion.slice(0, 1500) : undefined,
      allowedReferences: Array.isArray(raw.allowedReferences)
        ? (raw.allowedReferences as TutorRequestBody["allowedReferences"]).slice(0, 30)
        : [],
      model: typeof raw.model === "string" ? raw.model.slice(0, 100) : undefined,
      apiKey: typeof raw.apiKey === "string" ? raw.apiKey.slice(0, 256) : undefined,
      forceMock: raw.forceMock === true,
    };

    const result = await executeScientificTutor(payload);
    return NextResponse.json(result.body, {
      status: result.status,
      headers: NO_STORE_HEADERS,
    });
  } catch (err: unknown) {
    const formatted = classifyAndFormatAiError(err);
    return NextResponse.json(
      {
        error: formatted.userMessage,
        technicalDetail: formatted.technicalDetail,
        code: formatted.code,
        retryable: formatted.retryable,
      },
      { status: formatted.status, headers: NO_STORE_HEADERS }
    );
  } finally {
    if (release) release();
  }
}
