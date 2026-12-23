import { pool } from "./db.js";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const app = createApp(pool);

app.listen(PORT, HOST, () => {
  console.log(`LAWARGA API berjalan di http://${HOST}:${PORT}`);
});
