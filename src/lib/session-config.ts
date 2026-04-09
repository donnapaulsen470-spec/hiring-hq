export const SESSION_COOKIE = process.env.BA_SESSION_COOKIE || "ba_session";
export const SESSION_COOKIE_DOMAIN =
  process.env.BA_SESSION_DOMAIN || (process.env.NODE_ENV === "production" ? ".localhost" : undefined);
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24; // 24h
export const SESSION_REFRESH_AFTER_SECONDS = 60 * 60 * 12; // 12h
