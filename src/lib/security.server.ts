/**
 * Server-side Request Firewall for Handyman At Home
 * - Geo-blocking: Allows ONLY United States (US) and Nepal (NP)
 * - Bot & Robot Blocking: Blocks AI scrapers, aggressive SEO crawlers, CLI/headless scripts, and exploit scanners
 * - Security Headers: Adds hardened HTTP security headers to all responses
 * - Rate Limiting: Sliding-window per-IP rate limiter for API / form endpoints
 */

export const ALLOWED_COUNTRIES = new Set(["US", "NP"]);

/**
 * Known legitimate search engine & social preview bots that are allowed
 * (still subject to country geo-blocking via trusted edge headers — UA cannot bypass geo-block).
 */
const ALLOWED_GOOD_BOT_PATTERNS: RegExp[] = [
  /googlebot/i,
  /google-inspectiontool/i,
  /adsbot-google/i,
  /mediapartners-google/i,
  /bingbot/i,
  /msnbot/i,
  /duckduckbot/i,
  /applebot/i,
  /slurp/i,
  /facebookexternalhit/i,
  /facebot/i,
  /twitterbot/i,
  /linkedinbot/i,
  /whatsapp/i,
  /pinterestbot/i,
  /yelpbot/i,
  /vercel-screenshot/i,
];

/**
 * Unwanted bots, AI scrapers, SEO crawlers, email harvesters, headless browsers,
 * HTTP libraries, and vulnerability scanners to block immediately with 403.
 */
const BLOCKED_BOT_PATTERNS: RegExp[] = [
  // AI training & scraping bots
  /gptbot/i,
  /chatgpt-user/i,
  /oai-searchbot/i,
  /ccbot/i,
  /claudebot/i,
  /claude-web/i,
  /anthropic-ai/i,
  /google-extended/i,
  /bytespider/i,
  /bytedance/i,
  /perplexitybot/i,
  /amazonbot/i,
  /meta-externalagent/i,
  /meta-externalfetcher/i,
  /diffbot/i,
  /omgilibot/i,
  /omgili/i,
  /youbot/i,
  /cohere-ai/i,
  /ai2bot/i,
  /imagesiftbot/i,
  /timpibot/i,
  /webz\.io/i,
  /friendlycrawler/i,
  /iaskspider/i,
  /pangubot/i,
  /velenpublicwebcrawler/i,

  // Aggressive SEO, scraper, foreign & spam bots
  /ahrefsbot/i,
  /semrushbot/i,
  /mj12bot/i,
  /dotbot/i,
  /blexbot/i,
  /petalbot/i,
  /aspiegelbot/i,
  /baiduspider/i,
  /yandex/i,
  /sogou/i,
  /seznambot/i,
  /360spider/i,
  /naverbot/i,
  /dataforseobot/i,
  /barkrowler/i,
  /megaindex/i,
  /serpstatbot/i,
  /siteauditbot/i,
  /screaming frog/i,
  /rogerbot/i,
  /zoominfobot/i,
  /seekport/i,
  /turnitinbot/i,
  /censysinspect/i,
  /shodan/i,
  /netcraftsurveyagent/i,
  /nutch/i,
  /httrack/i,
  /webcopier/i,
  /webzip/i,
  /teleport/i,
  /sitesucker/i,
  /offline explorer/i,
  /emailcollector/i,
  /emailsiphon/i,
  /webemailextractor/i,
  /harvester/i,
  /archive\.org_bot/i,
  /ia_archiver/i,
  /mauibot/i,
  /ltx71/i,
  /bubing/i,
  /spbot/i,
  /exabot/i,
  /sogou/i,
  /coccocbot/i,
  /qwantify/i,

  // Automated CLI, scraping frameworks & headless browsers
  /\bcurl\b/i,
  /\bwget\b/i,
  /python-requests/i,
  /python-urllib/i,
  /aiohttp/i,
  /\bhttpx\b/i,
  /go-http-client/i,
  /apache-httpclient/i,
  /\bjava\//i,
  /\bokhttp\b/i,
  /libwww-perl/i,
  /lwp-trivial/i,
  /guzzlehttp/i,
  /\bphp\//i,
  /\bscrapy\b/i,
  /mechanize/i,
  /headlesschrome/i,
  /phantomjs/i,
  /slimerjs/i,
  /puppeteer/i,
  /playwright/i,
  /selenium/i,
  /webdriver/i,
  /node-fetch/i,
  /undici/i,
  /axios\//i,

  // Vulnerability & exploit scanners
  /zgrab/i,
  /masscan/i,
  /\bnmap\b/i,
  /\bnikto\b/i,
  /sqlmap/i,
  /wpscan/i,
  /dirbuster/i,
  /gobuster/i,
  /\bffuf\b/i,
  /nuclei/i,
  /acunetix/i,
  /nessus/i,
  /openvas/i,
  /burp/i,
  /havij/i,
  /arachni/i,
  /metasploit/i,
  /nessus/i,
  /qualys/i,
  /rapid7/i,
  /expanse/i,
  /palo alto/i,
  /paloaltonetworks/i,
];

/**
 * Common automated vulnerability / exploit scanner paths that never exist on this site.
 */
const BLOCKED_PATH_PATTERNS: RegExp[] = [
  /^\/wp-admin(\/|$)/i,
  /^\/wp-login/i,
  /^\/wp-content(\/|$)/i,
  /^\/wp-includes(\/|$)/i,
  /^\/wordpress(\/|$)/i,
  /^\/xmlrpc\.php/i,
  /^\/\.env(\.|$)/i,
  /^\/\.git(\/|$)/i,
  /^\/\.svn(\/|$)/i,
  /^\/\.hg(\/|$)/i,
  /^\/\.htaccess/i,
  /^\/\.htpasswd/i,
  /^\/\.well-known\/.*(php|sql|env)/i,
  /^\/phpmyadmin/i,
  /^\/pma(\/|$)/i,
  /^\/myadmin/i,
  /^\/cgi-bin(\/|$)/i,
  /^\/vendor\/phpunit/i,
  /^\/boaform(\/|$)/i,
  /^\/actuator(\/|$)/i,
  /^\/solr(\/|$)/i,
  /^\/autodiscover(\/|$)/i,
  /\.(php|phtml|asp|aspx|jsp|jspx|cgi|pl|sql|bak|backup|old|orig|swp|ini|log|sh)$/i,
];

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

/**
 * Extract ISO 3166-1 alpha-2 country code injected by Vercel, Cloudflare, or other CDNs.
 * Returns null if no geo header was supplied (e.g., local development).
 */
export function getRequestCountry(request: Request): string | null {
  const raw =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    request.headers.get("cloudfront-viewer-country") ||
    request.headers.get("x-country-code") ||
    request.headers.get("x-geo-country");

  if (!raw) return null;
  return raw.trim().toUpperCase();
}

function isLocalhostRequest(request: Request): boolean {
  try {
    const host = (request.headers.get("host") || new URL(request.url).hostname).toLowerCase();
    return (
      host.startsWith("localhost") ||
      host.startsWith("127.0.0.1") ||
      host.startsWith("[::1]") ||
      host.startsWith("::1")
    );
  } catch {
    return false;
  }
}

export function isBlockedBotUserAgent(userAgent: string | null): boolean {
  if (!userAgent) return true;
  const ua = userAgent.trim();
  if (ua.length < 8) return true;

  // Allow verified major search/social bots (never bypasses geo-check)
  if (ALLOWED_GOOD_BOT_PATTERNS.some((pattern) => pattern.test(ua))) {
    return false;
  }

  // Block known bad bots, AI scrapers, CLI tools, headless drivers, and scanners
  if (BLOCKED_BOT_PATTERNS.some((pattern) => pattern.test(ua))) {
    return true;
  }

  // Block generic unknown bots/spiders/crawlers/scrapers not in the good-bot allowlist
  if (/(crawler|spider|scraper|slurp|fetcher|archiver|checker|scanner|monitor|bot(?:\/|[\s;)\-_]|$))/i.test(ua)) {
    return true;
  }

  return false;
}

export function isBlockedScannerPath(pathname: string): boolean {
  return BLOCKED_PATH_PATTERNS.some((pattern) => pattern.test(pathname));
}

function renderBlockedHtml(title: string, message: string, code: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <title>${title} | Handyman At Home</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #070b1a;
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      max-width: 480px;
      width: 100%;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 20px;
      padding: 36px 28px;
      text-align: center;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    .badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #93c5fd;
      background: rgba(0, 0, 185, 0.28);
      border: 1px solid rgba(147, 197, 253, 0.25);
      padding: 5px 12px;
      border-radius: 9999px;
      margin-bottom: 16px;
    }
    h1 { font-size: 24px; font-weight: 800; margin-bottom: 12px; letter-spacing: -0.02em; }
    p { font-size: 14px; line-height: 1.6; color: #cbd5e1; margin-bottom: 20px; }
    .code { font-size: 11px; color: #64748b; font-family: ui-monospace, SFMono-Regular, monospace; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">Access Restricted</span>
    <h1>${title}</h1>
    <p>${message}</p>
    <div class="code">Reference: ${code}</div>
  </div>
</body>
</html>`;
}

function buildBlockedResponse(
  request: Request,
  status: number,
  reason: string,
  title: string,
  message: string,
): Response {
  const url = new URL(request.url);
  const isApi =
    url.pathname.startsWith("/api/") ||
    (request.headers.get("accept") || "").includes("application/json");

  const headers: Record<string, string> = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
  };

  if (isApi) {
    return new Response(JSON.stringify({ success: false, error: title, reason }), {
      status,
      headers: {
        ...headers,
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  }

  return new Response(renderBlockedHtml(title, message, reason), {
    status,
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}

/**
 * Evaluates incoming requests against:
 * 1. Geo-blocking (allows ONLY US and NP)
 * 2. Exploit / vulnerability scanner path blocking
 * 3. Unwanted bot / scraper / robot User-Agent blocking
 *
 * Returns a blocking Response (403) if denied, or null if allowed.
 */
export function evaluateRequestFirewall(request: Request): Response | null {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const isLocal = isLocalhostRequest(request);

  // 1. Geo-blocking: Allow ONLY United States (US) and Nepal (NP)
  const country = getRequestCountry(request);
  if (country !== null) {
    if (!ALLOWED_COUNTRIES.has(country)) {
      console.warn(`[Security] Geo-blocked request from country=${country} path=${pathname}`);
      return buildBlockedResponse(
        request,
        403,
        `GEO_BLOCKED_${country}`,
        "Region Not Supported",
        "Access to Handyman At Home is currently available only to visitors in the United States and Nepal.",
      );
    }
  } else if (!isLocal && process.env.VERCEL_ENV === "production") {
    // On Vercel production, every legitimate external request receives x-vercel-ip-country.
    // Block requests missing country metadata in production.
    console.warn(`[Security] Geo-blocked request with missing country header path=${pathname}`);
    return buildBlockedResponse(
      request,
      403,
      "GEO_BLOCKED_UNKNOWN",
      "Region Not Supported",
      "Access to Handyman At Home is currently available only to visitors in the United States and Nepal.",
    );
  }

  // 2. Block automated vulnerability / exploit scanner paths
  if (isBlockedScannerPath(pathname)) {
    console.warn(`[Security] Blocked scanner path=${pathname} ip=${getClientIp(request)}`);
    return buildBlockedResponse(
      request,
      403,
      "SCANNER_PATH_BLOCKED",
      "Access Denied",
      "This request has been blocked by our security filter.",
    );
  }

  // 3. Block unwanted bots, scrapers, AI crawlers, and CLI automation
  // Skip UA check on localhost only if user explicitly sends no spoofed bad-bot header?
  // No — enforce UA check consistently, except allow standard browsers; curl/wget/bots get 403.
  const userAgent = request.headers.get("user-agent");
  if (isBlockedBotUserAgent(userAgent)) {
    console.warn(
      `[Security] Blocked bot ua="${(userAgent || "").slice(0, 120)}" path=${pathname} ip=${getClientIp(request)}`,
    );
    return buildBlockedResponse(
      request,
      403,
      "BOT_BLOCKED",
      "Automated Access Blocked",
      "Automated bots, scrapers, and unrecognized crawlers are not permitted on this website.",
    );
  }

  return null;
}

/**
 * Applies standard security headers to outgoing responses.
 */
export function applySecurityHeaders(request: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  const url = new URL(request.url);

  if (!headers.has("X-Content-Type-Options")) {
    headers.set("X-Content-Type-Options", "nosniff");
  }
  if (!headers.has("X-Frame-Options")) {
    headers.set("X-Frame-Options", "SAMEORIGIN");
  }
  if (!headers.has("Referrer-Policy")) {
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  if (!headers.has("Permissions-Policy")) {
    headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  }
  if (url.protocol === "https:" && !headers.has("Strict-Transport-Security")) {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  if (url.pathname.startsWith("/api/")) {
    headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    headers.set("Cache-Control", "no-store");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// ── Sliding-window in-memory rate limiter for form/API endpoints ──
interface RateLimitEntry {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitEntry>();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_BURST_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_BURST_MAX = 2;

export function checkApiRateLimit(request: Request): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  const ip = getClientIp(request);

  // Periodic cleanup to avoid unbounded memory growth
  if (rateLimitStore.size > 500) {
    for (const [key, entry] of rateLimitStore.entries()) {
      const fresh = entry.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) {
        rateLimitStore.delete(key);
      } else {
        entry.timestamps = fresh;
      }
    }
  }

  const entry = rateLimitStore.get(ip) || { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  const recentMinuteCount = entry.timestamps.filter(
    (ts) => now - ts < RATE_LIMIT_BURST_WINDOW_MS,
  ).length;

  if (recentMinuteCount >= RATE_LIMIT_BURST_MAX) {
    rateLimitStore.set(ip, entry);
    return { allowed: false, retryAfterSeconds: 60 };
  }

  if (entry.timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = entry.timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    rateLimitStore.set(ip, entry);
    return { allowed: false, retryAfterSeconds };
  }

  entry.timestamps.push(now);
  rateLimitStore.set(ip, entry);
  return { allowed: true };
}
