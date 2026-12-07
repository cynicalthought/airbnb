const ALLOWED_ORIGINS = new Set([
  "https://cynicalthought.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

const CHECKIN_HOUR_LONDON = 16;
const CHECKOUT_GRACE_HOUR_LONDON = 11;
const UNLOCK_WINDOW_HOURS = 48;
const MAX_BODY_BYTES = 2048;
const MAX_ICS_BYTES = 2 * 1024 * 1024;
const ICAL_CACHE_SECONDS = 120;

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : "https://cynicalthought.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(request, status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request),
    },
  });
}

function timingSafeEqualStr(a, b) {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.byteLength !== bb.byteLength) {
    return false;
  }
  return crypto.subtle.timingSafeEqual(ab, bb);
}

/**
 * Convert a wall-clock date/time in Europe/London (handles GMT and BST) to UTC epoch ms.
 */
function londonLocalToUtcMs(year, month, day, hour, minute = 0) {
  const guessUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const dtf = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    dtf.formatToParts(new Date(guessUtc)).map((p) => [p.type, p.value])
  );
  const londonAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour === "24" ? "0" : parts.hour),
    Number(parts.minute),
    Number(parts.second),
    0
  );
  const offsetMs = londonAsUtc - guessUtc;
  return guessUtc - offsetMs;
}

function parseIcsDate(raw) {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec((raw || "").trim());
  if (!m) return null;
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
    iso: `${m[1]}-${m[2]}-${m[3]}`,
  };
}

function parseAirbnbIcs(icsText) {
  // Unfold RFC 5545 continuation lines
  const unfolded = icsText
    .replace(/\r\n[ \t]/g, "")
    .replace(/\n[ \t]/g, "");
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1);
  const reservations = [];

  for (const block of blocks) {
    const endIdx = block.indexOf("END:VEVENT");
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const lines = body.split(/\r?\n/);

    let dtStart = null;
    let dtEnd = null;
    let description = "";

    for (const line of lines) {
      if (line.startsWith("DTSTART")) {
        const val = line.split(":").slice(1).join(":");
        dtStart = parseIcsDate(val);
      } else if (line.startsWith("DTEND")) {
        const val = line.split(":").slice(1).join(":");
        dtEnd = parseIcsDate(val);
      } else if (line.startsWith("DESCRIPTION:")) {
        description = line
          .slice("DESCRIPTION:".length)
          .replace(/\\n/g, "\n")
          .replace(/\\,/g, ",");
      }
    }

    if (!dtStart || !dtEnd || !description) continue;

    const codeMatch = /reservations\/details\/([A-Z0-9]{6,16})/i.exec(
      description
    );
    const phoneMatch = /Phone Number \(Last 4 Digits\):\s*(\d{4})/i.exec(
      description
    );

    const confirmationCode = codeMatch ? codeMatch[1].toUpperCase() : null;
    const phoneLast4 = phoneMatch ? phoneMatch[1] : null;
    if (!confirmationCode && !phoneLast4) continue;

    const checkInMs = londonLocalToUtcMs(
      dtStart.year,
      dtStart.month,
      dtStart.day,
      CHECKIN_HOUR_LONDON,
      0
    );
    const unlockAtMs = checkInMs - UNLOCK_WINDOW_HOURS * 60 * 60 * 1000;
    const checkOutGraceMs = londonLocalToUtcMs(
      dtEnd.year,
      dtEnd.month,
      dtEnd.day,
      CHECKOUT_GRACE_HOUR_LONDON,
      0
    );

    reservations.push({
      confirmationCode,
      phoneLast4,
      checkIn: dtStart.iso,
      checkOut: dtEnd.iso,
      unlockAtMs,
      checkInMs,
      checkOutGraceMs,
    });
  }

  return reservations;
}

async function readBoundedText(response, maxBytes) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Response exceeded size limit");
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

async function fetchIcsText(env) {
  const res = await fetch(env.AIRBNB_ICAL_URL, {
    headers: { "User-Agent": "TheExecutiveArrivalGuide/1.0" },
    cf: { cacheTtl: ICAL_CACHE_SECONDS, cacheEverything: true },
  });
  if (!res.ok) {
    throw new Error(`Upstream calendar returned ${res.status}`);
  }
  return readBoundedText(res, MAX_ICS_BYTES);
}

function parseGuestDetails(env) {
  if (!env.GUEST_DETAILS_JSON) return null;
  try {
    const obj = JSON.parse(env.GUEST_DETAILS_JSON);
    if (!obj || typeof obj !== "object") return null;
    return obj;
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse(request, 200, { ok: true });
    }

    if (request.method !== "POST" || url.pathname !== "/unlock") {
      return jsonResponse(request, 404, { error: "Not found" });
    }

    const guestDetails = parseGuestDetails(env);
    if (!env.AIRBNB_ICAL_URL || !env.LOCKBOX_CODE || !guestDetails) {
      console.error(JSON.stringify({ event: "config_error" }));
      return jsonResponse(request, 500, {
        unlocked: false,
        reason: "server_error",
        message: "Unlock service is temporarily unavailable.",
      });
    }

    let rawBody = "";
    try {
      rawBody = await readBoundedText(request, MAX_BODY_BYTES);
    } catch {
      return jsonResponse(request, 413, {
        unlocked: false,
        reason: "invalid_input",
        message: "Request payload too large.",
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(rawBody || "{}");
    } catch {
      return jsonResponse(request, 400, {
        unlocked: false,
        reason: "invalid_input",
        message: "Please enter your Airbnb confirmation code or the last 4 digits of your phone number.",
      });
    }

    // Optional private host preview token (never committed to source)
    const rawPreview = typeof parsed.previewToken === "string" ? parsed.previewToken.trim() : "";
    if (rawPreview) {
      if (env.HOST_PREVIEW_TOKEN && timingSafeEqualStr(env.HOST_PREVIEW_TOKEN, rawPreview)) {
        console.log(JSON.stringify({ event: "unlock_attempt", outcome: "host_preview" }));
        return jsonResponse(request, 200, {
          unlocked: true,
          preview: true,
          lockboxCode: env.LOCKBOX_CODE,
          checkIn: null,
          checkOut: null,
          details: guestDetails,
        });
      }
      console.log(JSON.stringify({ event: "unlock_attempt", outcome: "invalid_preview" }));
      return jsonResponse(request, 403, {
        unlocked: false,
        reason: "not_found",
        message: "Invalid preview link.",
      });
    }

    const rawId = String(parsed.identifier || "")
      .trim()
      .replace(/[\s-]/g, "");

    const isPhone4 = /^\d{4}$/.test(rawId);
    const isConfCode = /^[A-Z0-9]{6,16}$/i.test(rawId);

    if (!isPhone4 && !isConfCode) {
      return jsonResponse(request, 400, {
        unlocked: false,
        reason: "invalid_input",
        message: "Enter your Airbnb confirmation code (e.g. HMXXXXXXXX) or the last 4 digits of your phone number.",
      });
    }

    let reservations;
    try {
      const icsText = await fetchIcsText(env);
      reservations = parseAirbnbIcs(icsText);
    } catch (err) {
      console.error(
        JSON.stringify({ event: "ical_fetch_error", error: String(err) })
      );
      return jsonResponse(request, 502, {
        unlocked: false,
        reason: "upstream_error",
        message: "Could not verify reservation right now. Please try again shortly or check your Airbnb messages.",
      });
    }

    const normalized = rawId.toUpperCase();
    const matches = reservations.filter((r) => {
      if (isPhone4 && r.phoneLast4) {
        return timingSafeEqualStr(r.phoneLast4, normalized);
      }
      if (isConfCode && r.confirmationCode) {
        return timingSafeEqualStr(r.confirmationCode, normalized);
      }
      return false;
    });

    if (matches.length === 0) {
      console.log(JSON.stringify({ event: "unlock_attempt", outcome: "not_found" }));
      return jsonResponse(request, 404, {
        unlocked: false,
        reason: "not_found",
        message: "No reservation matched that confirmation code or phone number.",
      });
    }

    const nowMs = Date.now();

    // 1. Active within 48h pre-check-in through checkout grace window
    const active = matches.find(
      (r) => nowMs >= r.unlockAtMs && nowMs <= r.checkOutGraceMs
    );
    if (active) {
      console.log(JSON.stringify({ event: "unlock_attempt", outcome: "unlocked" }));
      return jsonResponse(request, 200, {
        unlocked: true,
        lockboxCode: env.LOCKBOX_CODE,
        checkIn: active.checkIn,
        checkOut: active.checkOut,
        details: guestDetails,
      });
    }

    // 2. Confirmed upcoming reservation, but more than 48 hours before check-in
    const upcoming = matches
      .filter((r) => nowMs < r.unlockAtMs)
      .sort((a, b) => a.checkInMs - b.checkInMs)[0];

    if (upcoming) {
      console.log(JSON.stringify({ event: "unlock_attempt", outcome: "too_early" }));
      return jsonResponse(request, 403, {
        unlocked: false,
        reason: "too_early",
        checkIn: upcoming.checkIn,
        unlocksAt: new Date(upcoming.unlockAtMs).toISOString(),
        message: `Your reservation for ${upcoming.checkIn} is confirmed. Access details unlock 48 hours before check-in (16:00 London time).`,
      });
    }

    // 3. Past reservation
    console.log(JSON.stringify({ event: "unlock_attempt", outcome: "expired" }));
    return jsonResponse(request, 403, {
      unlocked: false,
      reason: "expired",
      message: "Access codes for past stays are no longer active.",
    });
  },
};
