import jwt from "jsonwebtoken";
import { config } from "./config";

export const createToken = (userId: string) =>
  jwt.sign({ id: userId }, config.jwtSecret, { expiresIn: "30d" });

/** Returns the user id, or null if the token is bad or expired. */
export function readToken(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    return typeof payload === "object" && typeof payload.id === "string" ? payload.id : null;
  } catch {
    return null;
  }
}
