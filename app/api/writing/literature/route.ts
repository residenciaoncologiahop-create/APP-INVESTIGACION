import { NextResponse } from "next/server";
import {
  getClientRateLimitKey,
  InstanceRateAndConcurrencyLimiter,
  readAndParseBoundedJson,
  validateJsonContentType,
  validateRequestOrigin,
  verifyRequestAuth,
} from "@/lib/api-security";
import {
  lookupReferenceByIdentifier,
  searchAcademicLiterature,
} from "@/lib/writing/literature-service";
import type { ManuscriptSectionKey, StudyDesignTemplate } from "@/lib/writing/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  Vary: "Origin, Authorization",
} as const;

const literatureLimiter = new InstanceRateAndConcurrencyLimiter({
  windowMs: 60_000,
  maxRequestsPerWindow: 25,
  maxConcurrentPerKey: 3,
  maxTotalConcurrent: 10,
});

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
    const rate = literatureLimiter.checkRateLimit(clientKey);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Límite temporal de búsquedas bibliográficas alcanzado. Esperá unos segundos.",
          code: "rate_limit",
        },
        {
          status: 429,
          headers: { ...NO_STORE_HEADERS, "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

    const parsed = await readAndParseBoundedJson(request, 256 * 1024);
    if (!parsed.ok || typeof parsed.data !== "object" || parsed.data === null) {
      return NextResponse.json(
        { error: parsed.ok ? "Solicitud inválida." : parsed.error, code: "invalid_payload" },
        { status: parsed.ok ? 400 : parsed.status, headers: NO_STORE_HEADERS }
      );
    }

    const slot = literatureLimiter.acquireConcurrency(clientKey);
    if (!slot.allowed) {
      return NextResponse.json(
        { error: "Demasiadas consultas simultáneas. Intentá en unos segundos.", code: "concurrency_limit" },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }
    release = slot.release;

    const body = parsed.data as Record<string, unknown>;
    const action = body.action === "lookup" ? "lookup" : "recommend";

    if (action === "lookup") {
      const doi = typeof body.doi === "string" ? body.doi.trim().slice(0, 180) : undefined;
      const pmid = typeof body.pmid === "string" ? body.pmid.trim().slice(0, 30) : undefined;
      if (!doi && !pmid) {
        return NextResponse.json(
          { error: "Ingresá un DOI o un PMID válido para consultar.", code: "invalid_payload" },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const article = await lookupReferenceByIdentifier({ doi, pmid });
      if (!article) {
        return NextResponse.json(
          {
            error: "No se encontraron metadatos verificados para ese DOI/PMID en Crossref ni PubMed.",
            code: "not_found",
          },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json({ article }, { status: 200, headers: NO_STORE_HEADERS });
    }

    const topic = typeof body.topic === "string" ? body.topic.trim().slice(0, 400) : "";
    const customQuery =
      typeof body.customQuery === "string" ? body.customQuery.trim().slice(0, 400) : undefined;
    const keywords = Array.isArray(body.keywords)
      ? body.keywords
          .filter((k): k is string => typeof k === "string" && k.trim().length > 0)
          .slice(0, 12)
      : [];
    const sectionKey =
      typeof body.sectionKey === "string"
        ? (body.sectionKey as ManuscriptSectionKey)
        : undefined;
    const studyDesign =
      typeof body.studyDesign === "string"
        ? (body.studyDesign as StudyDesignTemplate)
        : undefined;

    if (!topic && !customQuery && keywords.length === 0) {
      return NextResponse.json(
        {
          error: "Indicá un tema, título o término de búsqueda para consultar PubMed, OpenAlex y Crossref.",
          code: "invalid_payload",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const searchResult = await searchAcademicLiterature({
      topic,
      keywords,
      sectionKey,
      studyDesign,
      customQuery,
    });

    return NextResponse.json(searchResult, { status: 200, headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      {
        error: "No se pudo consultar las bases académicas en este momento. Verificá tu conexión e intentá nuevamente.",
        code: "literature_error",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  } finally {
    if (release) release();
  }
}
