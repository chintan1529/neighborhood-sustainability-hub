import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";

const providerState = vi.hoisted(() => ({
  geminiCtorError: null as Error | null,
  generateError: null as Error | null,
  inferenceError: null as Error | null,
  inferenceCalls: 0,
}));

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    constructor() {
      if (providerState.geminiCtorError) throw providerState.geminiCtorError;
    }
    getGenerativeModel() {
      return {
        generateContent: async () => {
          throw providerState.generateError ?? new Error("unexpected");
        },
      };
    }
  },
}));

vi.mock("@huggingface/inference", () => ({
  InferenceClient: class {
    async chatCompletion() {
      providerState.inferenceCalls += 1;
      throw providerState.inferenceError ?? new Error("unexpected");
    }
  },
}));

import {
  AI_MAX_JSON_BODY_BYTES,
  AI_MAX_MESSAGE_CHARS,
  decodeBase64Image,
  readLimitedJsonBody,
} from "@/lib/ai-request";
import {
  checkRateLimit,
  getRateLimitIdentity,
} from "@/lib/rate-limit";
import { POST as classifyPOST } from "@/app/api/classify/route";
import { POST as ecoGuidePOST } from "@/app/api/eco-guide/route";

const PNG_BASE64 = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(200, 1),
]).toString("base64");

const PDF_BASE64 = Buffer.concat([
  Buffer.from("%PDF-1.4"),
  Buffer.alloc(200, 0x20),
]).toString("base64");

function postJson(
  url: string,
  body: unknown,
  options: { ip?: string; forwarded?: string; contentLength?: number } = {},
) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (options.forwarded) headers["x-forwarded-for"] = options.forwarded;
  if (options.contentLength !== undefined) {
    headers["content-length"] = String(options.contentLength);
  }

  return new NextRequest(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    ...(options.ip ? { ip: options.ip } : {}),
  } as any);
}

function fakeRequest(options: {
  contentLength?: number;
  body?: ReadableStream<Uint8Array> | null;
  text?: string;
}) {
  return {
    ip: "192.0.2.55",
    headers: new Headers(
      options.contentLength !== undefined
        ? { "content-length": String(options.contentLength) }
        : {},
    ),
    body: options.body ?? null,
    text: async () => options.text ?? "",
  } as any;
}

beforeEach(() => {
  providerState.geminiCtorError = null;
  providerState.generateError = null;
  providerState.inferenceError = null;
  providerState.inferenceCalls = 0;
  delete process.env.GEMINI_API_KEY;
  delete process.env.HUGGING_FACE_API_TOKEN;
  delete process.env.TRUST_PROXY_HEADERS;
});

afterEach(() => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.HUGGING_FACE_API_TOKEN;
  delete process.env.TRUST_PROXY_HEADERS;
});

describe("body size limits", () => {
  it("rejects a body whose declared content-length exceeds the cap", async () => {
    const request = fakeRequest({
      contentLength: AI_MAX_JSON_BODY_BYTES + 1,
    });

    const response = await classifyPOST(request);
    const body = await response.json();

    expect(response.status).toBe(413);
    expect(body.ai_available).toBe(false);
    expect(body.message).toMatch(/too large/i);
  });

  it("counts streamed bytes instead of trusting content-length", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(64));
        controller.close();
      },
    });

    const result = await readLimitedJsonBody(
      fakeRequest({ body: stream }) as Request,
      16,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(413);
    }
  });

  it("rejects invalid JSON without leaking parser details", async () => {
    const result = await readLimitedJsonBody(
      fakeRequest({ text: "{not-json" }) as Request,
      1_024,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.error).not.toContain("Unexpected");
    }
  });

  it("supports a pre-parsed body object", async () => {
    const result = await readLimitedJsonBody(
      {
        headers: new Headers(),
        json: async () => ({ image: "abc" }),
      } as unknown as Request,
      1_024,
    );

    expect(result).toEqual({ ok: true, value: { image: "abc" } });
  });
});

describe("image validation", () => {
  it("derives the MIME type from magic bytes", () => {
    const result = decodeBase64Image(PNG_BASE64);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.mimeType).toBe("image/png");
  });

  it("rejects an unsupported file type", () => {
    const result = decodeBase64Image(PDF_BASE64);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(415);
  });

  it("rejects oversized images", () => {
    const result = decodeBase64Image(PNG_BASE64, 64);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(413);
  });

  it("rejects corrupt base64", () => {
    const result = decodeBase64Image("not base64!!!");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it("returns a generic error for an invalid image on /api/classify", async () => {
    process.env.GEMINI_API_KEY = "test-key";

    const response = await classifyPOST(
      postJson(
        "http://localhost/api/classify",
        { image: PDF_BASE64 },
        { ip: "198.51.100.10" },
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(415);
    expect(body.ai_available).toBe(false);
    expect(body.message).not.toContain("SECRET");
  });

  it("returns a generic error for an invalid image on /api/eco-guide", async () => {
    const response = await ecoGuidePOST(
      postJson(
        "http://localhost/api/eco-guide",
        { message: "What is this?", image: PDF_BASE64 },
        { ip: "198.51.100.11" },
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(415);
    expect(body.reply).toMatch(/unsupported image/i);
  });
});

describe("request validation", () => {
  it("rejects unknown fields on /api/classify", async () => {
    const response = await classifyPOST(
      postJson(
        "http://localhost/api/classify",
        { image: PNG_BASE64, neighborhood_id: "nh-2" },
        { ip: "198.51.100.12" },
      ),
    );

    expect(response.status).toBe(400);
  });

  it("rejects an overlong eco-guide message", async () => {
    const response = await ecoGuidePOST(
      postJson(
        "http://localhost/api/eco-guide",
        { message: "a".repeat(AI_MAX_MESSAGE_CHARS + 1) },
        { ip: "198.51.100.13" },
      ),
    );

    expect(response.status).toBe(400);
  });

  it("rejects unknown fields on /api/eco-guide", async () => {
    const response = await ecoGuidePOST(
      postJson(
        "http://localhost/api/eco-guide",
        { message: "Hello", user_id: "victim" },
        { ip: "198.51.100.14" },
      ),
    );

    expect(response.status).toBe(400);
  });
});

describe("provider errors are returned generically", () => {
  it("does not leak Gemini errors from /api/classify", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    providerState.generateError = new Error(
      "404 model not found SECRET_GEMINI_DETAIL",
    );

    const response = await classifyPOST(
      postJson(
        "http://localhost/api/classify",
        { image: PNG_BASE64 },
        { ip: "198.51.100.20" },
      ),
    );
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).not.toContain("SECRET_GEMINI_DETAIL");
    expect(text).toContain("All Gemini models failed");
  });

  it("does not leak unexpected exceptions from /api/classify", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    providerState.geminiCtorError = new Error("SECRET_INTERNAL_STACK");

    const response = await classifyPOST(
      postJson(
        "http://localhost/api/classify",
        { image: PNG_BASE64 },
        { ip: "198.51.100.21" },
      ),
    );
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(text).not.toContain("SECRET_INTERNAL_STACK");
    expect(text).toContain("temporarily unavailable");
  });

  it("does not leak Hugging Face errors from /api/eco-guide", async () => {
    process.env.HUGGING_FACE_API_TOKEN = "test-token";
    providerState.inferenceError = new Error("SECRET_HF_DETAIL");

    const response = await ecoGuidePOST(
      postJson(
        "http://localhost/api/eco-guide",
        { message: "How do I recycle glass?" },
        { ip: "198.51.100.22" },
      ),
    );
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).not.toContain("SECRET_HF_DETAIL");
    expect(text).toContain("reply");
    expect(providerState.inferenceCalls).toBeGreaterThanOrEqual(2);
  });
});

describe("rate-limit identity", () => {
  it("ignores client-supplied forwarded headers by default", () => {
    const first = getRateLimitIdentity({
      ip: undefined,
      headers: new Headers({ "x-forwarded-for": "1.1.1.1" }),
    });
    const second = getRateLimitIdentity({
      ip: undefined,
      headers: new Headers({ "x-forwarded-for": "2.2.2.2" }),
    });

    expect(first).toBe("ip:unidentified");
    expect(second).toBe(first);
  });

  it("prefers the platform-derived IP", () => {
    expect(
      getRateLimitIdentity({
        ip: "203.0.113.7",
        headers: new Headers({ "x-forwarded-for": "1.1.1.1" }),
      }),
    ).toBe("ip:203.0.113.7");
  });

  it("only trusts forwarded headers when explicitly configured", () => {
    process.env.TRUST_PROXY_HEADERS = "true";

    expect(
      getRateLimitIdentity({
        ip: undefined,
        headers: new Headers({ "x-forwarded-for": "1.1.1.1, 10.0.0.1" }),
      }),
    ).toBe("ip:1.1.1.1");
  });

  it("cannot be bypassed by rotating forwarded headers", async () => {
    const ip = "203.0.113.250";

    for (let index = 0; index < 10; index += 1) {
      const response = await classifyPOST(
        postJson(
          "http://localhost/api/classify",
          { image: PNG_BASE64 },
          { ip, forwarded: `198.51.100.${index + 1}` },
        ),
      );
      // No Gemini key: the body is rejected as an unavailable service, but the
      // request still consumes a token.
      expect(response.status).toBe(200);
    }

    const blocked = await classifyPOST(
      postJson(
        "http://localhost/api/classify",
        { image: PNG_BASE64 },
        { ip, forwarded: "192.0.2.200" },
      ),
    );

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });

  it("keeps the token bucket semantics", () => {
    const key = `test:${Date.now()}:${Math.random()}`;
    const config = { maxTokens: 2, refillWindowMs: 60_000 };

    expect(checkRateLimit(key, config).allowed).toBe(true);
    expect(checkRateLimit(key, config).allowed).toBe(true);
    expect(checkRateLimit(key, config).allowed).toBe(false);
  });
});
