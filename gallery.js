/*
  The queen list itself lives in queens.js (loaded before this file),
  so the names page (names.html) can share the exact same list.
  Add new queens THERE — always at the END of the array.
*/

const emptyState = document.getElementById("emptyState");
const galleryView = document.getElementById("galleryView");
const imageElement = document.getElementById("galleryImage");
const titleElement = document.getElementById("galleryTitle");
const descriptionElement = document.getElementById("galleryDescription");
const counterElement = document.getElementById("counter");
const previousButton = document.getElementById("previous");
const nextButton = document.getElementById("next");
const skipInput = document.getElementById("skipInput");
const skipGoButton = document.getElementById("skipGo");
const fanBanner = document.getElementById("fanBanner");

// The fan-submission banner shows only for a queen whose entry
// carries fanSubmission: true. Called at the same moments the
// plaque, counter and heart badge update, so it never disagrees
// with the slide on screen.
function updateFanBanner() {
  const item = galleryItems[currentIndex];
  fanBanner.hidden = !(item && item.fanSubmission);
}

// --- Wide view toggle ---
// Wide mode is a body class only (no Fullscreen API — iPhone
// Safari doesn't support it for elements). Per-session view
// preference: nothing is stored, so a fresh load always starts
// in the framed view, on whichever queen the URL asked for.
const wideToggle = document.getElementById("wideToggle");
const wideNameElement = document.getElementById("wideName");

function updateWideName() {
  const item = galleryItems[currentIndex];
  wideNameElement.textContent = item ? item.title : "";
}

wideToggle.addEventListener("click", () => {
  const wide = document.body.classList.toggle("wide-mode");
  wideToggle.textContent = wide ? "✦ Framed ✦" : "⛶ Wide";
  if (!wide) fitTitle(); // re-fit the plaque for the framed view
});

let currentIndex = 0;

// Deep link: index.html?q=261 starts the slideshow on that queen
// (the names page links here this way). Anything invalid — missing,
// out of range, not a number — falls back to queen 1 as before.
(function () {
  const q = new URLSearchParams(window.location.search).get("q");
  if (q !== null && /^\d+$/.test(q.trim())) {
    const startNumber = parseInt(q, 10);
    if (startNumber >= 1 && startNumber <= galleryItems.length) {
      currentIndex = startNumber - 1;
    }
  }
})();

function fitTitle() {
  const plaque = titleElement.parentElement;
  if (!plaque || !titleElement.textContent) return;

  titleElement.style.fontSize = "";
  titleElement.style.whiteSpace = "nowrap";

  const computed = window.getComputedStyle(titleElement);
  const baseSize = parseFloat(computed.fontSize);

  const measurer = document.createElement("span");
  measurer.style.position = "absolute";
  measurer.style.visibility = "hidden";
  measurer.style.whiteSpace = "nowrap";
  measurer.style.fontFamily = computed.fontFamily;
  measurer.style.fontWeight = computed.fontWeight;
  measurer.style.letterSpacing = computed.letterSpacing;
  measurer.style.textTransform = "uppercase";
  measurer.style.fontSize = baseSize + "px";
  measurer.textContent = titleElement.textContent;
  document.body.appendChild(measurer);
  const textWidth = measurer.getBoundingClientRect().width;
  document.body.removeChild(measurer);

  // The flat part of the gold plate is ~61% of the frame width;
  // the plaque box is 85%, so keep text within ~68% of the box.
  const available = plaque.clientWidth * 0.68;
  if (textWidth <= available) return;

  const fitted = Math.floor(baseSize * (available / textWidth) * 10) / 10;
  if (fitted >= 7) {
    titleElement.style.fontSize = fitted + "px";
  } else {
    titleElement.style.fontSize = "7px";
    if (textWidth * (7 / baseSize) > available) {
      titleElement.style.whiteSpace = "";
    }
  }
}

window.addEventListener("resize", fitTitle);
window.addEventListener("load", fitTitle);

function showImage() {
  if (!galleryItems.length) {
    emptyState.hidden = false;
    galleryView.hidden = true;
    counterElement.textContent = "";
    return;
  }

  emptyState.hidden = true;
  galleryView.hidden = false;

  const item = galleryItems[currentIndex];
  queuedIndex = currentIndex;
  imageElement.style.transition = "none";
  imageElement.style.transform = "";
  imageElement.src = item.image;
  imageElement.alt = item.title;
  titleElement.textContent = item.title;
  descriptionElement.textContent = item.description || "";
  counterElement.textContent = `${currentIndex + 1} / ${galleryItems.length}`;
  updateHearts();
  updateFanBanner();
  updateWideName();
  markViewed(currentIndex);

  previousButton.disabled = galleryItems.length < 2;
  nextButton.disabled = galleryItems.length < 2;

  fitTitle();
  loadImage(item.image);
  preloadNeighbors();
}

// --- Slide transitions with a "Sickening?" loading panel ---
// The panel sits in the portrait opening underneath the photo.
// Navigating slides the current photo out sideways (under the frame),
// which reveals the panel while the next GIF loads; the new photo
// slides in — and only then do the name plaque and counter update,
// so the name and the face never disagree.

const SLIDE_MS = 350;
const loadedSrcs = new Set();
const loadPromises = new Map();

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function loadImage(src) {
  if (loadedSrcs.has(src)) return Promise.resolve(true);
  if (loadPromises.has(src)) return loadPromises.get(src);
  const promise = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { loadedSrcs.add(src); resolve(true); };
    img.onerror = () => resolve(false);
    img.src = src;
  });
  loadPromises.set(src, promise);
  return promise;
}

function preloadNeighbors() {
  if (galleryItems.length < 2) return;
  const count = galleryItems.length;
  loadImage(galleryItems[(currentIndex + 1) % count].image);
  loadImage(galleryItems[(currentIndex - 1 + count) % count].image);
}

let queuedIndex = 0;
let navSeq = 0;

function navigateTo(targetIndex, direction) {
  const item = galleryItems[targetIndex];
  const seq = ++navSeq;
  const outShift = direction > 0 ? "-130%" : "130%";
  const inShift = direction > 0 ? "130%" : "-130%";

  // Slide the current photo out; the panel underneath is revealed.
  imageElement.style.transition = `transform ${SLIDE_MS}ms ease`;
  imageElement.style.transform = `translateX(${outShift})`;

  // Swap only when the new GIF has loaded AND the slide-out finished.
  Promise.all([loadImage(item.image), wait(SLIDE_MS)]).then(() => {
    if (seq !== navSeq) return; // a newer navigation wins

    imageElement.style.transition = "none";
    imageElement.src = item.image;
    imageElement.alt = item.title;
    imageElement.style.transform = `translateX(${inShift})`;

    // Name, description and counter change as the new photo appears.
    currentIndex = targetIndex;
    titleElement.textContent = item.title;
    descriptionElement.textContent = item.description || "";
    counterElement.textContent = `${currentIndex + 1} / ${galleryItems.length}`;
    updateHearts();
    updateFanBanner();
    updateWideName();
  markViewed(currentIndex);
    fitTitle();

    // Reflow, then slide the new photo in.
    void imageElement.offsetWidth;
    imageElement.style.transition = `transform ${SLIDE_MS}ms ease`;
    imageElement.style.transform = "";

    preloadNeighbors();
  });
}

function move(direction) {
  if (galleryItems.length < 2) return;
  queuedIndex = (queuedIndex + direction + galleryItems.length) % galleryItems.length;
  navigateTo(queuedIndex, direction);
}

previousButton.addEventListener("click", () => move(-1));
nextButton.addEventListener("click", () => move(1));

// Skip straight to a queen by her number (1..galleryItems.length),
// as shown in the counter, or by a partial spelling of her name.
// Goes through navigateTo like every other navigation, so the
// slide, loading panel, plaque and counter all update the same
// way; queuedIndex is synced first so the arrows and swipes
// continue from the queen we land on.
function rejectSkip() {
  skipInput.classList.remove("shake");
  void skipInput.offsetWidth;
  skipInput.classList.add("shake");
}

// Name matching ignores case, punctuation and spacing, so
// "dflores", "d flores" and "D'Flores" all find D'Flores Yohrs.
function skipNameKey(text) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// First queen whose name starts with the typed text wins; if no
// name starts with it, the first name containing it anywhere wins.
// Needs at least 2 characters; -1 means no match.
function findQueenByName(value) {
  const needle = skipNameKey(value);
  if (needle.length < 2) return -1;
  let contains = -1;
  for (let i = 0; i < galleryItems.length; i++) {
    const title = skipNameKey(galleryItems[i].title);
    if (title.startsWith(needle)) return i;
    if (contains === -1 && title.includes(needle)) contains = i;
  }
  return contains;
}

function skipToQueen() {
  const value = skipInput.value.trim();
  let target;
  if (/^#?\d+$/.test(value)) {
    const number = parseInt(value.replace(/^#/, ""), 10);
    if (number < 1 || number > galleryItems.length) {
      rejectSkip();
      return;
    }
    target = number - 1;
  } else {
    target = findQueenByName(value);
    if (target === -1) {
      rejectSkip();
      return;
    }
  }
  skipInput.value = "";
  skipInput.blur();
  if (target === queuedIndex) return;
  const direction = target > queuedIndex ? 1 : -1;
  queuedIndex = target;
  navigateTo(target, direction);
}

skipInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    skipToQueen();
  }
});

// Phones have no Enter key on the numeric keypad, so the GO button
// commits the same jump. It calls skipToQueen() directly; no
// blur-commit is used, so tapping GO can't double-fire the jump.
if (skipGoButton) {
  skipGoButton.addEventListener("click", () => {
    skipToQueen();
  });
}

skipInput.addEventListener("animationend", () => {
  skipInput.classList.remove("shake");
});

document.addEventListener("keydown", (event) => {
  if (event.target === skipInput) return;
  if (event.key === "ArrowLeft") move(-1);
  if (event.key === "ArrowRight") move(1);
});

// Touch swipe on the portrait: left = next, right = previous.
// Uses the same move() as the arrows and keys. Listeners are passive
// and a swipe must be mostly horizontal, so page scrolling is untouched.
const imageFrame = imageElement.parentElement;
let swipeStartX = null;
let swipeStartY = null;

imageFrame.addEventListener("touchstart", (event) => {
  const touch = event.changedTouches[0];
  swipeStartX = touch.clientX;
  swipeStartY = touch.clientY;
}, { passive: true });

imageFrame.addEventListener("touchend", (event) => {
  if (swipeStartX === null) return;
  const touch = event.changedTouches[0];
  const deltaX = touch.clientX - swipeStartX;
  const deltaY = touch.clientY - swipeStartY;
  swipeStartX = null;
  swipeStartY = null;
  if (Math.abs(deltaX) < 40) return;
  if (Math.abs(deltaX) <= Math.abs(deltaY)) return;
  move(deltaX < 0 ? 1 : -1);
}, { passive: true });

// --- Global heart scores (Abacus counter API) ---
// Double-click (mouse) or double-tap (touch) a queen's portrait to
// heart her. Totals are GLOBAL — one counter per queen on the Abacus
// service, keyed by her 1-based gallery number (q001, q002, ...) —
// so every visitor sees the same score in the heart badge that
// straddles the portrait's top-right corner. One counted heart per
// visitor per queen, remembered in localStorage; hearting again just
// replays the burst. Backend failures never break the slideshow:
// the badge simply shows the heart with no number. Display rule: a
// queen's number, once shown in a session, NEVER goes down — the
// session cache is monotonic and every display settles on the
// freshest (highest) value seen.

const heartBadge = document.getElementById("heartBadge");
const heartCountElement = document.getElementById("heartCount");
const HEART_API_BASE = "https://abacus.jasoncameron.dev";
const HEART_NAMESPACE = "unborndragbabies-hearts";
const heartCounts = new Map();
// Indexes whose stored count came from an ERROR response (after
// retries) rather than a real backend value. Such a count is only a
// provisional placeholder 0: the queen is refetched every time she
// is displayed, and the placeholder is discarded the moment a real
// value lands — one flaky error can never pin a queen at 0.
const provisionalHeartCounts = new Set();
const HEART_FETCH_RETRY_DELAYS = [600, 1500];

let heartedQueens = new Set();
try {
  heartedQueens = new Set(JSON.parse(localStorage.getItem("udb-hearted") || "[]"));
} catch (error) {
  heartedQueens = new Set();
}

// Queens this visitor has SEEN on screen, remembered the same way.
// The names page reads this (and udb-hearted) to draw each queen's
// heart marker: seen -> empty heart, hearted -> red heart.
let viewedQueens = new Set();
try {
  viewedQueens = new Set(JSON.parse(localStorage.getItem("udb-viewed") || "[]"));
} catch (error) {
  viewedQueens = new Set();
}

function markViewed(index) {
  if (viewedQueens.has(index)) return;
  viewedQueens.add(index);
  try {
    localStorage.setItem("udb-viewed", JSON.stringify([...viewedQueens]));
  } catch (error) { /* storage unavailable — nothing breaks */ }
}

imageElement.draggable = false;

function heartKey(index) {
  return "q" + String(index + 1).padStart(3, "0");
}

function saveHeartedQueens() {
  try {
    localStorage.setItem("udb-hearted", JSON.stringify([...heartedQueens]));
  } catch (error) { /* storage unavailable — the heart still counted */ }
}

function renderHeartBadge() {
  const count = heartCounts.get(currentIndex);
  heartCountElement.textContent = typeof count === "number" ? String(count) : "";
  const digits = heartCountElement.textContent.length;
  heartCountElement.style.fontSize =
    digits <= 1 ? "20px" : digits === 2 ? "17px" : digits === 3 ? "14px" : "11px";
  heartBadge.classList.toggle("hearted", heartedQueens.has(currentIndex));
}

// Fold a value into the session cache MONOTONICALLY: the stored
// count for a queen can only ever rise. Backend reads can land out
// of order or momentarily stale; without this, a late lower value
// would visibly tick the badge number down.
function recordHeartCount(index, value) {
  if (typeof value !== "number" || Number.isNaN(value)) return;
  provisionalHeartCounts.delete(index); // a real value settles the count
  const seen = heartCounts.get(index);
  heartCounts.set(index, typeof seen === "number" ? Math.max(seen, value) : value);
}

function fetchHeartCount(index, attempt = 0) {
  // Always fetch fresh when a queen is displayed — never serve the
  // session cache alone (a provisional error-derived 0 least of
  // all). updateHearts() renders the cached value immediately; this
  // fetch may only move the badge UP from there.
  fetch(`${HEART_API_BASE}/get/${HEART_NAMESPACE}/${heartKey(index)}`)
    .then((response) => response.json())
    .then((data) => {
      // Rapid flipping can resolve this fetch after another queen is
      // already on screen; a late answer for a queen who is no longer
      // displayed is dropped entirely so it can never move the badge.
      if (index !== currentIndex) return;
      if (data && typeof data.value === "number") {
        recordHeartCount(index, data.value);
        renderHeartBadge();
        return;
      }
      // No numeric value — an error object. Abacus answers "Key not
      // found" both for a queen who genuinely has no counter AND,
      // intermittently, for one who does (a cold/flaky read), so a
      // single error must never be taken as zero: retry twice first.
      if (attempt < HEART_FETCH_RETRY_DELAYS.length) {
        setTimeout(
          () => fetchHeartCount(index, attempt + 1),
          HEART_FETCH_RETRY_DELAYS[attempt]
        );
        return;
      }
      // Retries exhausted: accept 0, but only as a PROVISIONAL value.
      // It fills the badge for now (the monotonic rule still governs
      // what is shown — an already-seen higher number never drops),
      // and because it is provisional this queen is refetched on
      // every later display, so the 0 self-heals upward the moment
      // the backend returns her real total.
      if (!heartCounts.has(index)) {
        heartCounts.set(index, 0);
        provisionalHeartCounts.add(index);
      }
      renderHeartBadge();
    })
    .catch(() => { /* backend unreachable — badge shows just the heart */ });
}

function updateHearts() {
  renderHeartBadge();
  fetchHeartCount(currentIndex);
}

function heartBurst(clientX, clientY) {
  const rect = imageFrame.getBoundingClientRect();
  const burst = document.createElement("span");
  burst.className = "heart-burst";
  burst.textContent = "🩷";
  burst.style.left = `${clientX - rect.left}px`;
  burst.style.top = `${clientY - rect.top}px`;
  imageFrame.appendChild(burst);
  burst.addEventListener("animationend", () => burst.remove());
  setTimeout(() => burst.remove(), 1200);
}

function heartQueen(clientX, clientY) {
  heartBurst(clientX, clientY);
  const index = currentIndex;
  if (heartedQueens.has(index)) return; // burst only — never counted twice

  heartedQueens.add(index);
  saveHeartedQueens();
  markViewed(index);
  if (typeof heartCounts.get(index) === "number") {
    recordHeartCount(index, heartCounts.get(index) + 1);
  }
  renderHeartBadge();

  fetch(`${HEART_API_BASE}/hit/${HEART_NAMESPACE}/${heartKey(index)}`)
    .then((response) => response.json())
    .then((data) => {
      if (data && typeof data.value === "number") {
        // The /hit total is authoritative, but it still folds in
        // monotonically — it can confirm or raise the optimistic +1,
        // never lower what the badge already showed.
        recordHeartCount(index, data.value);
        if (index === currentIndex) renderHeartBadge();
      }
    })
    .catch(() => { /* the optimistic +1 stands for this visit */ });
}

imageFrame.addEventListener("dblclick", (event) => {
  event.preventDefault();
  heartQueen(event.clientX, event.clientY);
});

// Double-tap on touch screens: two quick taps that barely move.
// Tracked separately from the swipe listeners above — a swipe moves
// too far to ever register as a tap, so the two never fight.
let tapStartX = null;
let tapStartY = null;
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;

imageFrame.addEventListener("touchstart", (event) => {
  const touch = event.changedTouches[0];
  tapStartX = touch.clientX;
  tapStartY = touch.clientY;
}, { passive: true });

imageFrame.addEventListener("touchend", (event) => {
  if (tapStartX === null) return;
  const touch = event.changedTouches[0];
  const moved = Math.hypot(touch.clientX - tapStartX, touch.clientY - tapStartY);
  tapStartX = null;
  tapStartY = null;
  if (moved > 12) { // a swipe or scroll, not a tap
    lastTapTime = 0;
    return;
  }
  const now = Date.now();
  const isDoubleTap =
    now - lastTapTime < 350 &&
    Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY) < 48;
  if (isDoubleTap) {
    lastTapTime = 0;
    heartQueen(touch.clientX, touch.clientY);
  } else {
    lastTapTime = now;
    lastTapX = touch.clientX;
    lastTapY = touch.clientY;
  }
}, { passive: true });

showImage();
