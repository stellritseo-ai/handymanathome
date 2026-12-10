import { sendFormNotificationEmail, FormSubmissionPayload } from "./mailer.server";
import { checkApiRateLimit, getClientIp, getRequestCountry } from "./security.server";

const MAX_PAYLOAD_BYTES = 16 * 1024; // 16 KB
const MIN_FORM_FILL_MS = 1800; // Humans take >1.8s to fill and submit a form

function isAllowedOrigin(origin: string | null, requestUrl: URL): boolean {
  if (!origin) return true; // Same-origin requests may omit Origin
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    const requestHost = requestUrl.hostname.toLowerCase();

    if (host === requestHost) return true;
    if (host === "handymanathometx.com" || host === "www.handymanathometx.com") return true;
    if (host === "localhost" || host === "127.0.0.1") return true;
    if (host.endsWith(".vercel.app") || host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function corsHeaders(request: Request, requestUrl: URL): Record<string, string> {
  const origin = request.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    Vary: "Origin",
  };
  if (origin && isAllowedOrigin(origin, requestUrl)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(
  request: Request,
  requestUrl: URL,
  data: Record<string, unknown>,
  status = 200,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      ...corsHeaders(request, requestUrl),
      ...extraHeaders,
    },
  });
}

function countUrls(text: string): number {
  const matches = text.match(/https?:\/\/|www\./gi);
  return matches ? matches.length : 0;
}

export async function handleApiRequest(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const pathname = url.pathname;

  // Only handle /api/* endpoints
  if (!pathname.startsWith("/api/")) return null;

  const origin = request.headers.get("origin");

  // Preflight
  if (request.method === "OPTIONS") {
    if (origin && !isAllowedOrigin(origin, url)) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, {
      status: 204,
      headers: corsHeaders(request, url),
    });
  }

  // Reject cross-origin POST requests from untrusted external domains
  if (origin && !isAllowedOrigin(origin, url)) {
    console.warn(`[API Security] Blocked cross-origin request origin=${origin} path=${pathname}`);
    return jsonResponse(request, url, { success: false, message: "Forbidden origin." }, 403);
  }

  // ── /api/contact or /api/submit-form or /api/estimate ──
  if (
    pathname === "/api/contact" ||
    pathname === "/api/submit-form" ||
    pathname === "/api/estimate"
  ) {
    if (request.method === "POST") {
      // Rate limit per IP
      const rateLimit = checkApiRateLimit(request);
      if (!rateLimit.allowed) {
        console.warn(`[API Security] Rate-limited IP=${getClientIp(request)} path=${pathname}`);
        return jsonResponse(
          request,
          url,
          {
            success: false,
            message: "Too many requests. Please wait a moment or call (214) 814-1444 directly.",
          },
          429,
          { "Retry-After": String(rateLimit.retryAfterSeconds ?? 60) },
        );
      }

      try {
        const rawBody = await request.text();
        if (rawBody.length > MAX_PAYLOAD_BYTES) {
          return jsonResponse(
            request,
            url,
            { success: false, message: "Request payload too large." },
            413,
          );
        }

        const body = JSON.parse(rawBody) as Record<string, unknown>;

        // 1. Honeypot trap: bots fill hidden decoy fields; silently succeed without sending email
        const honeypotValue =
          (typeof body.website === "string" && body.website.trim()) ||
          (typeof body._hp === "string" && body._hp.trim()) ||
          (typeof body.companyUrl === "string" && body.companyUrl.trim());

        if (honeypotValue) {
          console.warn(`[API Anti-Bot] Honeypot triggered from IP=${getClientIp(request)} country=${getRequestCountry(request) ?? "local"}`);
          return jsonResponse(request, url, {
            success: true,
            message: "Inquiry received.",
          });
        }

        // 2. Form timing trap: reject instant bot submissions (< 1.8s after mount)
        const formLoadedAt = Number(body._formLoadedAt);
        if (Number.isFinite(formLoadedAt) && formLoadedAt > 0) {
          const elapsed = Date.now() - formLoadedAt;
          if (elapsed >= 0 && elapsed < MIN_FORM_FILL_MS) {
            console.warn(`[API Anti-Bot] Too-fast submission (${elapsed}ms) from IP=${getClientIp(request)}`);
            return jsonResponse(request, url, {
              success: true,
              message: "Inquiry received.",
            });
          }
        }

        // 3. Basic required field & link-spam validation
        const clientName = String(body.fullName || body.name || "").trim();
        const email = String(body.email || "").trim();
        const phone = String(body.phone || "").trim();
        const details = String(body.details || body.message || "").trim();

        if (!clientName || (!email && !phone)) {
          return jsonResponse(
            request,
            url,
            {
              success: false,
              message: "Please provide your name and a valid phone number or email address.",
            },
            400,
          );
        }

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse(
            request,
            url,
            { success: false, message: "Please enter a valid email address." },
            400,
          );
        }

        if (countUrls(details) > 3 || countUrls(clientName) > 0) {
          console.warn(`[API Anti-Bot] Blocked link-spam submission from IP=${getClientIp(request)}`);
          return jsonResponse(request, url, {
            success: true,
            message: "Inquiry received.",
          });
        }

        // Strip internal anti-bot metadata before dispatching email
        const { website: _w, _hp: _h, companyUrl: _c, _formLoadedAt: _t, ...cleanBody } = body;

        const payload: FormSubmissionPayload = {
          ...cleanBody,
          createdAt:
            typeof cleanBody.createdAt === "string" && cleanBody.createdAt
              ? cleanBody.createdAt
              : new Date().toISOString(),
          source:
            typeof cleanBody.source === "string" && cleanBody.source
              ? cleanBody.source
              : pathname === "/api/estimate"
                ? "Free Estimate Page"
                : "Website Contact Form",
        };

        const result = await sendFormNotificationEmail(payload);

        if (result.success) {
          return jsonResponse(request, url, {
            success: true,
            message: "Inquiry successfully delivered to Handyman At Home team via Zoho Mail.",
            messageId: result.messageId,
          });
        } else {
          return jsonResponse(
            request,
            url,
            {
              success: false,
              message: "Failed to dispatch email via Zoho Mail.",
              error: result.error,
            },
            500,
          );
        }
      } catch (err: any) {
        console.error("[API Handler Error]:", err);
        return jsonResponse(
          request,
          url,
          {
            success: false,
            message: "Invalid request payload or server processing error.",
          },
          400,
        );
      }
    }

    return jsonResponse(request, url, { error: "Method not allowed" }, 405);
  }

  return null;
}
