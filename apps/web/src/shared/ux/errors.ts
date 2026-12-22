export type ErrorInfo = { message: string; code?: string; fields: string[] };
export class RequestTimeoutError extends Error {
  code = "REQUEST_TIMEOUT";
  constructor() {
    super(
      "The request took too long. Check the current status before trying again.",
    );
  }
}
export function mapError(error: unknown): ErrorInfo {
  const e = (error && typeof error === "object" ? error : {}) as {
    message?: string;
    code?: string;
    status?: number;
    fields?: unknown;
  };
  const messages: Record<string, string> = {
    REQUEST_TIMEOUT:
      "The request took too long. Check the current status before trying again.",
    INVALID_EMAIL: "Enter a valid email address.",
    INVALID_USERNAME:
      "Use 3 to 20 letters, numbers or underscores for your username.",
    WEAK_PASSWORD: "Use a stronger password with at least 8 characters.",
    COMMON_PASSWORD: "Choose a less common password.",
    PASSWORD_INVALID: "The password is incorrect. Try again.",
    SESSION_EXPIRED: "Your session expired. Sign in again.",
    EMAIL_NOT_VERIFIED: "Confirm your email before signing in.",
    USERNAME_RESERVED: "Choose another username.",
    TOKEN_INVALID: "This link is invalid or has expired. Request a new link.",
    LOGIN_FAILED: "Email, username or password is incorrect. Try again.",
    ACCOUNT_EXISTS: "That email or username is already in use.",
  };
  const fields = Array.isArray(e.fields)
    ? e.fields.filter((x): x is string => typeof x === "string")
    : [];
  if (!fields.length) {
    if (e.code === "INVALID_EMAIL") fields.push("email");
    if (e.code === "INVALID_USERNAME" || e.code === "USERNAME_RESERVED")
      fields.push("username");
    if (e.code === "WEAK_PASSWORD" || e.code === "COMMON_PASSWORD")
      fields.push("password");
  }
  let message =
    (e.code && messages[e.code]) ||
    e.message ||
    "Something went wrong. Please try again.";
  if (error instanceof TypeError && !e.status)
    message =
      "Could not connect to Campus. Check your connection and try again.";
  else if (e.status && e.status >= 500)
    message =
      "Campus could not complete the request. Please try again shortly.";
  else if (e.status === 401 && !e.code) message = "Sign in again to continue.";
  else if (e.status === 403 && !e.message)
    message = "This action is unavailable for your account.";
  return { message, code: e.code, fields };
}
