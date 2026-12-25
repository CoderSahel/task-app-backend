import { and, desc, eq, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { db } from "../db";
import { tasks } from "../db/schema";
import { auth } from "../middleware/auth";

// Only these fields are read from a request. The owner always comes from the login.
const taskFields = {
  title: z.string().trim().min(1, "Enter a title.").max(200),
  description: z.string().max(5000),
  hexColor: z.string().regex(/^[0-9a-f]{6}$/i, "Color must be 6 hex digits."),
  dueAt: z.coerce.date(),
};
const newTask = z.object({ ...taskFields, dueAt: taskFields.dueAt.optional() });
const syncedTask = z.object({
  id: z.guid(),
  ...taskFields,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
const deleteBody = z.object({ taskId: z.guid() });

const taskRouter = Router();
taskRouter.use(auth);

taskRouter.post("/", async (req, res) => {
  const [task] = await db
    .insert(tasks)
    .values({ ...newTask.parse(req.body), uid: res.locals.user.id })
    .returning();
  res.status(201).json(task);
});

taskRouter.get("/", async (_req, res) => {
  res.json(
    await db.select().from(tasks).where(eq(tasks.uid, res.locals.user.id)).orderBy(desc(tasks.createdAt))
  );
});

taskRouter.delete("/", async (req, res) => {
  const { taskId } = deleteBody.parse(req.body);
  const deleted = await db
    .delete(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.uid, res.locals.user.id)))
    .returning({ id: tasks.id });
  if (!deleted.length) {
    res.status(404).json({ error: "Task not found." });
    return;
  }
  res.json(true);
});

// Saves tasks made offline. Safe to send again: a task that already exists is updated.
taskRouter.post("/sync", async (req, res) => {
  const uid: string = res.locals.user.id;
  const sent = z.array(syncedTask).max(500).parse(req.body);
  // Postgres rejects an upsert that has the same id twice, so keep the last copy.
  const rows = [...new Map(sent.map((task) => [task.id, { ...task, uid }])).values()];
  if (!rows.length) {
    res.status(201).json([]);
    return;
  }
  const saved = await db
    .insert(tasks)
    .values(rows)
    .onConflictDoUpdate({
      target: tasks.id,
      set: {
        title: sql`excluded.title`,
        description: sql`excluded.description`,
        hexColor: sql`excluded.hex_color`,
        dueAt: sql`excluded.due_at`,
        updatedAt: sql`excluded.updated_at`,
      },
      // Never overwrite another user's task, or a newer copy.
      setWhere: sql`${tasks.uid} = ${uid} and ${tasks.updatedAt} <= excluded.updated_at`,
    })
    .returning();
  res.status(201).json(saved);
});

export default taskRouter;
