import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { config } from "./config";
import authRouter from "./routes/auth";
import taskRouter from "./routes/task";

export const app = express();

app.disable("x-powered-by");
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({ name: "Task App API", status: "ok" });
});
app.use("/auth", authRouter);
app.use("/tasks", taskRouter);
app.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof ZodError) {
    const [issue] = error.issues;
    res.status(400).json({ error: [issue.path.join("."), issue.message].filter(Boolean).join(": ") });
    return;
  }
  const status = (error as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    res.status(status).json({ error: "The request could not be read." });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});
