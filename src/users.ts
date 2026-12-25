import { eq } from "drizzle-orm";
import { db } from "./db";
import { users } from "./db/schema";

/** The columns that are safe to send to a client. Never add the password here. */
export const publicUser = {
  id: users.id,
  name: users.name,
  email: users.email,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export async function findPublicUser(id: string) {
  const [user] = await db.select(publicUser).from(users).where(eq(users.id, id));
  return user;
}
