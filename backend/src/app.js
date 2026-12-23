import express from "express";
import cors from "cors";
import {
  VALID_STATUSES,
  parsePositiveId,
  validateCreate,
  validateStatus,
} from "./validators.js";

function getAllowedOrigins() {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (!raw) {
    return ["http://localhost:5173", "http://127.0.0.1:5173"];
  }
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function createApp(db) {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, "");
        if (allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
    })
  );
  app.use(express.json());

  app.get("/health", (_req, res) => {
    return res.status(200).json({ status: "ok" });
  });

  app.get("/api/laporan", async (req, res) => {
    const { status } = req.query;

    if (status !== undefined && status !== "") {
      if (typeof status !== "string" || !VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Filter status harus salah satu dari: baru, diproses, selesai.",
            fields: ["status"],
          },
        });
      }

      const result = await db.query(
        "SELECT * FROM laporan WHERE status = $1 ORDER BY id DESC",
        [status]
      );
      return res.status(200).json({ data: result.rows });
    }

    const result = await db.query("SELECT * FROM laporan ORDER BY id DESC");
    return res.status(200).json({ data: result.rows });
  });

  app.get("/api/laporan/:id", async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "ID harus berupa bilangan bulat positif.",
          fields: ["id"],
        },
      });
    }

    const result = await db.query("SELECT * FROM laporan WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Laporan tidak ditemukan.",
          fields: [],
        },
      });
    }

    return res.status(200).json({ data: result.rows[0] });
  });

  app.post("/api/laporan", async (req, res) => {
    const check = validateCreate(req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    const { judul, lokasi } = check.value;
    const result = await db.query(
      "INSERT INTO laporan (judul, lokasi) VALUES ($1, $2) RETURNING *",
      [judul, lokasi]
    );

    return res.status(201).json({ data: result.rows[0] });
  });

  app.patch("/api/laporan/:id", async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "ID harus berupa bilangan bulat positif.",
          fields: ["id"],
        },
      });
    }

    const check = validateStatus(req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    const { status } = check.value;
    const result = await db.query(
      "UPDATE laporan SET status = $1 WHERE id = $2 RETURNING *",
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Laporan tidak ditemukan.",
          fields: [],
        },
      });
    }

    return res.status(200).json({ data: result.rows[0] });
  });

  app.delete("/api/laporan/:id", async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "ID harus berupa bilangan bulat positif.",
          fields: ["id"],
        },
      });
    }

    const result = await db.query(
      "DELETE FROM laporan WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Laporan tidak ditemukan.",
          fields: [],
        },
      });
    }

    return res.status(200).json({ data: result.rows[0] });
  });

  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Format JSON tidak valid.",
          fields: [],
        },
      });
    }

    console.error(err);
    return res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Terjadi kesalahan pada server.",
        fields: [],
      },
    });
  });

  return app;
}