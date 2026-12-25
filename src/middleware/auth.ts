import { NextFunction, Request, Response } from "express";
import { readToken } from "../tokens";
import { findPublicUser } from "../users";

export type SignedInUser = NonNullable<Awaited<ReturnType<typeof findPublicUser>>>;

/** Requires a valid x-auth-token header, then puts the user in res.locals.user. */
export async function auth(req: Request, res: Response<unknown, { user: SignedInUser }>, next: NextFunction) {
  const userId = readToken(req.header("x-auth-token"));
  const user = userId ? await findPublicUser(userId) : undefined;
  if (!user) {
    res.status(401).json({ error: "Please log in again." });
    return;
  }
  res.locals.user = user;
  next();
}
