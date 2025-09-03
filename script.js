// Knapsack Treasure Hunt - Core Logic and UI Wiring
// The code is organized into sections: state, rendering, interactions, algorithms, utilities.

// --------------------
// State
// --------------------
const state = {
  capacity: 50,
  items: [], // { id, name, weight, value, selected }
};

// --------------------
// DOM Elements
// --------------------
const capacityInput = document.getElementById('capacityInput');
const capacityNumber = document.getElementById('capacityNumber');
const itemCount = document.getElementById('itemCount');
const itemCountNumber = document.getElementById('itemCountNumber');
const generateBtn = document.getElementById('generateBtn');
const resetBtn = document.getElementById('resetBtn');
const finalizeBtn = document.getElementById('finalizeBtn');
const itemsGrid = document.getElementById('itemsGrid');
const emptyState = document.getElementById('emptyState');
const usageText = document.getElementById('usageText');
const usageBar = document.getElementById('usageBar');

const resultsSection = document.getElementById('resultsSection');
const playerResults = document.getElementById('playerResults');
const greedyResults = document.getElementById('greedyResults');
const dpResults = document.getElementById('dpResults');
const toast = document.getElementById('toast');
const gateOverlay = document.getElementById('gateOverlay');
const startBtn = document.getElementById('startBtn');
const cancelBtn = document.getElementById('cancelBtn');
const bgm = document.getElementById('bgm');

// --------------------
// Utilities
// --------------------
function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add('hidden'), 1800);
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function formatItemsTable(items, capacity) {
  // Create a simple table summarizing items
  const totalWeight = items.reduce((s, it) => s + it.weight, 0);
  const totalValue = items.reduce((s, it) => s + it.value, 0);
  const rows = items
    .map(
      (it) => `
        <tr>
          <td>${it.name}</td>
          <td class="t-right">${it.weight}</td>
          <td class="t-right">${it.value}</td>
          <td class="t-right">${(it.value / it.weight).toFixed(2)}</td>
        </tr>`
    )
    .join('');
  return `
    <table>
      <thead>
        <tr><th>Item</th><th class="t-right">Weight</th><th class="t-right">Value</th><th class="t-right">V/W</th></tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="4" class="muted">No items</td></tr>'}</tbody>
    </table>
    <div class="summary">
      <span class="muted">Total weight: <strong>${totalWeight}</strong> / Capacity: <strong>${capacity}</strong></span>
      <span>Total value: <strong class="badge">${totalValue}</strong></span>
    </div>
  `;
}

// --------------------
// Random Items
// --------------------
function generateRandomItems(count) {
  const generated = [];
  for (let i = 0; i < count; i++) {
    const weight = randInt(1, 20);
    const value = randInt(5, 100);
    generated.push({
      id: i + 1,
      name: `Treasure #${i + 1}`,
      weight,
      value,
      selected: false,
    });
  }
  return generated;
}

// --------------------
// Rendering
// --------------------
function renderItems() {
  itemsGrid.innerHTML = '';
  if (!state.items.length) {
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');
  const currentWeight = getSelectedWeight();
  for (const item of state.items) {
    const card = document.createElement('div');
    card.className = 'card';
    if (item.selected) card.classList.add('selected');

    const ratio = (item.value / item.weight).toFixed(2);
    card.innerHTML = `
      <div class="title">${item.name}</div>
      <div class="meta">
        <span class="pill">W: ${item.weight}</span>
        <span class="pill">V: ${item.value}</span>
        <span class="pill">V/W: ${ratio}</span>
      </div>
      <div class="actions">
        <button class="btn select-btn">${item.selected ? 'Remove' : 'Add to Backpack'}</button>
      </div>
    `;

    const selectBtn = card.querySelector('.select-btn');
    selectBtn.addEventListener('click', () => toggleSelect(item.id));

    // disable selection if it would exceed capacity (unless already selected)
    const wouldExceed = !item.selected && currentWeight + item.weight > state.capacity;
    if (wouldExceed) {
      selectBtn.classList.add('disabled');
      selectBtn.textContent = 'Too Heavy';
    }

    itemsGrid.appendChild(card);
  }
  updateUsageBar();
}

function updateUsageBar() {
  const currentWeight = getSelectedWeight();
  const pct = Math.min(100, Math.round((currentWeight / state.capacity) * 100));
  usageText.textContent = `${currentWeight} / ${state.capacity}`;
  usageBar.style.width = `${pct}%`;
  usageBar.style.background = pct > 100 ? 'var(--danger)' : '';
}

// --------------------
// Interactions
// --------------------
function bindControls() {
  // Pair range + number inputs
  function syncPair(rangeEl, numberEl, onChange) {
    const sync = (value) => {
      rangeEl.value = value;
      numberEl.value = value;
      onChange(Number(value));
    };
    rangeEl.addEventListener('input', (e) => sync(e.target.value));
    numberEl.addEventListener('input', (e) => sync(e.target.value));
  }

  syncPair(capacityInput, capacityNumber, (val) => {
    state.capacity = clamp(val, Number(capacityInput.min), Number(capacityInput.max));
    renderItems();
  });

  syncPair(itemCount, itemCountNumber, () => {});

  generateBtn.addEventListener('click', () => {
    state.items = generateRandomItems(Number(itemCount.value));
    resultsSection.classList.add('hidden');
    renderItems();
    showToast('New treasures have appeared!');
  });

  resetBtn.addEventListener('click', () => {
    for (const it of state.items) it.selected = false;
    resultsSection.classList.add('hidden');
    renderItems();
    showToast('Backpack emptied.');
  });

  finalizeBtn.addEventListener('click', onFinalize);
}

function toggleSelect(id) {
  const item = state.items.find((it) => it.id === id);
  if (!item) return;
  const currentWeight = getSelectedWeight();
  if (!item.selected && currentWeight + item.weight > state.capacity) {
    showToast('Cannot add: would exceed capacity.');
    return;
  }
  const willAdd = !item.selected;
  item.selected = !item.selected;
  renderItems();
  if (willAdd) playCoin();
}

function getSelectedItems() {
  return state.items.filter((it) => it.selected);
}
function getSelectedWeight() {
  return getSelectedItems().reduce((s, it) => s + it.weight, 0);
}

// --------------------
// Algorithms
// --------------------
// Greedy by value/weight ratio (for 0/1 it's heuristic, not guaranteed optimal)
function greedyKnapsack(items, capacity) {
  const sorted = [...items].sort((a, b) => b.value / b.weight - a.value / a.weight);
  const chosen = [];
  let remaining = capacity;
  for (const it of sorted) {
    if (it.weight <= remaining) {
      chosen.push(it);
      remaining -= it.weight;
    }
  }
  return chosen;
}

// Dynamic Programming 0/1 Knapsack - returns chosen items
function dpKnapsack(items, capacity) {
  const n = items.length;
  // dp[i][w] = best value using first i items with capacity w
  const dp = Array.from({ length: n + 1 }, () => Array(capacity + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    const { weight, value } = items[i - 1];
    for (let w = 0; w <= capacity; w++) {
      dp[i][w] = dp[i - 1][w];
      if (weight <= w) {
        dp[i][w] = Math.max(dp[i][w], dp[i - 1][w - weight] + value);
      }
    }
  }

  // Reconstruct chosen items
  const chosen = [];
  let w = capacity;
  for (let i = n; i >= 1; i--) {
    if (dp[i][w] !== dp[i - 1][w]) {
      const item = items[i - 1];
      chosen.push(item);
      w -= item.weight;
    }
  }
  return chosen.reverse();
}

// --------------------
// Finalize and Results
// --------------------
function onFinalize() {
  if (!state.items.length) {
    showToast('Generate items first.');
    return;
  }

  const player = getSelectedItems();
  const greedy = greedyKnapsack(state.items, state.capacity);
  const optimal = dpKnapsack(state.items, state.capacity);

  renderResults(playerResults, player, 'Player', { allItems: state.items, optimal });
  renderResults(greedyResults, greedy, 'Greedy');
  renderResults(dpResults, optimal, 'Optimal DP');

  resultsSection.classList.remove('hidden');
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

function renderResults(container, items, label, extra = {}) {
  const totalWeight = items.reduce((s, it) => s + it.weight, 0);
  const totalValue = items.reduce((s, it) => s + it.value, 0);
  let recommendationsHtml = '';
  if (label === 'Player' && extra && extra.allItems && extra.optimal) {
    const rec = computeRecommendations(items, extra.allItems, state.capacity, extra.optimal);
    recommendationsHtml = renderRecommendations(rec);
  }
  container.innerHTML = `
    ${formatItemsTable(items, state.capacity)}
    <div class="summary">
      <span class="muted">Items chosen: <strong>${items.length}</strong> | Weight: <strong>${totalWeight}</strong></span>
      <span>Total value: <strong class="badge">${totalValue}</strong></span>
    </div>
    ${recommendationsHtml}
  `;
}

// --------------------
// Helpers
// --------------------
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// --------------------
// Init
// --------------------
function init() {
  bindControls();
  renderItems();
  setupGate();
}

document.addEventListener('DOMContentLoaded', init);

// --------------------
// Gate Overlay
// --------------------
function setupGate() {
  // Gate is visible by default in HTML; hide the main UI until start
  const headerEl = document.querySelector('header');
  const mainEl = document.querySelector('main');
  const footerEl = document.querySelector('footer');
  if (headerEl) headerEl.style.filter = 'blur(3px)';
  if (mainEl) mainEl.style.filter = 'blur(3px)';
  if (footerEl) footerEl.style.filter = 'blur(3px)';

  function enterGame() {
    if (gateOverlay) {
      // Play exit animation
      playStartEffects();
      gateOverlay.classList.add('overlay-exit');
      const card = gateOverlay.querySelector('.overlay-card');
      if (card) card.classList.add('exit');
      // After animation ends, remove overlay and unblur UI
      const done = () => {
        gateOverlay.classList.add('hidden');
        gateOverlay.style.display = 'none';
        if (headerEl) headerEl.style.filter = '';
        if (mainEl) mainEl.style.filter = '';
        if (footerEl) footerEl.style.filter = '';
        showToast('Good luck, adventurer!');
        gateOverlay.removeEventListener('animationend', done);
      };
      gateOverlay.addEventListener('animationend', done);
      // Fallback timeout in case animationend is missed
      setTimeout(done, 650);
    } else {
      if (headerEl) headerEl.style.filter = '';
      if (mainEl) mainEl.style.filter = '';
      if (footerEl) footerEl.style.filter = '';
      showToast('Good luck, adventurer!');
    }
  }

  if (startBtn) startBtn.addEventListener('click', () => { playUiClick(); enterGame(); });
  if (cancelBtn) cancelBtn.addEventListener('click', () => {
    showToast('Take your time. Start whenever you are ready.');
  });

  // Optional: allow Enter key to start
  document.addEventListener('keydown', (e) => {
    if (!gateOverlay || gateOverlay.classList.contains('hidden')) return;
    if (e.key === 'Enter') { playUiClick(); enterGame(); }
  });
}

function playStartEffects() {
  startBgm();
  spawnParticles(28);
}

function spawnParticles(count) {
  const colors = ['#5b8cff', '#3ddc97', '#ffb703', '#ff4d6d', '#ffffff'];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const angle = Math.random() * Math.PI * 2;
    const distance = 100 + Math.random() * 220;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    p.style.setProperty('--dx', `${dx}px`);
    p.style.setProperty('--dy', `${dy}px`);
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.left = '50%';
    p.style.top = '50%';
    p.style.transform = 'translate(-50%, -50%)';
    document.body.appendChild(p);
    const remove = () => p.remove();
    p.addEventListener('animationend', remove);
    setTimeout(remove, 900);
  }
}

// --------------------
// Coin sparkle SFX (Web Audio)
// --------------------
let audioCtx;
function playCoin() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx;
    const o1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    o1.type = 'triangle';
    o1.frequency.setValueAtTime(880, ctx.currentTime);
    o1.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.12);
    g1.gain.setValueAtTime(0.0001, ctx.currentTime);
    g1.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    g1.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
    o1.connect(g1).connect(ctx.destination);
    o1.start();
    o1.stop(ctx.currentTime + 0.22);

    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(1320, ctx.currentTime);
    o2.frequency.exponentialRampToValueAtTime(2640, ctx.currentTime + 0.08);
    g2.gain.setValueAtTime(0.0001, ctx.currentTime);
    g2.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
    g2.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
    o2.connect(g2).connect(ctx.destination);
    o2.start();
    o2.stop(ctx.currentTime + 0.18);
  } catch (_) {}
}

// Simple UI click blip for starting
function playUiClick() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch (_) {}
}

// --------------------
// Background Music controls
// --------------------
function startBgm() {
  try {
    if (bgm) {
      bgm.volume = 0.6;
      bgm.currentTime = 0;
      bgm.play().catch(() => {});
      // schedule fade out near the end; re-schedule when metadata is ready for accuracy
      const schedule = () => {
        const duration = isFinite(bgm.duration) && bgm.duration > 0 ? bgm.duration * 1000 : 3000;
        const fadeMs = Math.min(3000, Math.max(1200, Math.floor(duration * 0.4)));
        const startIn = Math.max(0, duration - fadeMs);
        setTimeout(() => fadeOutBgm(fadeMs), startIn);
      };
      if (!isFinite(bgm.duration) || bgm.duration === 0) {
        bgm.addEventListener('loadedmetadata', schedule, { once: true });
        // fallback if metadata never comes
        setTimeout(schedule, 400);
      } else {
        schedule();
      }
    }
  } catch (_) {}
}
function stopBgm() {
  try { if (bgm) bgm.pause(); } catch (_) {}
}

function fadeOutBgm(durationMs) {
  if (!bgm) return;
  const start = performance.now();
  const initial = bgm.volume;
  function step(now) {
    const t = Math.min(1, (now - start) / durationMs);
    // smoother cubic ease-out
    const eased = 1 - Math.pow(1 - t, 3);
    bgm.volume = Math.max(0, initial * (1 - eased));
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      bgm.pause();
      bgm.currentTime = 0;
    }
  }
  requestAnimationFrame(step);
}

// --------------------
// Recommendations
// --------------------
function computeRecommendations(playerItems, allItems, capacity, optimalItems) {
  const playerSet = new Set(playerItems.map((it) => it.id));
  const optimalSet = new Set(optimalItems.map((it) => it.id));

  const remainingCapacity = capacity - playerItems.reduce((s, it) => s + it.weight, 0);
  const notChosen = allItems.filter((it) => !playerSet.has(it.id));

  // 1) Filler recommendations: best items that still fit remaining capacity
  const fillers = notChosen
    .filter((it) => it.weight <= remainingCapacity)
    .sort((a, b) => b.value / b.weight - a.value / a.weight)
    .slice(0, 3);

  // 2) Single-item swaps: remove one chosen, add one not chosen; must increase value and fit
  const playerValue = playerItems.reduce((s, it) => s + it.value, 0);
  const swaps = [];
  for (const out of playerItems) {
    const capacityIfRemoved = remainingCapacity + out.weight;
    for (const inn of notChosen) {
      if (inn.weight <= capacityIfRemoved) {
        const newValue = playerValue - out.value + inn.value;
        if (newValue > playerValue) {
          swaps.push({ out, inn, gain: newValue - playerValue });
        }
      }
    }
  }
  swaps.sort((a, b) => b.gain - a.gain);
  const topSwaps = swaps.slice(0, 3);

  // 3) Differences from optimal: items to consider adding/removing
  const missingFromPlayer = optimalItems.filter((it) => !playerSet.has(it.id));
  const extraInPlayer = playerItems.filter((it) => !optimalSet.has(it.id));

  return {
    fillers,
    swaps: topSwaps,
    optimalHints: { add: missingFromPlayer.slice(0, 3), remove: extraInPlayer.slice(0, 3) },
  };
}

function renderRecommendations(rec) {
  const fillers = rec.fillers
    .map((it) => `<li>Add <strong>${it.name}</strong> (W:${it.weight}, V:${it.value}, V/W:${(it.value / it.weight).toFixed(2)})</li>`)
    .join('');
  const swaps = rec.swaps
    .map((s) => `<li>Swap <strong>${s.out.name}</strong> (W:${s.out.weight}, V:${s.out.value}) → <strong>${s.inn.name}</strong> (W:${s.inn.weight}, V:${s.inn.value}) for +${s.gain} value</li>`)
    .join('');
  const adds = rec.optimalHints.add
    .map((it) => `<li>Consider adding <strong>${it.name}</strong> (W:${it.weight}, V:${it.value})</li>`)
    .join('');
  const removes = rec.optimalHints.remove
    .map((it) => `<li>Consider removing <strong>${it.name}</strong> (W:${it.weight}, V:${it.value})</li>`)
    .join('');

  return `
    <div class="panel" style="margin-top:12px">
      <h3 style="margin:6px 0 10px">Recommendations</h3>
      <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:12px">
        <div class="result-card">
          <h4>Quick Fills</h4>
          <ul class="muted" style="padding-left:16px; margin:8px 0">${fillers || '<li>No fillers fit remaining capacity.</li>'}</ul>
        </div>
        <div class="result-card">
          <h4>Beneficial Swaps</h4>
          <ul class="muted" style="padding-left:16px; margin:8px 0">${swaps || '<li>No single swap improves value.</li>'}</ul>
        </div>
        <div class="result-card">
          <h4>Optimal Hints</h4>
          <div class="muted">
            <div><strong>Add</strong></div>
            <ul style="padding-left:16px; margin:6px 0">${adds || '<li>None</li>'}</ul>
            <div><strong>Remove</strong></div>
            <ul style="padding-left:16px; margin:6px 0">${removes || '<li>None</li>'}</ul>
          </div>
        </div>
      </div>
    </div>
  `;
}


