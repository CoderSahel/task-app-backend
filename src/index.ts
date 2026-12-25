import { app } from "./app";
import { config } from "./config";
import { prepareDatabase } from "./db";

async function start() {
  await prepareDatabase();
  app.listen(config.port, () => {
    console.log(`Server started on port ${config.port}`);
  });
}

start().catch((error) => {
  console.error("Could not start the server:", error);
  process.exit(1);
});
