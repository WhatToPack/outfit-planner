/* =========================================================
   Travel Outfit Planner — app.js
   Storage: localStorage (base64 images, compressed)
   ========================================================= */

const STORAGE_KEY = "top_items_v1";
const MAX_DIMENSION = 900; // resize images before storing
const JPEG_QUALITY = 0.82;

/* ---------- Storage helpers ---------- */
function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (e) {
    console.error("Failed to load items", e);
    return [];
  }
}
function saveItems(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    alert("Storage is full. Try deleting a few older items.");
    console.error(e);
  }
}
function addItem(item) {
  const items = loadItems();
  items.unshift(item);
  saveItems(items);
}
function deleteItem(id) {
  const items = loadItems().filter((i) => i.id !== id);
  saveItems(items);
}
function getItemsByCategory(cat) {
  return loadItems().filter((i) => i.category === cat);
}
function uid() {
  return "id_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
}

/* ---------- Image helpers ---------- */
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Resize + compress a dataURL (or blob URL) via canvas, returns dataURL (jpeg unless transparency needed)
function compressImage(srcDataUrl, { keepTransparency = false } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      let { width, height } = img;
      const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      const mime = keepTransparency ? "image/png" : "image/jpeg";
      resolve(canvas.toDataURL(mime, JPEG_QUALITY));
    };
    img.onerror = reject;
    img.src = srcDataUrl;
  });
}

// Stack two images vertically into a single composite dataURL (for "Save to Full")
function composeVertical(topSrc, bottomSrc) {
  return new Promise((resolve, reject) => {
    const imgTop = new Image();
    const imgBottom = new Image();
    let loaded = 0;
    function onBothLoaded() {
      const w = 600;
      const hTop = Math.round((imgTop.height / imgTop.width) * w);
      const hBottom = Math.round((imgBottom.height / imgBottom.width) * w);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = hTop + hBottom;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(imgTop, 0, 0, w, hTop);
      ctx.drawImage(imgBottom, 0, hTop, w, hBottom);
      resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
    }
    imgTop.onload = () => {
      loaded++;
      if (loaded === 2) onBothLoaded();
    };
    imgBottom.onload = () => {
      loaded++;
      if (loaded === 2) onBothLoaded();
    };
    imgTop.onerror = imgBottom.onerror = reject;
    imgTop.src = topSrc;
    imgBottom.src = bottomSrc;
  });
}

// /* ---------- Background removal (client-side, via @imgly/background-removal) ---------- */
// async function removeBackground(dataUrl) {
//   // imgly.removeBackground accepts a Blob/URL/dataURL and returns a Blob (PNG w/ alpha)
//   const resultBlob = await imgly.removeBackground(dataUrl, {
//     progress: (key, current, total) => {
//       // could hook up a progress bar; kept silent for now
//     }
//   });
//   return new Promise((resolve, reject) => {
//     const reader = new FileReader();
//     reader.onload = () => resolve(reader.result);
//     reader.onerror = reject;
//     reader.readAsDataURL(resultBlob);
//   });
// }

/* =========================================================
   UI: Tabs + Grid
   ========================================================= */
let activeTab = "tops";

function renderGrid() {
  const items = getItemsByCategory(activeTab);
  const grid = document.getElementById("itemGrid");
  const empty = document.getElementById("emptyState");
  grid.innerHTML = "";

  if (items.length === 0) {
    empty.classList.remove("hidden");
    grid.classList.add("hidden");
    empty.textContent =
      activeTab === "full"
        ? "No full outfits yet. Add a one-piece item, or build a pair from Tops + Bottoms."
        : `No ${activeTab} yet. Tap "Add" to add your first item.`;
    return;
  }
  empty.classList.add("hidden");
  grid.classList.remove("hidden");

  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "item-card" + (item.isCombo ? " combo" : "");
    card.innerHTML = `<img src="${item.image}" alt="${item.category}">`;
    card.addEventListener("click", () => openDetail(item.id));
    grid.appendChild(card);
  });
}

document.getElementById("tabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab-btn");
  if (!btn) return;
  document
    .querySelectorAll(".tab-btn")
    .forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  activeTab = btn.dataset.tab;
  renderGrid();
});

/* =========================================================
   Detail / delete modal
   ========================================================= */
let detailItemId = null;
function openDetail(id) {
  const item = loadItems().find((i) => i.id === id);
  if (!item) return;
  detailItemId = id;
  document.getElementById("detailImg").src = item.image;
  openModal("detailModal");
}
document.getElementById("btnDeleteItem").addEventListener("click", () => {
  if (!detailItemId) return;
  if (confirm("Delete this item?")) {
    deleteItem(detailItemId);
    closeModal("detailModal");
    renderGrid();
  }
});

/* =========================================================
   Generic modal open/close
   ========================================================= */
function openModal(id) {
  document.getElementById(id).classList.add("open");
}
function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}
document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close));
});

/* =========================================================
   NEW CLOTHING FLOW
   ========================================================= */
const ncState = { finalImage: null, category: null, batch: [] };

function resetNewClothingFlow() {
  ncState.finalImage = null;
  ncState.category = null;
  ncState.batch = [];
  document.getElementById("ncStep1").classList.remove("hidden");
  document.getElementById("ncStep3").classList.add("hidden");
  document
    .querySelectorAll(".category-card")
    .forEach((c) => c.classList.remove("selected"));
  document.getElementById("btnNcContinue").disabled = true;
}

document.getElementById("btnNewClothing").addEventListener("click", () => {
  resetNewClothingFlow();
  openModal("newClothingModal");
});

document.getElementById("btnTakePhoto").addEventListener("click", () => {
  document.getElementById("fileCamera").click();
});
document.getElementById("btnUploadPhoto").addEventListener("click", () => {
  document.getElementById("fileUpload").click();
});

// Accepts one or many files. Each photo is compressed and kept in ncState.batch.
async function handleFilesChosen(files) {
  if (files.length === 0) return;
  ncState.batch = await Promise.all(
    files.map(async (file) => compressImage(await readFileAsDataURL(file))),
  );
  ncState.finalImage = ncState.batch[0];
  document.getElementById("ncStep1").classList.add("hidden");
  goToStep3();
}

document.getElementById("fileCamera").addEventListener("change", (e) => {
  const files = Array.from(e.target.files || []);
  e.target.value = "";
  handleFilesChosen(files);
});
document.getElementById("fileUpload").addEventListener("change", (e) => {
  const files = Array.from(e.target.files || []);
  e.target.value = ""; // lets the user pick the same photos again later
  handleFilesChosen(files);
});

function goToStep3() {
  const count = ncState.batch.length;
  document.querySelector("#ncStep3 h2").textContent =
    count > 1
      ? `What type of items are these? (${count} photos)`
      : "What type of item is this?";
  document.getElementById("ncPreviewImg2").src = ncState.finalImage;
  document.getElementById("ncStep3").classList.remove("hidden");
}

document.querySelectorAll(".category-card").forEach((card) => {
  card.addEventListener("click", () => {
    document
      .querySelectorAll(".category-card")
      .forEach((c) => c.classList.remove("selected"));
    card.classList.add("selected");
    ncState.category = card.dataset.cat;
    document.getElementById("btnNcContinue").disabled = false;
  });
});

document.getElementById("btnNcContinue").addEventListener("click", () => {
  if (!ncState.category || ncState.batch.length === 0) return;

  const newItems = ncState.batch.map((image) => ({
    id: uid(),
    category: ncState.category,
    image,
    isCombo: false,
    createdAt: Date.now(),
  }));

  const items = loadItems();
  items.unshift(...newItems);
  saveItems(items);

  closeModal("newClothingModal");
  activeTab = ncState.category;
  document
    .querySelectorAll(".tab-btn")
    .forEach((b) => b.classList.toggle("active", b.dataset.tab === activeTab));
  renderGrid();

  // Refresh the Pairs pick list now that the item is saved
  const onPickStep = !document
    .getElementById("pStepB")
    .classList.contains("hidden");
  if (onPickStep && pState.baseType) {
    startPairs(pState.baseType, pState.otherType);
  }
});

/* =========================================================
   PAIRS FLOW
   ========================================================= */
const pState = {
  baseType: null, // 'tops' or 'bottoms'
  otherType: null,
  baseItem: null, // the fixed chosen item
  candidates: [], // list of the other category
  index: 0,
};

function resetPairsFlow() {
  pState.baseType = null;
  pState.otherType = null;
  pState.baseItem = null;
  pState.candidates = [];
  pState.index = 0;
  document.getElementById("pStepA").classList.remove("hidden");
  document.getElementById("pStepB").classList.add("hidden");
  document.getElementById("pStepC").classList.add("hidden");
  document.getElementById("savedToast").classList.add("hidden");
}

document.getElementById("btnPairs").addEventListener("click", () => {
  resetPairsFlow();
  openModal("pairsModal");
});

document
  .getElementById("btnStartTop")
  .addEventListener("click", () => startPairs("tops", "bottoms"));
document
  .getElementById("btnStartBottom")
  .addEventListener("click", () => startPairs("bottoms", "tops"));

const btnPairsAdd = document.getElementById("btnPairsAdd");
if (btnPairsAdd) {
  btnPairsAdd.addEventListener("click", () => {
    resetNewClothingFlow();
    openModal("newClothingModal");
  });
}

function startPairs(baseType, otherType) {
  pState.baseType = baseType;
  pState.otherType = otherType;
  const items = getItemsByCategory(baseType);
  document.getElementById("pStepBTitle").textContent =
    `Choose a ${baseType === "tops" ? "Top" : "Bottom"}`;

  const grid = document.getElementById("pPickGrid");
  const empty = document.getElementById("pEmpty");
  grid.innerHTML = "";

  if (items.length === 0) {
    grid.classList.add("hidden");
    document.getElementById("pEmptyText").textContent =
      `No ${baseType} saved yet.`;
    empty.classList.remove("hidden");
  } else {
    empty.classList.add("hidden");
    grid.classList.remove("hidden");
    items.forEach((item) => {
      const el = document.createElement("div");
      el.className = "pick-item";
      el.innerHTML = `<img src="${item.image}" alt="${baseType}">`;
      el.addEventListener("click", () => selectBaseItem(item));
      grid.appendChild(el);
    });
  }

  document.getElementById("pStepA").classList.add("hidden");
  document.getElementById("pStepB").classList.remove("hidden");
}

function selectBaseItem(item) {
  pState.baseItem = item;
  pState.candidates = getItemsByCategory(pState.otherType);
  pState.index = 0;

  document.getElementById("pFixedImg").src = item.image;
  document.getElementById("pFixedLabel").textContent =
    pState.baseType === "tops" ? "Top" : "Bottom";
  document.getElementById("pSlideLabel").textContent =
    pState.otherType === "tops" ? "Top" : "Bottom";
  document.getElementById("pStepCSub").textContent =
    `Slide through your ${pState.otherType} to find a match`;

  document
    .querySelector(".pair-preview")
    .classList.toggle("reverse-pair", pState.baseType === "bottoms");
  renderSlide();
  document.getElementById("pStepB").classList.add("hidden");
  document.getElementById("pStepC").classList.remove("hidden");
}

function renderSlide() {
  const img = document.getElementById("pSlideImg");
  const emptyEl = document.getElementById("pSlideEmpty");
  const counter = document.getElementById("pSlideCounter");
  const saveBtn = document.getElementById("btnSaveToFull");

  if (pState.candidates.length === 0) {
    img.classList.add("hidden");
    emptyEl.classList.remove("hidden");
    counter.textContent = "";
    saveBtn.disabled = true;
    return;
  }
  emptyEl.classList.add("hidden");
  img.classList.remove("hidden");
  const current = pState.candidates[pState.index];
  img.src = current.image;
  counter.textContent = `${pState.index + 1} / ${pState.candidates.length}`;
  saveBtn.disabled = false;
}

document.getElementById("pPrevBtn").addEventListener("click", () => {
  if (pState.candidates.length === 0) return;
  pState.index =
    (pState.index - 1 + pState.candidates.length) % pState.candidates.length;
  renderSlide();
});
document.getElementById("pNextBtn").addEventListener("click", () => {
  if (pState.candidates.length === 0) return;
  pState.index = (pState.index + 1) % pState.candidates.length;
  renderSlide();
});

// basic swipe support on the slide frame
(function enableSwipe() {
  const frame = document.querySelector(".slide-frame");
  let startX = null;
  frame.addEventListener(
    "touchstart",
    (e) => {
      startX = e.touches[0].clientX;
    },
    { passive: true },
  );
  frame.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) {
      if (dx < 0) document.getElementById("pNextBtn").click();
      else document.getElementById("pPrevBtn").click();
    }
    startX = null;
  });
})();

document.getElementById("btnSaveToFull").addEventListener("click", async () => {
  if (pState.candidates.length === 0) return;
  const other = pState.candidates[pState.index];
  const topImg =
    pState.baseType === "tops" ? pState.baseItem.image : other.image;
  const bottomImg =
    pState.baseType === "tops" ? other.image : pState.baseItem.image;
  const topId = pState.baseType === "tops" ? pState.baseItem.id : other.id;
  const bottomId = pState.baseType === "tops" ? other.id : pState.baseItem.id;

  const composite = await composeVertical(topImg, bottomImg);
  addItem({
    id: uid(),
    category: "full",
    image: composite,
    isCombo: true,
    topId,
    bottomId,
    createdAt: Date.now(),
  });

  const toast = document.getElementById("savedToast");
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 1400);

  if (activeTab === "full") renderGrid();
});

/* =========================================================
   Init
   ========================================================= */
renderGrid();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("sw.js")
      .catch((err) => console.warn("SW registration failed", err));
  });
}

(function () {
  const nav = document.getElementById("tabs");
  const indicator = document.createElement("span");
  indicator.className = "tab-indicator no-anim";
  nav.prepend(indicator);

  const buttons = nav.querySelectorAll(".tab-btn");

  function place(animate) {
    const active = nav.querySelector(".tab-btn.active");
    if (!active) return;
    if (!animate) indicator.classList.add("no-anim");
    indicator.style.left = active.offsetLeft + "px";
    indicator.style.width = active.offsetWidth + "px";
    if (!animate) {
      void indicator.offsetWidth; // force layout so the jump is instant
      indicator.classList.remove("no-anim");
    }
  }

  // Watch for the active class changing, however app.js sets it
  const observer = new MutationObserver(() => place(true));
  buttons.forEach((b) =>
    observer.observe(b, { attributes: true, attributeFilter: ["class"] }),
  );

  window.addEventListener("resize", () => place(false));
  document.fonts.ready.then(() => place(false));
  place(false);
})();
(function () {
  // Phones put "Mobile" in the user agent. Tablets, desktops, and TVs usually don't.
  var ua = navigator.userAgent || "";
  var isPhone = /Mobi|iPhone|iPod|Android.*Mobile/i.test(ua);
  if (!isPhone) {
    document.documentElement.classList.add("is-desktop");
    document.getElementById("mobileGate").hidden = false;
  }
})();
