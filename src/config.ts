import { randomBytes } from "crypto";

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.warn("JWT_SECRET is not set. Using a random key, so logins end when the server restarts.");
    return randomBytes(32).toString("hex");
  }
  if (secret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
  return secret;
}

export const config = {
  port: Number(process.env.PORT ?? 8000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: jwtSecret(),
  corsOrigins: (process.env.CORS_ALLOWED_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
