const fileInput = document.getElementById("pdfInput");
const fileDropZone = document.getElementById("fileDropZone");
const fileMeta = document.getElementById("fileMeta");
const fileNameEl = document.getElementById("fileName");
const fileSizeEl = document.getElementById("fileSize");
const pageCountEl = document.getElementById("pageCount");
const clearFileButton = document.getElementById("clearFileButton");
const qualitySlider = document.getElementById("qualitySlider");
const qualityLabel = document.getElementById("qualityLabel");
const resolutionLabel = document.getElementById("resolutionLabel");
const estimatedSizeEl = document.getElementById("estimatedSize");
const compressButton = document.getElementById("compressButton");
const downloadButton = document.getElementById("downloadButton");
const progressBar = document.getElementById("progressBar");
const statusText = document.getElementById("statusText");
const optimizeGroup = document.getElementById("optimizeGroup");

let originalFile = null;
let originalBytes = null;
let originalPageCount = null;
let compressedBlob = null;

const QUALITY_PRESETS = [
  { label: "Smaller", dpi: 110 },
  { label: "Balanced", dpi: 135 },
  { label: "Clear", dpi: 180 },
];

const OPTIMIZE_FACTORS = {
  standard: 1,
  screens: 1.1,
  email: 0.9,
};

// Helper to wait for CDN libraries to be ready on first use
const LIB_WAIT_TIMEOUT_MS = 15000;
let libsReadyPromise = null;

function waitForGlobal(name, timeoutMs) {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    function check() {
      if (window[name]) {
        resolve();
        return;
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`${name} did not load in time`));
        return;
      }
      setTimeout(check, 150);
    }

    check();
  });
}

async function ensureLibrariesReady() {
  if (window.pdfjsLib && window.PDFLib) return;
  if (!libsReadyPromise) {
    libsReadyPromise = Promise.all([
      waitForGlobal("pdfjsLib", LIB_WAIT_TIMEOUT_MS),
      waitForGlobal("PDFLib", LIB_WAIT_TIMEOUT_MS),
    ]);
  }
  await libsReadyPromise;
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "–";
  const units = ["B", "KB", "MB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(unitIndex === 0 ? 0 : 2)} ${units[unitIndex]}`;
}

function setStatus(message) {
  statusText.textContent = message;
}

function setProgress(value) {
  const clamped = Math.max(0, Math.min(1, value));
  progressBar.style.width = `${clamped * 100}%`;
}

function resetState(keepFile = false) {
  if (!keepFile) {
    originalFile = null;
    originalBytes = null;
    originalPageCount = null;
    fileMeta.hidden = true;
  }
  compressedBlob = null;
  downloadButton.disabled = true;
  compressButton.disabled = !originalFile;
  setProgress(0);
  estimatedSizeEl.textContent = "–";
  if (!originalFile) {
    setStatus("Select a PDF to get started.");
  }
}

async function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Failed to read file"));
    reader.readAsArrayBuffer(file);
  });
}

async function detectPageCount(bytes) {
  try {
    if (!window.pdfjsLib) return null;
    const loadingTask = window.pdfjsLib.getDocument({ data: bytes });
    const pdf = await loadingTask.promise;
    const count = pdf.numPages;
    await pdf.destroy?.();
    return count;
  } catch {
    return null;
  }
}

async function handleFileSelected(file) {
  if (!file) return;
  if (file.type !== "application/pdf") {
    setStatus("Please select a valid PDF file.");
    return;
  }

  originalFile = file;
  compressedBlob = null;
  downloadButton.disabled = true;
  compressButton.disabled = false;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
  fileMeta.hidden = false;
  setStatus("Reading PDF…");

  try {
    const buffer = await readFileAsArrayBuffer(file);
    originalBytes = new Uint8Array(buffer);
    originalPageCount = await detectPageCount(originalBytes);
    if (originalPageCount) {
      pageCountEl.textContent = `• ${originalPageCount} pages`;
    } else {
      pageCountEl.textContent = "";
    }

    updateEstimatedSize();
    setStatus("Ready to compress. Choose quality and press Compress.");
  } catch (err) {
    console.error(err);
    setStatus("Could not read this PDF. Please try another file.");
    resetState();
  }
}

function getSelectedOptimizeKey() {
  const active = optimizeGroup.querySelector(".chip.is-active");
  return active?.dataset.optimize || "standard";
}

function getCurrentDpi() {
  const index = Number.parseInt(qualitySlider.value, 10) || 1;
  const preset = QUALITY_PRESETS[Math.max(0, Math.min(QUALITY_PRESETS.length - 1, index))];
  const optimizeFactor = OPTIMIZE_FACTORS[getSelectedOptimizeKey()] ?? 1;
  return Math.round(preset.dpi * optimizeFactor);
}

function updateQualityUi() {
  const index = Number.parseInt(qualitySlider.value, 10) || 1;
  const preset = QUALITY_PRESETS[Math.max(0, Math.min(QUALITY_PRESETS.length - 1, index))];
  qualityLabel.textContent = preset.label;
  const dpi = getCurrentDpi();
  resolutionLabel.textContent = `${dpi} DPI`;
  updateEstimatedSize();
}

function updateEstimatedSize() {
  if (!originalBytes) {
    estimatedSizeEl.textContent = "–";
    return;
  }
  const dpi = getCurrentDpi();
  const base = originalBytes.byteLength;
  const factor = Math.min(1, 110 / Math.max(dpi, 60));
  const estimated = base * (0.35 + 0.55 * factor);
  estimatedSizeEl.textContent = formatBytes(estimated);
}

function getScaleForDpi(dpi) {
  const baseline = 150;
  const scale = dpi / baseline;
  return Math.max(0.4, Math.min(1.3, scale));
}

async function compressPdf() {
  if (!originalBytes) return;

  try {
    setStatus("Loading PDF engine (first use may take a few seconds)…");
    await ensureLibrariesReady();
  } catch (err) {
    console.error(err);
    setStatus(
      "PDF engine is taking too long to load. Please check your connection and try again.",
    );
    return;
  }

  compressButton.disabled = true;
  downloadButton.disabled = true;
  setProgress(0);
  setStatus("Preparing compression…");

  try {
    const dpi = getCurrentDpi();
    const scale = getScaleForDpi(dpi);

    const loadingTask = window.pdfjsLib.getDocument({
      data: originalBytes,
      useWorkerFetch: false,
      disableStream: true,
    });
    const pdf = await loadingTask.promise;

    const { PDFDocument } = window.PDFLib;
    const outDoc = await PDFDocument.create();

    const totalPages = pdf.numPages || originalPageCount || 1;

    for (let pageIndex = 1; pageIndex <= totalPages; pageIndex += 1) {
      setStatus(`Compressing page ${pageIndex} of ${totalPages}…`);

      const page = await pdf.getPage(pageIndex);
      const viewport = page.getViewport({ scale: 1 });
      const targetScale = scale;
      const renderViewport = page.getViewport({ scale: targetScale });

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { alpha: false });
      canvas.width = Math.floor(renderViewport.width);
      canvas.height = Math.floor(renderViewport.height);

      await page.render({
        canvasContext: context,
        viewport: renderViewport,
      }).promise;

      const quality = 0.72;
      const dataUrl = canvas.toDataURL("image/jpeg", quality);

      const imageBytes = Uint8Array.from(
        atob(dataUrl.split(",")[1]),
        (c) => c.charCodeAt(0),
      );

      const image = await outDoc.embedJpg(imageBytes);
      const outPage = outDoc.addPage([canvas.width, canvas.height]);
      outPage.drawImage(image, {
        x: 0,
        y: 0,
        width: canvas.width,
        height: canvas.height,
      });

      setProgress(pageIndex / totalPages);
    }

    const compressedBytes = await outDoc.save();
    compressedBlob = new Blob([compressedBytes], { type: "application/pdf" });

    setProgress(1);
    downloadButton.disabled = false;
    setStatus("Compression complete. You can download the compressed PDF.");

    const originalSize = originalBytes.byteLength;
    const newSize = compressedBytes.byteLength;
    const saving = originalSize > 0 ? 1 - newSize / originalSize : 0;
    const savingPercent = Math.round(saving * 100);
    const summary = `From ${formatBytes(originalSize)} to ${formatBytes(
      newSize,
    )}${saving > 0 ? ` (saved ${savingPercent}% )` : ""}`;
    estimatedSizeEl.textContent = summary;
  } catch (err) {
    console.error(err);
    setStatus("Failed to compress this PDF. It might be very large or complex.");
    compressedBlob = null;
    downloadButton.disabled = true;
  } finally {
    compressButton.disabled = !originalFile;
  }
}

fileDropZone.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", (event) => {
  const [file] = event.target.files || [];
  handleFileSelected(file);
});

["dragenter", "dragover"].forEach((eventName) => {
  fileDropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    event.stopPropagation();
    fileDropZone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  fileDropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    event.stopPropagation();
    fileDropZone.classList.remove("dragover");
  });
});

fileDropZone.addEventListener("drop", (event) => {
  const file = event.dataTransfer?.files?.[0];
  handleFileSelected(file);
});

clearFileButton.addEventListener("click", () => {
  originalFile = null;
  originalBytes = null;
  originalPageCount = null;
  fileMeta.hidden = true;
  fileInput.value = "";
  resetState();
});

qualitySlider.addEventListener("input", () => {
  updateQualityUi();
});

optimizeGroup.addEventListener("click", (event) => {
  const target = event.target.closest(".chip");
  if (!target) return;

  optimizeGroup.querySelectorAll(".chip").forEach((chip) => {
    chip.classList.toggle("is-active", chip === target);
  });

  updateQualityUi();
});

compressButton.addEventListener("click", () => {
  if (!originalBytes) return;
  compressPdf();
});

downloadButton.addEventListener("click", () => {
  if (!compressedBlob) return;

  const url = URL.createObjectURL(compressedBlob);
  const link = document.createElement("a");
  const baseName = originalFile?.name?.replace(/\.pdf$/i, "") || "compressed";
  link.href = url;
  link.download = `${baseName}-compressed.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
});

updateQualityUi();
resetState();
setStatus("Select a PDF to get started.");
