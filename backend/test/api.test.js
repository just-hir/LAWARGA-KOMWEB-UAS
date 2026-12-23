import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { validateCreate, validateStatus } from "../src/validators.js";

function createFakeDb() {
  const rows = [
    { id: 1, judul: "Lampu mati", lokasi: "Gedung A", status: "baru" },
  ];
  let nextId = 2;

  return {
    async query(sql, params = []) {
      if (sql.startsWith("SELECT * FROM laporan WHERE status = $1")) {
        return { rows: rows.filter((r) => r.status === params[0]) };
      }
      if (sql.startsWith("SELECT * FROM laporan WHERE id = $1")) {
        return { rows: rows.filter((r) => r.id === params[0]) };
      }
      if (sql.startsWith("SELECT * FROM laporan")) {
        return { rows: [...rows].reverse() };
      }
      if (sql.startsWith("INSERT INTO laporan")) {
        const newRow = {
          id: nextId++,
          judul: params[0],
          lokasi: params[1],
          status: "baru",
        };
        rows.push(newRow);
        return { rows: [newRow] };
      }
      if (sql.startsWith("UPDATE laporan SET status = $1 WHERE id = $2")) {
        const idx = rows.findIndex((r) => r.id === params[1]);
        if (idx === -1) return { rows: [] };
        rows[idx] = { ...rows[idx], status: params[0] };
        return { rows: [rows[idx]] };
      }
      if (sql.startsWith("DELETE FROM laporan WHERE id = $1")) {
        const idx = rows.findIndex((r) => r.id === params[0]);
        if (idx === -1) return { rows: [] };
        const [removed] = rows.splice(idx, 1);
        return { rows: [removed] };
      }
      return { rows: [] };
    },
  };
}

async function withServer(fn) {
  const server = createApp(createFakeDb()).listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("validateCreate menolak input kosong", () => {
  const res = validateCreate({ judul: "   ", lokasi: "" });
  assert.equal(res.ok, false);
  assert.equal(res.error.code, "VALIDATION_ERROR");
  assert.deepEqual(res.error.fields, ["judul", "lokasi"]);
});

test("validateStatus menolak status di luar daftar", () => {
  const res = validateStatus({ status: "arsip" });
  assert.equal(res.ok, false);
  assert.deepEqual(res.error.fields, ["status"]);
});

test("GET /health mengembalikan 200 status ok", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(body, { status: "ok" });
  });
});

test("GET /api/laporan mengembalikan 200", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/laporan`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(Array.isArray(body.data), true);
  });
});

test("POST valid -> 201 dan POST invalid -> 400", async () => {
  await withServer(async (baseUrl) => {
    const okRes = await fetch(`${baseUrl}/api/laporan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ judul: "AC bocor", lokasi: "Ruang 204" }),
    });
    const okBody = await okRes.json();
    assert.equal(okRes.status, 201);
    assert.equal(okBody.data.status, "baru");

    const badRes = await fetch(`${baseUrl}/api/laporan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ judul: "", lokasi: "" }),
    });
    const badBody = await badRes.json();
    assert.equal(badRes.status, 400);
    assert.equal(badBody.error.code, "VALIDATION_ERROR");
  });
});

test("PATCH valid -> 200, status salah -> 400, ID tidak ada -> 404", async () => {
  await withServer(async (baseUrl) => {
    const okRes = await fetch(`${baseUrl}/api/laporan/1`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "diproses" }),
    });
    const okBody = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(okBody.data.status, "diproses");

    const badStatus = await fetch(`${baseUrl}/api/laporan/1`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "batal" }),
    });
    assert.equal(badStatus.status, 400);

    const notFound = await fetch(`${baseUrl}/api/laporan/999`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "selesai" }),
    });
    assert.equal(notFound.status, 404);
  });
});