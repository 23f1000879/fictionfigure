"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const jwtSecret_js_1 = require("../config/jwtSecret.js");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const phone_js_1 = require("../utils/phone.js");
const db_js_1 = require("../db.js");
const msg91_js_1 = require("../utils/msg91.js");
const security_js_1 = require("../utils/security.js");
const router = (0, express_1.Router)();
const WINDOW_15_MIN = 15 * 60 * 1000;
// Pre-computed hash so unknown-phone logins take the same time as wrong-password logins.
const TIMING_DUMMY_HASH = bcryptjs_1.default.hashSync("fictionfigure-timing-equaliser", 10);
// 1. Mobile number format check.
// Deliberately does NOT reveal whether a number is registered (prevents account enumeration);
// duplicate registrations are reported only after the owner has verified the number by OTP.
router.post("/check-phone", async (req, res) => {
    try {
        const { phone } = req.body;
        if (!phone) {
            return res.status(400).json({ error: "Mobile number is required" });
        }
        const normalizedPhone = (0, phone_js_1.normalizeIndianPhone)(phone);
        if (!normalizedPhone) {
            return res.status(400).json({ error: "Please enter a valid 10-digit Indian mobile number." });
        }
        res.json({ valid: true, normalizedPhone });
    }
    catch (err) {
        res.status(500).json({ error: "Failed to check mobile number" });
    }
});
// 1b. Account state for a phone number (decides the sign-in path on the server).
// Returns only PASSWORD | ACTIVATE | NEW — never ids, names, email or other account data.
// Rate-limited to keep bulk probing of numbers impractical.
router.post("/phone-status", async (req, res) => {
    try {
        const ip = (0, security_js_1.clientIp)(req);
        const normalizedPhone = (0, phone_js_1.normalizeIndianPhone)(req.body?.phone || "");
        if (!normalizedPhone) {
            return res.status(400).json({ error: "Please enter a valid 10-digit Indian mobile number." });
        }
        if (!(0, security_js_1.allowAttempt)(`phone-status-ip:${ip}`, 20, WINDOW_15_MIN) || !(0, security_js_1.allowAttempt)(`phone-status:${normalizedPhone}`, 10, WINDOW_15_MIN)) {
            return res.status(429).json({ error: security_js_1.TOO_MANY_ATTEMPTS });
        }
        const user = await db_js_1.prisma.user.findFirst({ where: { phone: normalizedPhone }, select: { passwordHash: true } });
        res.json({ state: (0, security_js_1.phoneAccountState)(user), normalizedPhone });
    }
    catch (err) {
        res.status(500).json({ error: "Could not check this number. Please try again." });
    }
});
// Helper Handler for Registration & Verification
const handleRegisterCustomer = async (req, res) => {
    try {
        const { firstName, lastName, phone, password, accessToken, widgetToken, reqId } = req.body;
        const msg91Token = accessToken || widgetToken;
        if (!(0, security_js_1.allowAttempt)(`register:${(0, security_js_1.clientIp)(req)}`, 10, WINDOW_15_MIN)) {
            return res.status(429).json({ error: security_js_1.TOO_MANY_ATTEMPTS });
        }
        if (!firstName || !lastName || !phone || !password) {
            return res.status(400).json({ error: "First name, last name, mobile number, and password are required" });
        }
        if (String(password).length < security_js_1.MIN_PASSWORD_LENGTH) {
            return res.status(400).json({ error: `Password must be at least ${security_js_1.MIN_PASSWORD_LENGTH} characters long` });
        }
        const normalizedPhone = (0, phone_js_1.normalizeIndianPhone)(phone);
        if (!normalizedPhone) {
            return res.status(400).json({ error: "Please enter a valid 10-digit Indian mobile number." });
        }
        if (!msg91Token) {
            return res.status(400).json({ error: "MSG91 OTP access token is required for registration." });
        }
        // STRICT MSG91 SERVER-SIDE ACCESS TOKEN VALIDATION, bound to the submitted number
        const verification = await (0, msg91_js_1.verifyMsg91AccessToken)(msg91Token, reqId);
        if (!verification.ok) {
            return res.status(verification.status || 400).json({ error: verification.error });
        }
        if (!(0, msg91_js_1.phoneBindingOk)(verification, normalizedPhone, "lenient")) {
            return res.status(400).json({ error: "The verified mobile number does not match. Please verify this number again." });
        }
        // Duplicate check only AFTER the caller has proven ownership of the number.
        const existing = await db_js_1.prisma.user.findFirst({ where: { phone: normalizedPhone } });
        if (existing) {
            return res.status(409).json({
                error: "PHONE_ALREADY_REGISTERED",
                message: "An account already exists for this number. Please sign in, or use Forgot password to set a new password.",
            });
        }
        const passwordHash = await bcryptjs_1.default.hash(password, 10);
        let user;
        try {
            user = await db_js_1.prisma.user.create({
                data: {
                    firstName: firstName.trim(),
                    lastName: lastName.trim(),
                    phone: normalizedPhone,
                    passwordHash,
                    phoneVerified: true,
                    isVerified: true,
                    role: "CUSTOMER",
                    email: null,
                },
            });
        }
        catch (dbErr) {
            if (dbErr.code === "P2002") {
                return res.status(409).json({
                    error: "PHONE_ALREADY_REGISTERED",
                    message: "An account already exists for this number. Please sign in, or use Forgot password to set a new password.",
                });
            }
            throw dbErr;
        }
        const token = jsonwebtoken_1.default.sign({ userId: user.id, phone: user.phone, role: "CUSTOMER" }, (0, jwtSecret_js_1.getJwtSecret)(), { expiresIn: "7d" });
        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                phone: user.phone,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
                phoneVerified: user.phoneVerified,
            },
        });
    }
    catch (err) {
        console.error("register-customer error");
        res.status(500).json({ error: "Registration failed. Please try again." });
    }
};
// 2. Strict Server-Side Access Token Verification API (register-customer & verify-phone)
router.post("/register-customer", handleRegisterCustomer);
router.post("/verify-phone", handleRegisterCustomer);
// 3. Customer & Admin Login — identifier + password are always required.
router.post("/login", async (req, res) => {
    try {
        const { identifier, phone, email, password } = req.body;
        const rawTarget = (identifier || phone || email || "").trim();
        if (!rawTarget || !password) {
            return res.status(400).json({ error: "Mobile number (or email) and password are required" });
        }
        const ip = (0, security_js_1.clientIp)(req);
        // Per-account cap that does not depend on the client IP: the IP comes from X-Forwarded-For,
        // which a caller can fake, so IP-only limits could be dodged to guess a password (e.g. admin's).
        // Phone formats (+91 / 91 / 10-digit) collapse to one key so they can't be used to reset it.
        const accountKey = rawTarget.includes("@") ? rawTarget.toLowerCase() : rawTarget.replace(/\D/g, "").slice(-10);
        if (!(0, security_js_1.allowAttempt)(`login:${ip}:${rawTarget.toLowerCase()}`, 8, WINDOW_15_MIN) ||
            !(0, security_js_1.allowAttempt)(`login-ip:${ip}`, 40, WINDOW_15_MIN) ||
            !(0, security_js_1.allowAttempt)(`login-account:${accountKey}`, 20, WINDOW_15_MIN)) {
            return res.status(429).json({ error: security_js_1.TOO_MANY_ATTEMPTS });
        }
        let user = null;
        if (rawTarget.includes("@")) {
            user = await db_js_1.prisma.user.findFirst({
                where: { email: rawTarget.toLowerCase() },
            });
        }
        else {
            const normalizedPhone = (0, phone_js_1.normalizeIndianPhone)(rawTarget);
            const searchTarget = normalizedPhone || rawTarget;
            user = await db_js_1.prisma.user.findFirst({
                where: {
                    OR: [
                        { phone: searchTarget },
                        { phone: rawTarget },
                    ],
                },
            });
        }
        // Same work and same message for unknown accounts, wrong passwords and
        // passwordless legacy accounts (placeholder hashes never match).
        const isValid = await bcryptjs_1.default.compare(String(password), user ? user.passwordHash : TIMING_DUMMY_HASH);
        if (!user || !isValid) {
            return res.status(401).json({ error: "Invalid mobile number or password" });
        }
        if (user.isBlocked) {
            return res.status(403).json({ error: "Account suspended by administrator" });
        }
        const token = jsonwebtoken_1.default.sign({ userId: user.id, email: user.email, phone: user.phone, role: user.role }, (0, jwtSecret_js_1.getJwtSecret)(), { expiresIn: "7d" });
        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                email: user.email,
                phone: user.phone,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
                phoneVerified: user.phoneVerified,
            },
        });
    }
    catch (err) {
        res.status(500).json({ error: "Login failed. Please try again." });
    }
});
// 3b. Forgot password: OTP (strictly bound to the number) -> new password.
// Also the migration path for legacy checkout accounts that never had a password.
router.post("/reset-password", async (req, res) => {
    try {
        const { phone, accessToken, widgetToken, reqId, newPassword } = req.body;
        const ip = (0, security_js_1.clientIp)(req);
        if (!(0, security_js_1.allowAttempt)(`reset-ip:${ip}`, 10, WINDOW_15_MIN)) {
            return res.status(429).json({ error: security_js_1.TOO_MANY_ATTEMPTS });
        }
        const normalizedPhone = (0, phone_js_1.normalizeIndianPhone)(phone || "");
        if (!normalizedPhone) {
            return res.status(400).json({ error: "Please enter a valid 10-digit Indian mobile number." });
        }
        if (!(0, security_js_1.allowAttempt)(`reset-phone:${normalizedPhone}`, 5, WINDOW_15_MIN)) {
            return res.status(429).json({ error: security_js_1.TOO_MANY_ATTEMPTS });
        }
        if (!newPassword || String(newPassword).length < security_js_1.MIN_PASSWORD_LENGTH) {
            return res.status(400).json({ error: `Password must be at least ${security_js_1.MIN_PASSWORD_LENGTH} characters long` });
        }
        const verification = await (0, msg91_js_1.verifyMsg91AccessToken)(accessToken || widgetToken, reqId);
        if (!verification.ok) {
            return res.status(verification.status || 400).json({ error: verification.error });
        }
        if (!(0, msg91_js_1.phoneBindingOk)(verification, normalizedPhone, "strict")) {
            return res.status(400).json({ error: "We couldn't confirm this number. Please verify it again with a new OTP." });
        }
        // The caller has proven ownership of this number, so a specific answer is safe here.
        const user = await db_js_1.prisma.user.findFirst({ where: { phone: normalizedPhone } });
        if (!user) {
            return res.status(404).json({ error: "NO_ACCOUNT", message: "No account uses this number yet. Create an account instead." });
        }
        if (user.isBlocked) {
            return res.status(403).json({ error: "Account suspended by administrator" });
        }
        await db_js_1.prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: await bcryptjs_1.default.hash(String(newPassword), 10), phoneVerified: true },
        });
        res.json({ success: true, message: "Password updated. You can now sign in with your new password." });
    }
    catch (err) {
        console.error("reset-password error");
        res.status(500).json({ error: "Password reset failed. Please try again." });
    }
});
// 4. Verify Authenticated Session
router.get("/me", async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ authenticated: false });
        }
        const token = authHeader.split(" ")[1];
        const decoded = jsonwebtoken_1.default.verify(token, (0, jwtSecret_js_1.getJwtSecret)());
        const user = await db_js_1.prisma.user.findUnique({
            where: { id: decoded.userId },
            select: {
                id: true,
                email: true,
                phone: true,
                firstName: true,
                lastName: true,
                role: true,
                phoneVerified: true,
                isVerified: true,
                isBlocked: true,
                orders: {
                    orderBy: { createdAt: "desc" },
                    take: 3,
                    select: {
                        id: true,
                        orderNumber: true,
                        totalAmount: true,
                        status: true,
                        createdAt: true,
                        items: {
                            take: 1,
                            select: {
                                title: true,
                                price: true,
                                quantity: true,
                            },
                        },
                    },
                },
                _count: {
                    select: {
                        orders: true,
                        addresses: true,
                    },
                },
            },
        });
        if (!user || user.isBlocked)
            return res.status(401).json({ authenticated: false });
        res.json({ authenticated: true, user });
    }
    catch (err) {
        res.status(401).json({ authenticated: false });
    }
});
// 5. Update Customer Profile
router.put("/me", async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ error: "Authentication required" });
        }
        const token = authHeader.split(" ")[1];
        const decoded = jsonwebtoken_1.default.verify(token, (0, jwtSecret_js_1.getJwtSecret)());
        const { firstName, lastName, email } = req.body || {};
        if (!firstName || !firstName.trim() || !lastName || !lastName.trim()) {
            return res.status(400).json({ error: "First name and last name are required." });
        }
        let cleanEmail = null;
        if (email && String(email).trim()) {
            cleanEmail = String(email).trim().toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                return res.status(400).json({ error: "Please enter a valid email address." });
            }
            // Check email uniqueness among other users
            const existingUser = await db_js_1.prisma.user.findFirst({
                where: {
                    email: cleanEmail,
                    NOT: { id: decoded.userId },
                },
            });
            if (existingUser) {
                return res.status(400).json({ error: "Email address is already in use by another account." });
            }
        }
        const updatedUser = await db_js_1.prisma.user.update({
            where: { id: decoded.userId },
            data: {
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                email: cleanEmail,
            },
            select: {
                id: true,
                email: true,
                phone: true,
                firstName: true,
                lastName: true,
                role: true,
                phoneVerified: true,
                isVerified: true,
            },
        });
        res.json({ success: true, user: updatedUser });
    }
    catch (err) {
        res.status(500).json({ error: err.message || "Failed to update profile." });
    }
});
router.patch("/me", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Authentication required" });
    }
    try {
        const token = authHeader.split(" ")[1];
        const decoded = jsonwebtoken_1.default.verify(token, (0, jwtSecret_js_1.getJwtSecret)());
        const { firstName, lastName, email } = req.body || {};
        const dataToUpdate = {};
        if (firstName && firstName.trim())
            dataToUpdate.firstName = firstName.trim();
        if (lastName && lastName.trim())
            dataToUpdate.lastName = lastName.trim();
        if (email !== undefined) {
            if (email && String(email).trim()) {
                const cleanEmail = String(email).trim().toLowerCase();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                    return res.status(400).json({ error: "Please enter a valid email address." });
                }
                const existingUser = await db_js_1.prisma.user.findFirst({
                    where: {
                        email: cleanEmail,
                        NOT: { id: decoded.userId },
                    },
                });
                if (existingUser) {
                    return res.status(400).json({ error: "Email address is already in use by another account." });
                }
                dataToUpdate.email = cleanEmail;
            }
            else {
                dataToUpdate.email = null;
            }
        }
        const updatedUser = await db_js_1.prisma.user.update({
            where: { id: decoded.userId },
            data: dataToUpdate,
            select: {
                id: true,
                email: true,
                phone: true,
                firstName: true,
                lastName: true,
                role: true,
                phoneVerified: true,
                isVerified: true,
            },
        });
        res.json({ success: true, user: updatedUser });
    }
    catch (err) {
        res.status(500).json({ error: err.message || "Failed to update profile." });
    }
});
exports.default = router;
