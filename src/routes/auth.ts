import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { db } from "../db";
import { users } from "../db/schema";
import { auth } from "../middleware/auth";
import { createToken, readToken } from "../tokens";
import { findPublicUser, publicUser } from "../users";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email."));

const signUpBody = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email,
  // bcrypt only reads the first 72 bytes.
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .refine((value) => Buffer.byteLength(value) <= 72, "Password is too long."),
});

const loginBody = z.object({ email, password: z.string() });

const authRouter = Router();

authRouter.post("/signup", async (req, res) => {
  const { name, email, password } = signUpBody.parse(req.body);
  const [user] = await db
    .insert(users)
    .values({ name, email, password: await bcrypt.hash(password, 10) })
    .onConflictDoNothing({ target: users.email })
    .returning(publicUser);
  if (!user) {
    res.status(400).json({ error: "User with the same email already exists!" });
    return;
  }
  res.status(201).json(user);
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = loginBody.parse(req.body);
  const [found] = await db.select().from(users).where(eq(users.email, email));
  // The same answer for both cases, so a stranger cannot learn who has an account.
  if (!found || !(await bcrypt.compare(password, found.password))) {
    res.status(400).json({ error: "Incorrect email or password!" });
    return;
  }
  const { password: _hash, ...user } = found;
  res.json({ token: createToken(user.id), ...user });
});

authRouter.post("/tokenIsValid", async (req, res) => {
  const userId = readToken(req.header("x-auth-token"));
  res.json(Boolean(userId && (await findPublicUser(userId))));
});

authRouter.get("/", auth, (req, res) => {
  res.json({ ...res.locals.user, token: req.header("x-auth-token") });
});

export default authRouter;
