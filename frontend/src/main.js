const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api/laporan"
).replace(/\/+$/, "");

const URUTAN_STATUS = {
  baru: "diproses",
  diproses: "selesai",
  selesai: "baru",
};

const LABEL_STATUS = {
  baru: "Baru",
  diproses: "Diproses",
  selesai: "Selesai",
};

const statTotal = document.querySelector("#stat-total");
const statProses = document.querySelector("#stat-proses");
const statSelesai = document.querySelector("#stat-selesai");
const previewEl = document.querySelector("#laporan-preview");

const form = document.querySelector("#laporan-form");
const judulInput = document.querySelector("#judul");
const lokasiInput = document.querySelector("#lokasi");
const feedbackEl = document.querySelector("#form-feedback");

const listEl = document.querySelector("#laporan-list");
const listFeedbackEl = document.querySelector("#list-feedback");
const searchInput = document.querySelector("#search-input");
const filterStatus = document.querySelector("#filter-status");

let daftarLaporan = [];
let isLoading = false;
let loadError = "";
let latestRequestId = 0;

function formatTanggal(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getNextStatus(status) {
  return URUTAN_STATUS[status] || "baru";
}

function getStatusLabel(status) {
  return LABEL_STATUS[status] || status;
}

function setFeedback(el, message, type = "info", linkInfo = null) {
  if (!el) return;
  el.classList.remove("feedback-success", "feedback-error", "feedback-info");

  if (!message) {
    el.textContent = "";
    return;
  }

  el.classList.add(`feedback-${type}`);
  el.textContent = message;

  if (linkInfo && linkInfo.href && linkInfo.text) {
    const spasi = document.createTextNode(" ");
    const link = document.createElement("a");
    link.href = linkInfo.href;
    link.textContent = linkInfo.text;
    el.append(spasi, link);
  }
}

async function parseErrorMessage(response, fallback) {
  try {
    const body = await response.json();
    if (body && body.error && typeof body.error.message === "string") {
      return body.error.message;
    }
  } catch {
  }
  return fallback;
}

function formatFetchError(err, fallback) {
  if (err instanceof TypeError) {
    return `Tidak dapat terhubung ke server API (${API_URL}). Pastikan backend sedang berjalan dan CORS sudah diizinkan.`;
  }
  return err?.message || fallback;
}

function buatElemenState(message, variant = "empty") {
  const p = document.createElement("p");
  p.className = `card empty-state ${variant}-state`;
  p.textContent = message;
  return p;
}

function buatKartuLaporan(item, tampilkanAksi = false) {
  const status = typeof item.status === "string" ? item.status.toLowerCase() : "baru";
  const nextStatus = getNextStatus(status);

  const article = document.createElement("article");
  article.className = "card laporan-card";

  const metaRow = document.createElement("div");
  metaRow.className = "meta-row";

  const tanggalEl = document.createElement("span");
  tanggalEl.className = "laporan-date";
  const formattedDate = formatTanggal(item.created_at);
  tanggalEl.textContent = formattedDate ? formattedDate : `Laporan #${item.id}`;

  const badge = document.createElement("span");
  badge.className = `badge badge-${status}`;
  badge.textContent = getStatusLabel(status);

  metaRow.append(tanggalEl, badge);

  const titleEl = document.createElement("h3");
  titleEl.textContent = String(item.judul ?? "");

  const lokasiEl = document.createElement("p");
  lokasiEl.className = "lokasi";
  lokasiEl.textContent = `Lokasi: ${String(item.lokasi ?? "")}`;

  article.append(metaRow, titleEl, lokasiEl);

  if (tampilkanAksi) {
    const actions = document.createElement("div");
    actions.className = "card-actions";

    const btnStatus = document.createElement("button");
    btnStatus.type = "button";
    btnStatus.className = "btn-small";
    btnStatus.dataset.action = "status";
    btnStatus.dataset.id = String(item.id);
    btnStatus.dataset.nextStatus = nextStatus;
    btnStatus.textContent = `Ubah ke ${getStatusLabel(nextStatus)}`;

    const btnHapus = document.createElement("button");
    btnHapus.type = "button";
    btnHapus.className = "btn-small btn-danger";
    btnHapus.dataset.action = "hapus";
    btnHapus.dataset.id = String(item.id);
    btnHapus.textContent = "Hapus";

    actions.append(btnStatus, btnHapus);
    article.append(actions);
  }

  return article;
}

function updateStats() {
  if (!statTotal || !statProses || !statSelesai) return;

  if (isLoading) {
    statTotal.textContent = "...";
    statProses.textContent = "...";
    statSelesai.textContent = "...";
    return;
  }

  if (loadError) {
    statTotal.textContent = "-";
    statProses.textContent = "-";
    statSelesai.textContent = "-";
    return;
  }

  statTotal.textContent = String(daftarLaporan.length);
  statProses.textContent = String(
    daftarLaporan.filter((item) => item.status === "diproses").length
  );
  statSelesai.textContent = String(
    daftarLaporan.filter((item) => item.status === "selesai").length
  );
}

function renderPreview() {
  if (!previewEl) return;

  if (isLoading) {
    previewEl.replaceChildren(buatElemenState("Memuat laporan terbaru...", "loading"));
    return;
  }

  if (loadError) {
    previewEl.replaceChildren(buatElemenState(loadError, "error"));
    return;
  }

  const terbaru = daftarLaporan.slice(0, 3);
  if (terbaru.length === 0) {
    previewEl.replaceChildren(buatElemenState("Belum ada laporan masuk.", "empty"));
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const item of terbaru) {
    fragment.append(buatKartuLaporan(item, false));
  }
  previewEl.replaceChildren(fragment);
}

function renderList() {
  if (!listEl) return;

  if (isLoading) {
    listEl.replaceChildren(buatElemenState("Memuat daftar laporan...", "loading"));
    return;
  }

  if (loadError) {
    listEl.replaceChildren(buatElemenState(loadError, "error"));
    return;
  }

  const kataKunci = searchInput ? searchInput.value.trim().toLowerCase() : "";

  const hasil = daftarLaporan.filter((item) => {
    if (!kataKunci) return true;
    const judul = String(item.judul ?? "").toLowerCase();
    const lokasi = String(item.lokasi ?? "").toLowerCase();
    return judul.includes(kataKunci) || lokasi.includes(kataKunci);
  });

  if (hasil.length === 0) {
    const pesanKosong =
      daftarLaporan.length === 0 && !filterStatus?.value
        ? "Belum ada laporan masuk."
        : "Belum ada laporan yang cocok.";
    listEl.replaceChildren(buatElemenState(pesanKosong, "empty"));
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const item of hasil) {
    fragment.append(buatKartuLaporan(item, true));
  }
  listEl.replaceChildren(fragment);
}

async function loadItems() {
  const requestId = ++latestRequestId;
  const statusFilter = filterStatus ? filterStatus.value.trim() : "";
  const url = statusFilter
    ? `${API_URL}?status=${encodeURIComponent(statusFilter)}`
    : API_URL;

  isLoading = true;
  loadError = "";
  updateStats();
  renderPreview();
  renderList();

  try {
    const response = await fetch(url);
    if (!response.ok) {
      const message = await parseErrorMessage(
        response,
        `Gagal memuat data laporan (HTTP ${response.status}).`
      );
      throw new Error(message);
    }

    const result = await response.json();
    if (requestId !== latestRequestId) return;

    daftarLaporan = Array.isArray(result.data) ? result.data : [];
    loadError = "";
  } catch (err) {
    if (requestId !== latestRequestId) return;
    daftarLaporan = [];
    loadError = formatFetchError(err, "Gagal memuat data laporan.");
  } finally {
    if (requestId !== latestRequestId) return;
    isLoading = false;
    updateStats();
    renderPreview();
    renderList();
  }
}

async function createItem(event) {
  event.preventDefault();
  if (!form || !judulInput || !lokasiInput) return;

  const judul = judulInput.value.trim();
  const lokasi = lokasiInput.value.trim();

  if (judul.length < 1 || judul.length > 120) {
    setFeedback(feedbackEl, "Judul wajib diisi (1–120 karakter).", "error");
    judulInput.focus();
    return;
  }

  if (lokasi.length < 1 || lokasi.length > 80) {
    setFeedback(feedbackEl, "Lokasi wajib diisi (1–80 karakter).", "error");
    lokasiInput.focus();
    return;
  }

  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  setFeedback(feedbackEl, "Mengirim laporan...", "info");

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ judul, lokasi }),
    });

    if (!response.ok) {
      const message = await parseErrorMessage(
        response,
        `Gagal mengirim laporan (HTTP ${response.status}).`
      );
      setFeedback(feedbackEl, `Gagal: ${message}`, "error");
      return;
    }

    await response.json();
    form.reset();
    setFeedback(feedbackEl, "Laporan berhasil dikirim!", "success", {
      href: "/laporan.html",
      text: "Lihat di Daftar Laporan",
    });

    if (listEl || previewEl || statTotal) {
      await loadItems();
    }
  } catch (err) {
    setFeedback(
      feedbackEl,
      formatFetchError(err, "Gagal mengirim laporan ke server."),
      "error"
    );
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function changeStatus(id, nextStatus) {
  setFeedback(listFeedbackEl, "Memperbarui status laporan...", "info");

  try {
    const response = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: nextStatus }),
    });

    if (!response.ok) {
      const message = await parseErrorMessage(
        response,
        `Gagal memperbarui status (HTTP ${response.status}).`
      );
      setFeedback(listFeedbackEl, `Gagal: ${message}`, "error");
      return;
    }

    await response.json();
    setFeedback(
      listFeedbackEl,
      `Status laporan #${id} berhasil diubah menjadi ${getStatusLabel(nextStatus)}.`,
      "success"
    );
    await loadItems();
  } catch (err) {
    setFeedback(
      listFeedbackEl,
      formatFetchError(err, "Gagal memperbarui status laporan."),
      "error"
    );
  }
}

async function deleteItem(id) {
  const yakin = window.confirm(`Hapus laporan #${id}?`);
  if (!yakin) return;

  setFeedback(listFeedbackEl, "Menghapus laporan...", "info");

  try {
    const response = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const message = await parseErrorMessage(
        response,
        `Gagal menghapus laporan (HTTP ${response.status}).`
      );
      setFeedback(listFeedbackEl, `Gagal: ${message}`, "error");
      return;
    }

    await response.json();
    setFeedback(listFeedbackEl, `Laporan #${id} berhasil dihapus.`, "success");
    await loadItems();
  } catch (err) {
    setFeedback(
      listFeedbackEl,
      formatFetchError(err, "Gagal menghapus laporan."),
      "error"
    );
  }
}

if (form) {
  form.addEventListener("submit", createItem);
}

if (listEl) {
  listEl.addEventListener("click", async (event) => {
    const tombol = event.target.closest("button[data-action]");
    if (!tombol || tombol.disabled) return;

    const id = Number(tombol.dataset.id);
    const aksi = tombol.dataset.action;
    if (!Number.isInteger(id) || id <= 0) return;

    tombol.disabled = true;
    try {
      if (aksi === "status") {
        const nextStatus = tombol.dataset.nextStatus;
        await changeStatus(id, nextStatus);
      } else if (aksi === "hapus") {
        await deleteItem(id);
      }
    } finally {
      tombol.disabled = false;
    }
  });
}

if (searchInput) {
  searchInput.addEventListener("input", renderList);
}

if (filterStatus) {
  filterStatus.addEventListener("change", loadItems);
}

if (listEl || previewEl || statTotal) {
  loadItems();
}
