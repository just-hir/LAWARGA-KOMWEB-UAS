export const VALID_STATUSES = ["baru", "diproses", "selesai"];

export function parsePositiveId(rawId) {
  if (typeof rawId !== "string" || !/^[1-9]\d*$/.test(rawId)) {
    return null;
  }
  return Number(rawId);
}

export function validateCreate(body) {
  const fields = [];
  const messages = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Body JSON tidak valid.",
        fields: ["judul", "lokasi"],
      },
    };
  }

  let judul = "";
  if (typeof body.judul !== "string") {
    fields.push("judul");
    messages.push("judul wajib berupa teks");
  } else {
    judul = body.judul.trim();
    if (judul.length < 1 || judul.length > 120) {
      fields.push("judul");
      messages.push("judul harus 1-120 karakter");
    }
  }

  let lokasi = "";
  if (typeof body.lokasi !== "string") {
    fields.push("lokasi");
    messages.push("lokasi wajib berupa teks");
  } else {
    lokasi = body.lokasi.trim();
    if (lokasi.length < 1 || lokasi.length > 80) {
      fields.push("lokasi");
      messages.push("lokasi harus 1-80 karakter");
    }
  }

  if (fields.length > 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: messages.join("; "),
        fields,
      },
    };
  }

  return { ok: true, value: { judul, lokasi } };
}

export function validateStatus(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Body JSON tidak valid.",
        fields: ["status"],
      },
    };
  }

  if (typeof body.status !== "string" || !VALID_STATUSES.includes(body.status)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "status harus salah satu dari: baru, diproses, selesai.",
        fields: ["status"],
      },
    };
  }

  return { ok: true, value: { status: body.status } };
}