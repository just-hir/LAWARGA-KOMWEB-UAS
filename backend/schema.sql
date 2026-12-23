CREATE TABLE IF NOT EXISTS laporan (
  id SERIAL PRIMARY KEY,
  judul VARCHAR(120) NOT NULL,
  lokasi VARCHAR(80) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'baru'
    CHECK (status IN ('baru', 'diproses', 'selesai')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO laporan (judul, lokasi, status) VALUES
  ('Lampu jalan mati', 'Jl. penguin II', 'diproses'),
  ('Saluran air tersumbat sampah', 'Depan Taman Warga', 'baru');
