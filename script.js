// 1. Tangkap Parameter 'to' dari URL untuk Nama Tamu
document.addEventListener("DOMContentLoaded", function () {
  const urlParams = new URLSearchParams(window.location.search);
  const guestName = urlParams.get('to');

  if (guestName) {
    document.getElementById('guest-name').innerText = decodeURIComponent(guestName);
    const senderInput = document.getElementById('sender-name');
    if (senderInput) senderInput.value = decodeURIComponent(guestName);
  }

  initAmbientParticles();
});

// 2. Fungsi Buka Undangan, Play Musik & Mulai Animasi Masuk
const audio = document.getElementById('bg-music');

function openInvitation() {
  const cover = document.getElementById('cover');
  cover.style.transform = 'translateY(-100%)';

  const mainContent = document.getElementById('main-content');
  mainContent.classList.remove('hidden');

  audio.play().catch(() => {});

  // Mulai animasi masuk tepat saat cover mulai terangkat
  setTimeout(initRevealObserver, 600);
}

// 3. Toggle Pause/Play Musik
function toggleMusic() {
  if (audio.paused) {
    audio.play().catch(() => {});
  } else {
    audio.pause();
  }
}

// 4. Countdown Timer (Akurat Zona Waktu WIB)
const targetDate = new Date("2027-01-03T07:00:00+07:00").getTime();

const countdownInterval = setInterval(function () {
  const now = new Date().getTime();
  const distance = targetDate - now;

  if (distance > 0) {
    const days = Math.floor(distance / (1000 * 60 * 60 * 24));
    const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((distance % (1000 * 60)) / 1000);

    document.getElementById("days").innerText = String(days).padStart(2, '0');
    document.getElementById("hours").innerText = String(hours).padStart(2, '0');
    document.getElementById("minutes").innerText = String(minutes).padStart(2, '0');
    document.getElementById("seconds").innerText = String(seconds).padStart(2, '0');
  } else {
    clearInterval(countdownInterval);
    document.getElementById("days").innerText = "00";
    document.getElementById("hours").innerText = "00";
    document.getElementById("minutes").innerText = "00";
    document.getElementById("seconds").innerText = "00";
  }
}, 1000);

// 5. RSVP & Ucapan (Firebase Realtime Database - 1x Kirim per Tamu/Perangkat)
const FIREBASE_BASE_URL = "YOUR_DATABASE_FIREBASE";
const FIREBASE_DB_URL = `${FIREBASE_BASE_URL}.json`;
const WISH_SENT_STORAGE_KEY = "wedding_wish_sent_v1";

function lockRsvpForm(textMessage) {
  const form = document.getElementById("rsvp-form");
  if (!form) return;
  form.innerHTML = `<p style="text-align:center; padding:12px; color:#800000; font-weight:600; line-height:1.5;">${escapeHTML(textMessage)}</p>`;
}

function makeWishKey(name) {
  const slug = String(name ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  return slug || `tamu-${Date.now()}`;
}

if (localStorage.getItem(WISH_SENT_STORAGE_KEY) === "true") {
  lockRsvpForm("Terima kasih, Anda sudah mengirimkan ucapan & konfirmasi kehadiran.");
}

const rsvpForm = document.getElementById("rsvp-form");
if (rsvpForm) {
  rsvpForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    if (localStorage.getItem(WISH_SENT_STORAGE_KEY) === "true") {
      lockRsvpForm("Terima kasih, Anda sudah mengirimkan ucapan & konfirmasi kehadiran.");
      return;
    }

    const nameInput = document.getElementById("sender-name");
    const attendanceSelect = document.getElementById("attendance");
    const messageInput = document.getElementById("message");
    const btnSubmit = document.getElementById("btn-submit");

    const name = (nameInput?.value ?? "").trim();
    const attendance = attendanceSelect?.value ?? "";
    const message = (messageInput?.value ?? "").trim();

    if (!name || !message) {
      alert("Nama dan ucapan tidak boleh kosong.");
      return;
    }

    if (attendance !== "Hadir" && attendance !== "Tidak Hadir") {
      alert("Pilihan kehadiran tidak valid.");
      return;
    }

    if (name.length > 80 || message.length > 500) {
      alert("Nama maksimal 80 karakter dan ucapan maksimal 500 karakter.");
      return;
    }

    const originalText = btnSubmit ? btnSubmit.innerHTML : "Kirim Ucapan";
    if (btnSubmit) {
      btnSubmit.innerText = "Mengirim...";
      btnSubmit.disabled = true;
    }

    const wishKey = makeWishKey(name);
    const wishItemUrl = `${FIREBASE_BASE_URL}/${encodeURIComponent(wishKey)}.json`;

    const newWish = {
      name,
      attendance,
      message,
      timestamp: { ".sv": "timestamp" }
    };

    try {
      const response = await fetch(wishItemUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newWish)
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Nama ini sudah pernah mengirim ucapan.");
        }
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${response.status}`);
      }

      localStorage.setItem(WISH_SENT_STORAGE_KEY, "true");
      lockRsvpForm("Terima kasih! Ucapan & konfirmasi kehadiran Anda berhasil dikirim.");
      await loadWishes();
    } catch (error) {
      console.error("Error kirim ucapan:", error);
      alert(`Gagal mengirim ucapan: ${error.message}`);
      if (btnSubmit) {
        btnSubmit.innerHTML = originalText;
        btnSubmit.disabled = false;
      }
    }
  });
}

async function loadWishes() {
  const listContainer = document.getElementById("wishes-list");
  if (!listContainer) return;

  try {
    const response = await fetch(FIREBASE_DB_URL, { cache: "no-store" });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!data) {
      listContainer.innerHTML = "<p style='text-align:center;'>Belum ada ucapan. Jadilah yang pertama!</p>";
      return;
    }

    const wishesArray = Object.values(data)
      .filter(item => item && typeof item === "object")
      .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));

    if (wishesArray.length === 0) {
      listContainer.innerHTML = "<p style='text-align:center;'>Belum ada ucapan. Jadilah yang pertama!</p>";
      return;
    }

    listContainer.innerHTML = wishesArray.map(item => `
      <div class="wish-card">
        <div class="wish-header">
          <strong>${escapeHTML(item.name)}</strong>
          <span class="badge ${item.attendance === "Tidak Hadir" ? "absent" : ""}">
            ${escapeHTML(item.attendance)}
          </span>
        </div>
        <p>${escapeHTML(item.message)}</p>
      </div>
    `).join("");
  } catch (error) {
    console.error("Error muat ucapan:", error);
    listContainer.innerHTML = "<p style='text-align:center;'>Gagal memuat ucapan.</p>";
  }
}

function escapeHTML(str) {
  return String(str ?? "").replace(/[&<>'"]/g, tag => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  }[tag]));
}

loadWishes();

// 6. Animasi Masuk Saat Scroll (IntersectionObserver - Halus & Berurutan)
let revealObserverInitialized = false;

function initRevealObserver() {
  if (revealObserverInitialized) return;
  revealObserverInitialized = true;

  const elements = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          obs.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -30px 0px'
    });

    elements.forEach(el => observer.observe(el));
  } else {
    // Fallback untuk browser lama
    elements.forEach(el => el.classList.add('active'));
  }
}

// 7. Fungsi Salin Nomor Rekening & Alamat (Wedding Gift)
function copyGiftInfo(text, btnElement) {
  const originalHTML = btnElement.innerHTML;

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => showCopiedStatus(btnElement, originalHTML));
  } else {
    const tempInput = document.createElement("textarea");
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand("copy");
    document.body.removeChild(tempInput);
    showCopiedStatus(btnElement, originalHTML);
  }
}

function showCopiedStatus(btnElement, originalHTML) {
  btnElement.innerHTML = '<i class="fa-solid fa-check"></i> Tersalin!';
  btnElement.classList.add('copied');

  setTimeout(() => {
    btnElement.innerHTML = originalHTML;
    btnElement.classList.remove('copied');
  }, 2000);
}

// 8. Efek Partikel Kelopak Bunga (Putih & Merah) serta Debu Emas
function initAmbientParticles() {
  const container = document.getElementById('ambient-particles');
  if (!container) return;

  container.innerHTML = '';
  const totalParticles = 20;

  for (let i = 0; i < totalParticles; i++) {
    const el = document.createElement('span');
    const roll = Math.random();

    if (roll < 0.38) {
      el.className = 'particle petal-white';
      const size = 9 + Math.random() * 8;
      el.style.width = `${size}px`;
      el.style.height = `${size * 0.72}px`;
      el.style.setProperty('--max-opacity', '0.78');
    } else if (roll < 0.62) {
      el.className = 'particle petal-red';
      const size = 10 + Math.random() * 8;
      el.style.width = `${size}px`;
      el.style.height = `${size * 0.72}px`;
      el.style.setProperty('--max-opacity', '0.72');
    } else {
      el.className = 'particle gold-spark';
      const size = 4 + Math.random() * 5;
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.setProperty('--max-opacity', '0.88');
    }

    const driftX = (Math.random() > 0.5 ? 1 : -1) * (20 + Math.random() * 45);
    el.style.left = `${Math.random() * 100}%`;
    el.style.animationDuration = `${15 + Math.random() * 16}s`;
    el.style.animationDelay = `${Math.random() * 10}s`;
    el.style.setProperty('--drift-x', `${driftX}px`);

    container.appendChild(el);
  }
}

// 9. Fitur Photobooth Digital (Modal Popup)
const PHOTOBOOTH_FRAMES = {
  single: {
    src: "assets/frame-single.jpg",
    width: 900,
    height: 1200,
    // Koordinat jendela foto putih dalam persentase (0–1)
    slots: [
      { x: 0.086, y: 0.190, w: 0.828, h: 0.620 }
    ]
  },
  strip: {
    src: "assets/frame-strip.jpg",
    width: 900,
    height: 1600,
    // 3 jendela foto strip vertikal
    slots: [
      { x: 0.115, y: 0.080, w: 0.770, h: 0.228 },
      { x: 0.115, y: 0.333, w: 0.770, h: 0.227 },
      { x: 0.115, y: 0.585, w: 0.770, h: 0.227 }
    ]
  }
};

const pbState = {
  mode: "single",
  activeSlot: 0,
  photos: [],        // Array berisi elemen Canvas/Image untuk tiap slot
  stream: null,
  facingMode: "user",
  rafId: null,
  isCountingDown: false,
  frameImages: {}
};

function loadPbFrame(mode) {
  return new Promise((resolve) => {
    if (pbState.frameImages[mode]) {
      resolve(pbState.frameImages[mode]);
      return;
    }
    const img = new Image();
    img.onload = () => {
      pbState.frameImages[mode] = img;
      resolve(img);
    };
    img.onerror = () => {
      setPbStatus(`File ${PHOTOBOOTH_FRAMES[mode].src} belum ditemukan di folder assets.`);
      resolve(null);
    };
    img.src = PHOTOBOOTH_FRAMES[mode].src;
  });
}

function setPbStatus(text) {
  const el = document.getElementById("pb-status");
  if (el) el.innerText = text;
}

function openPhotobooth() {
  const modal = document.getElementById("pb-modal");
  if (!modal) return;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  updatePbFileInputAccept();
  updatePbUI();
  loadPbFrame(pbState.mode).then(() => renderPhotoboothCanvas());
}

function closePhotobooth() {
  const modal = document.getElementById("pb-modal");
  if (!modal) return;
  stopPhotoboothCamera();
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

// Tutup modal saat klik area luar / tekan Escape
document.addEventListener("click", (e) => {
  const modal = document.getElementById("pb-modal");
  if (modal && modal.classList.contains("open") && e.target === modal) {
    closePhotobooth();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closePhotobooth();
});

function setPhotoboothMode(mode) {
  if (pbState.isCountingDown || pbState.mode === mode) return;
  pbState.mode = mode;
  pbState.photos = [];
  pbState.activeSlot = 0;

  document.getElementById("pb-mode-single")?.classList.toggle("active", mode === "single");
  document.getElementById("pb-mode-strip")?.classList.toggle("active", mode === "strip");

  updatePbFileInputAccept();
  updatePbUI();
  loadPbFrame(mode).then(() => renderPhotoboothCanvas());
}

function updatePbFileInputAccept() {
  const input = document.getElementById("pb-file-input");
  if (!input) return;
  input.multiple = pbState.mode === "strip";
}

function selectPhotoboothSlot(index) {
  if (pbState.isCountingDown) return;
  pbState.activeSlot = index;
  updatePbUI();
  renderPhotoboothCanvas();
}

function drawImageCover(ctx, source, x, y, w, h, mirror = false) {
  const sw = source.videoWidth || source.naturalWidth || source.width;
  const sh = source.videoHeight || source.naturalHeight || source.height;
  if (!sw || !sh) return;

  const targetRatio = w / h;
  const srcRatio = sw / sh;
  let sx = 0, sy = 0, sWidth = sw, sHeight = sh;

  if (srcRatio > targetRatio) {
    sWidth = sh * targetRatio;
    sx = (sw - sWidth) / 2;
  } else {
    sHeight = sw / targetRatio;
    sy = (sh - sHeight) / 2;
  }

  ctx.save();
  if (mirror) {
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(source, sx, sy, sWidth, sHeight, 0, 0, w, h);
  } else {
    ctx.drawImage(source, sx, sy, sWidth, sHeight, x, y, w, h);
  }
  ctx.restore();
}

function isPhotoboothComplete() {
  const total = PHOTOBOOTH_FRAMES[pbState.mode].slots.length;
  for (let i = 0; i < total; i++) {
    if (!pbState.photos[i]) return false;
  }
  return true;
}

function renderPhotoboothCanvas() {
  const canvas = document.getElementById("pb-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const config = PHOTOBOOTH_FRAMES[pbState.mode];

  if (canvas.width !== config.width || canvas.height !== config.height) {
    canvas.width = config.width;
    canvas.height = config.height;
  }

  ctx.clearRect(0, 0, config.width, config.height);

  // 1. Gambar frame marun-emas terlebih dahulu
  const frameImg = pbState.frameImages[pbState.mode];
  if (frameImg) {
    ctx.drawImage(frameImg, 0, 0, config.width, config.height);
  } else {
    ctx.fillStyle = "#800000";
    ctx.fillRect(0, 0, config.width, config.height);
  }

  const video = document.getElementById("pb-video");
  const hasLiveVideo = Boolean(pbState.stream && video && video.readyState >= 2);
  const mirrorLive = pbState.facingMode === "user";

  // 2. Gambar foto atau preview kamera tepat di area jendela putih
  config.slots.forEach((slot, i) => {
    const px = slot.x * config.width;
    const py = slot.y * config.height;
    const pw = slot.w * config.width;
    const ph = slot.h * config.height;

    if (pbState.photos[i]) {
      drawImageCover(ctx, pbState.photos[i], px, py, pw, ph, false);
    } else if (hasLiveVideo && i === pbState.activeSlot) {
      drawImageCover(ctx, video, px, py, pw, ph, mirrorLive);
    } else {
      ctx.fillStyle = i === pbState.activeSlot ? "#f6ecdc" : "#fcf8f2";
      ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = "#800000";
      ctx.font = `600 ${Math.round(config.width * 0.036)}px Montserrat, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = config.slots.length > 1 ? `Foto ${i + 1}` : "Area Foto";
      ctx.fillText(label, px + pw / 2, py + ph / 2);
    }
  });
}

function startPbRenderLoop() {
  if (pbState.rafId) cancelAnimationFrame(pbState.rafId);
  const loop = () => {
    if (!pbState.stream) return;
    renderPhotoboothCanvas();
    pbState.rafId = requestAnimationFrame(loop);
  };
  pbState.rafId = requestAnimationFrame(loop);
}

async function startPhotoboothCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setPbStatus("Kamera tidak didukung di browser ini. Silakan pakai tombol Dari Galeri.");
    return;
  }

  stopPhotoboothCamera();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: pbState.facingMode },
      audio: false
    });
    pbState.stream = stream;
    const video = document.getElementById("pb-video");
    video.srcObject = stream;
    await video.play();
    startPbRenderLoop();
    setPbStatus(`Siap memotret untuk Foto ${pbState.activeSlot + 1}. Tekan Jepret Foto!`);
    updatePbUI();
  } catch (err) {
    setPbStatus("Izin kamera ditolak atau tidak tersedia (pastikan web dibuka lewat HTTPS). Coba tombol Dari Galeri.");
  }
}

function stopPhotoboothCamera() {
  if (pbState.rafId) {
    cancelAnimationFrame(pbState.rafId);
    pbState.rafId = null;
  }
  if (pbState.stream) {
    pbState.stream.getTracks().forEach(track => track.stop());
    pbState.stream = null;
  }
  const video = document.getElementById("pb-video");
  if (video) video.srcObject = null;
}

async function flipPhotoboothCamera() {
  pbState.facingMode = pbState.facingMode === "user" ? "environment" : "user";
  await startPhotoboothCamera();
}

function capturePhotoboothPhoto() {
  if (!pbState.stream || pbState.isCountingDown) return;
  const countdownEl = document.getElementById("pb-countdown");
  pbState.isCountingDown = true;

  let count = 3;
  countdownEl.classList.remove("hidden");
  countdownEl.innerText = count;

  const timer = setInterval(() => {
    count -= 1;
    if (count > 0) {
      countdownEl.innerText = count;
      return;
    }

    clearInterval(timer);
    countdownEl.classList.add("hidden");
    pbState.isCountingDown = false;

    const video = document.getElementById("pb-video");
    const snapCanvas = document.createElement("canvas");
    snapCanvas.width = video.videoWidth || 720;
    snapCanvas.height = video.videoHeight || 720;
    const sCtx = snapCanvas.getContext("2d");

    if (pbState.facingMode === "user") {
      sCtx.translate(snapCanvas.width, 0);
      sCtx.scale(-1, 1);
    }
    sCtx.drawImage(video, 0, 0, snapCanvas.width, snapCanvas.height);

    pbState.photos[pbState.activeSlot] = snapCanvas;
    advanceOrFinishPb();
  }, 750);
}

// Handler upload foto dari galeri HP
document.getElementById("pb-file-input")?.addEventListener("change", function (e) {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;

  stopPhotoboothCamera();
  const totalSlots = PHOTOBOOTH_FRAMES[pbState.mode].slots.length;
  let loaded = 0;

  files.slice(0, totalSlots).forEach((file, idx) => {
    const targetSlot = files.length > 1 ? idx : pbState.activeSlot;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      pbState.photos[targetSlot] = img;
      URL.revokeObjectURL(url);
      loaded += 1;
      if (loaded === Math.min(files.length, totalSlots)) {
        advanceOrFinishPb();
      }
    };
    img.src = url;
  });

  e.target.value = "";
});

function advanceOrFinishPb() {
  const totalSlots = PHOTOBOOTH_FRAMES[pbState.mode].slots.length;

  if (isPhotoboothComplete()) {
    stopPhotoboothCamera();
    renderPhotoboothCanvas();
    showPbFinalResult();
    setPbStatus("Foto selesai! Klik Download Foto untuk menyimpan ke HP.");
  } else {
    const nextEmpty = pbState.photos.findIndex((_, i) => !pbState.photos[i]);
    if (nextEmpty !== -1) {
      pbState.activeSlot = nextEmpty;
    } else if (pbState.activeSlot + 1 < totalSlots) {
      pbState.activeSlot += 1;
    }
    renderPhotoboothCanvas();
    setPbStatus(`Foto tersimpan! Lanjut isi Foto ${pbState.activeSlot + 1}.`);
  }
  updatePbUI();
}

function showPbFinalResult() {
  const canvas = document.getElementById("pb-canvas");
  const resultImg = document.getElementById("pb-result-img");
  try {
    resultImg.src = canvas.toDataURL("image/jpeg", 0.94);
    canvas.classList.add("hidden");
    resultImg.classList.remove("hidden");
  } catch (err) {
    // Jika dibuka offline (file://), tetap tampilkan canvas saja
    canvas.classList.remove("hidden");
    resultImg.classList.add("hidden");
  }
}

function resetPhotobooth() {
  stopPhotoboothCamera();
  pbState.photos = [];
  pbState.activeSlot = 0;

  document.getElementById("pb-canvas")?.classList.remove("hidden");
  document.getElementById("pb-result-img")?.classList.add("hidden");

  setPbStatus("Pilih kamera atau unggah foto dari galeri untuk mulai.");
  renderPhotoboothCanvas();
  updatePbUI();
}

function downloadPhotoboothResult() {
  const canvas = document.getElementById("pb-canvas");
  if (!canvas) return;
  try {
    const link = document.createElement("a");
    link.download = `groom-bride-Photobooth-${pbState.mode}.jpg`;
    link.href = canvas.toDataURL("image/jpeg", 0.95);
    link.click();
  } catch (err) {
    alert("Download otomatis gagal di mode lokal. Pastikan sudah di-hosting (HTTPS) atau tekan lama gambar lalu pilih Simpan Gambar.");
  }
}

function updatePbUI() {
  const isStrip = pbState.mode === "strip";
  const hasCamera = Boolean(pbState.stream);
  const done = isPhotoboothComplete();
  const hasAnyPhoto = pbState.photos.some(Boolean);

  document.getElementById("pb-slot-bar")?.classList.toggle("hidden", !isStrip);
  document.querySelectorAll(".pb-slot-btn").forEach((btn, idx) => {
    btn.classList.toggle("active", idx === pbState.activeSlot);
    btn.classList.toggle("filled", Boolean(pbState.photos[idx]));
  });

  document.getElementById("pb-btn-cam")?.classList.toggle("hidden", hasCamera || done);
  document.getElementById("pb-btn-capture")?.classList.toggle("hidden", !hasCamera || done);
  document.getElementById("pb-btn-flip")?.classList.toggle("hidden", !hasCamera || done);
  document.getElementById("pb-btn-reset")?.classList.toggle("hidden", !hasAnyPhoto);
  document.getElementById("pb-btn-download")?.classList.toggle("hidden", !done);
  document.getElementById("pb-save-tip")?.classList.toggle("hidden", !done);

  if (!done) {
    document.getElementById("pb-canvas")?.classList.remove("hidden");
    document.getElementById("pb-result-img")?.classList.add("hidden");
  }
}