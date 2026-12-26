"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TOO_MANY_ATTEMPTS = exports.MIN_PASSWORD_LENGTH = void 0;
exports.hasUsablePassword = hasUsablePassword;
exports.allowAttempt = allowAttempt;
exports.clientIp = clientIp;
exports.phoneAccountState = phoneAccountState;
/** Minimum length for customer passwords (matches the storefront registration form). */
exports.MIN_PASSWORD_LENGTH = 8;
/**
 * True when the stored hash is a real bcrypt hash. Accounts created by the legacy
 * checkout flow carry a non-bcrypt placeholder and therefore have no usable password.
 */
function hasUsablePassword(passwordHash) {
    return typeof passwordHash === "string" && /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(passwordHash);
}
/**
 * Minimal fixed-window attempt limiter (in-memory, per server instance).
 * Returns true when the attempt is allowed.
 */
const buckets = new Map();
function allowAttempt(key, max, windowMs) {
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        if (buckets.size > 10000) {
            for (const [k, b] of buckets)
                if (b.resetAt <= now)
                    buckets.delete(k);
        }
        return true;
    }
    bucket.count += 1;
    return bucket.count <= max;
}
/**
 * Client IP for rate limiting, taken only from a value the visitor cannot fake.
 * - Render sits behind Cloudflare, which overwrites CF-Connecting-IP with the real address.
 * - Elsewhere (Hostinger) that header could be sent by anyone, so it is ignored. The host's own
 *   proxy adds the real address at the end of X-Forwarded-For; earlier entries can be made up.
 */
function clientIp(req, env = process.env) {
    const behindCloudflare = Boolean(env.RENDER || env.RENDER_SERVICE_ID || env.RENDER_GIT_COMMIT);
    const cloudflareIp = behindCloudflare && req.headers?.["cf-connecting-ip"];
    const lastForwarded = String(req.headers?.["x-forwarded-for"] || "").split(",").pop()?.trim();
    return String(cloudflareIp || lastForwarded || req.socket?.remoteAddress || "unknown").trim();
}
exports.TOO_MANY_ATTEMPTS = "Too many attempts. Please wait a few minutes and try again.";
function phoneAccountState(user) {
    if (!user)
        return "NEW";
    return hasUsablePassword(user.passwordHash) ? "PASSWORD" : "ACTIVATE";
}
