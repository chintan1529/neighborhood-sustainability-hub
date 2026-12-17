// ============================================================================
// Public AI request guards
//
// Shared body-size, JSON and image validation for the unauthenticated AI
// endpoints (/api/classify, /api/eco-guide). Keeping the limits here makes the
// behaviour explicit and testable instead of relying on `request.json()`
// accepting an unbounded payload.
// ============================================================================

/** Maximum raw JSON request body (8 MiB). */
export const AI_MAX_JSON_BODY_BYTES = 8 * 1024 * 1024;

/** Maximum decoded image payload (5 MiB). */
export const AI_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Maximum Eco Guide message length (characters). */
export const AI_MAX_MESSAGE_CHARS = 2_000;

/** Minimum decoded image size; anything smaller is treated as corrupt. */
export const AI_MIN_IMAGE_BYTES = 100;

export type JsonReadResult =
  | { ok: true; value: unknown }
  | { ok: false; status: number; error: string };

/**
 * Read and parse a JSON body with a hard byte cap.
 *
 * The `content-length` header is checked first as a cheap early reject, but it
 * is not trusted on its own: the stream is counted as it is read so a missing
 * or lying header cannot smuggle an oversized payload past the limit.
 */
export async function readLimitedJsonBody(
  request: Request,
  maxBytes: number = AI_MAX_JSON_BODY_BYTES,
): Promise<JsonReadResult> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength) {
    const declared = Number(declaredLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: "Request body is too large" };
    }
  }

  let text: string;

  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;

        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return { ok: false, status: 413, error: "Request body is too large" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, status: 400, error: "Invalid request body" };
    }

    text = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString(
      "utf8",
    );
  } else if (typeof request.text === "function") {
    text = await request.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      return { ok: false, status: 413, error: "Request body is too large" };
    }
  } else {
    // Some runtimes/tests expose only a pre-parsed body. The declared length
    // check above still applies; there is no stream left to count here.
    const json = (request as unknown as { json?: () => Promise<unknown> }).json;
    if (typeof json !== "function") {
      return { ok: false, status: 400, error: "Invalid request body" };
    }
    try {
      return { ok: true, value: await json.call(request) };
    } catch {
      return { ok: false, status: 400, error: "Invalid JSON body" };
    }
  }

  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON body" };
  }
}

export type ImageDecodeResult =
  | { ok: true; base64: string; mimeType: string; bytes: number }
  | { ok: false; status: number; error: string };

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function detectImageMimeType(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    buffer.length >= 6 &&
    buffer.toString("ascii", 0, 4) === "GIF8"
  ) {
    return "image/gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * Validate a base64 (optionally data-URL) image and derive its real MIME type
 * from magic bytes. The browser-declared content type is never trusted.
 */
export function decodeBase64Image(
  raw: unknown,
  maxBytes: number = AI_MAX_IMAGE_BYTES,
): ImageDecodeResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, status: 400, error: "Image is required" };
  }

  const trimmed = raw.trim();
  const commaIndex = trimmed.indexOf(",");
  const payload = (
    commaIndex >= 0 ? trimmed.slice(commaIndex + 1) : trimmed
  ).replace(/\s+/g, "");

  // Reject obviously oversized payloads before allocating a buffer.
  const maxBase64Length = Math.ceil((maxBytes * 4) / 3) + 4;
  if (payload.length > maxBase64Length) {
    return { ok: false, status: 413, error: "Image is too large" };
  }

  if (payload.length % 4 === 1 || !BASE64_PATTERN.test(payload)) {
    return { ok: false, status: 400, error: "Invalid image data" };
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(payload, "base64");
  } catch {
    return { ok: false, status: 400, error: "Invalid image data" };
  }

  if (buffer.length < AI_MIN_IMAGE_BYTES) {
    return {
      ok: false,
      status: 400,
      error: "Image data is too small or corrupted",
    };
  }

  if (buffer.length > maxBytes) {
    return { ok: false, status: 413, error: "Image is too large" };
  }

  const mimeType = detectImageMimeType(buffer);
  if (!mimeType) {
    return {
      ok: false,
      status: 415,
      error: "Unsupported image type. Use JPEG, PNG, GIF or WebP.",
    };
  }

  return { ok: true, base64: payload, mimeType, bytes: buffer.length };
}
