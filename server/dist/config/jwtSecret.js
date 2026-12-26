"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getJwtSecret = getJwtSecret;
exports.resolveJwtSecret = resolveJwtSecret;
const node_crypto_1 = __importDefault(require("node:crypto"));
/**
 * The one place the JWT signing secret comes from.
 *
 * There is deliberately NO built-in fallback: the old hard-coded default was public (it is in the
 * repository), so anyone could have forged login tokens with it. Rules:
 *  - JWT_SECRET must be set, at least 32 characters, and not the old public default.
 *  - In production a missing/weak secret stops the server from starting (fail closed).
 *  - Outside production a random secret is generated for this process only, so local dev and
 *    tests still work but tokens can never be forged (they just reset on restart).
 *
 * Read lazily (on first use) so values loaded by dotenv in index.ts are always picked up.
 */
const LEGACY_PUBLIC_SECRET = "fictionfigure_jwt_secret_key_2026";
const MIN_LENGTH = 32;
let cached = null;
function getJwtSecret() {
    if (!cached)
        cached = resolveJwtSecret(process.env);
    return cached;
}
/** Pure rule behind getJwtSecret (exported for tests). */
function resolveJwtSecret(env) {
    const configured = (env.JWT_SECRET || "").trim();
    const problem = !configured
        ? "JWT_SECRET is not set"
        : configured === LEGACY_PUBLIC_SECRET
            ? "JWT_SECRET is the old public default"
            : configured.length < MIN_LENGTH
                ? `JWT_SECRET must be at least ${MIN_LENGTH} characters`
                : null;
    if (!problem)
        return configured;
    if (env.NODE_ENV === "production") {
        throw new Error(`${problem}. Refusing to start: set a long random JWT_SECRET in the server environment.`);
    }
    console.warn(`[security] ${problem}; using a random per-process secret (development only).`);
    return node_crypto_1.default.randomBytes(48).toString("hex");
}
