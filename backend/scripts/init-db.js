import { pool } from "../src/db.js";

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS laporan (
    id SERIAL PRIMARY KEY,
    judul VARCHAR(120) NOT NULL,
    lokasi VARCHAR(80) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'baru'
      CHECK (status IN ('baru', 'diproses', 'selesai')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
`;

const SEED_ROWS = [
  ["Lampu jalan mati", "Jl. penguin II", "diproses"],
  ["Saluran air tersumbat sampah", "Depan Taman Warga", "baru"],
];

async function initDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL belum diatur.");
  }

  await pool.query(CREATE_TABLE_SQL);
  console.log("Tabel 'laporan' siap digunakan.");

  const countResult = await pool.query("SELECT COUNT(*)::int AS total FROM laporan;");
  const total = countResult.rows[0]?.total ?? 0;

  if (total === 0) {
    for (const [judul, lokasi, status] of SEED_ROWS) {
      await pool.query(
        "INSERT INTO laporan (judul, lokasi, status) VALUES ($1, $2, $3);",
        [judul, lokasi, status]
      );
    }
    console.log(`Data awal berhasil ditambahkan (${SEED_ROWS.length} baris).`);
  } else {
    console.log(`Data sudah ada (${total} baris), seed dilewati.`);
  }
}

try {
  await initDb();
} catch (err) {
  console.error("Inisialisasi database gagal:", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
