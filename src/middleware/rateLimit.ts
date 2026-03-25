import rateLimit from "express-rate-limit";

/**
 * Auth routes: prevent brute-force. Do not allow exceeding the timing window.
 * 10 attempts per 15 minutes per IP. Secure token-based flow relies on JWT expiry (e.g. 7d).
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: { error: "Too many attempts. Try again after 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Contact form: prevent spam. 5 submissions per 15 minutes per IP.
 */
export const contactRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: "Too many contact requests. Try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});
