const API_BASE =
  window.location.protocol === "file:" || window.location.port === "5500"
    ? "http://127.0.0.1:8000"
    : "";
const FREE_DELIVERY_THRESHOLD = 2500;
const DELIVERY_FEE = 150;

const state = {
  categories: [],
  products: [],
  activeCategory: null,
  cart: new Map(), // product_id -> { product, quantity }
};

const els = {
  apiStatus: document.getElementById("apiStatus"),
  categoryBar: document.getElementById("categoryBar"),
  searchInput: document.getElementById("searchInput"),
  inStockToggle: document.getElementById("inStockToggle"),
  noticeBar: document.getElementById("noticeBar"),
  productsGrid: document.getElementById("productsGrid"),
  productMeta: document.getElementById("productMeta"),
  cartOpenBtn: document.getElementById("cartOpenBtn"),
  cartCloseBtn: document.getElementById("cartCloseBtn"),
  cartBackdrop: document.getElementById("cartBackdrop"),
  cartDrawer: document.getElementById("cartDrawer"),
  cartCount: document.getElementById("cartCount"),
  cartItems: document.getElementById("cartItems"),
  subtotalText: document.getElementById("subtotalText"),
  deliveryText: document.getElementById("deliveryText"),
  totalText: document.getElementById("totalText"),
  checkoutForm: document.getElementById("checkoutForm"),
  placeOrderBtn: document.getElementById("placeOrderBtn"),
  orderResult: document.getElementById("orderResult"),
  trackForm: document.getElementById("trackForm"),
  trackInput: document.getElementById("trackInput"),
  trackResult: document.getElementById("trackResult"),
};

const fmt = (n) => `Rs. ${Number(n).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;

function esc(str) {
  return String(str).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function setStatus(ok, text) {
  els.apiStatus.innerHTML = `<span class="h-2 w-2 rounded-full ${ok ? "bg-emerald-500" : "bg-rose-500"}"></span>${esc(text)}`;
}

function showNotice(msg, isError = false) {
  els.noticeBar.hidden = false;
  els.noticeBar.className = `mb-6 rounded-2xl border px-4 py-3 text-sm font-medium ${
    isError ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"
  }`;
  els.noticeBar.textContent = msg;
}

function hideNotice() {
  els.noticeBar.hidden = true;
}

const CATEGORY_IMAGES = {
  1: "./images/rice.jpng.webp",
  2: "./images/floor.jpng.webp",
  3: "./images/oil.jpng.webp",
  4: "./images/spices.jpng.webp",
  5: "./images/lentils.jpg",
  6: "./images/tea.jpg",
  7: "./images/dairy.jpg",
  8: "./images/snacks.jpg",
  9: "./images/beverages.jpg",
  10: "./images/household.jpg",
  11: "./images/frozen.jpg",
};

function imageFor(product) {
  const dbUrl = product.attributes?.image_url;
  if (typeof dbUrl === "string" && dbUrl.startsWith("/")) {
    return `${API_BASE}${dbUrl}`;
  }
  const name = product.name.toLowerCase();
  if (name.includes("salt") || name.includes("sugar")) return `${API_BASE}/images/chinessalt.jpng.webp`;
  if (CATEGORY_IMAGES[product.category_id]) return `${API_BASE}${CATEGORY_IMAGES[product.category_id].slice(1)}`;
  const catName = (state.categories.find((c) => c.category_id === product.category_id)?.name || "").toLowerCase();
  const text = `${name} ${catName}`;
  if (text.includes("oil") || text.includes("ghee")) return `${API_BASE}/images/oil.jpng.webp`;
  if (text.includes("flour") || text.includes("atta") || text.includes("wheat")) return `${API_BASE}/images/floor.jpng.webp`;
  if (text.includes("lentil") || text.includes("dal") || text.includes("daal")) return `${API_BASE}/images/lentils.jpg`;
  if (text.includes("tea") || text.includes("chai")) return `${API_BASE}/images/tea.jpg`;
  if (text.includes("milk") || text.includes("dairy") || text.includes("yogurt")) return `${API_BASE}/images/dairy.jpg`;
  if (text.includes("chip") || text.includes("snack") || text.includes("biscuit")) return `${API_BASE}/images/snacks.jpg`;
  if (text.includes("juice") || text.includes("drink") || text.includes("beverage")) return `${API_BASE}/images/beverages.jpg`;
  if (text.includes("detergent") || text.includes("soap") || text.includes("clean")) return `${API_BASE}/images/household.jpg`;
  if (text.includes("frozen") || text.includes("samosa")) return `${API_BASE}/images/frozen.jpg`;
  if (text.includes("spice") || text.includes("masala") || text.includes("chili")) return `${API_BASE}/images/spices.jpng.webp`;
  return `${API_BASE}/images/rice.jpng.webp`;
}

function renderCategories() {
  const allBtn = `<button type="button" data-cat="" class="cat-pill rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 hover:border-emerald-300 ${state.activeCategory === null ? "is-active" : ""}">All</button>`;
  const btns = state.categories.map((c) => (
    `<button type="button" data-cat="${c.category_id}" class="cat-pill rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 hover:border-emerald-300 ${state.activeCategory === c.category_id ? "is-active" : ""}">${esc(c.name)}</button>`
  )).join("");
  els.categoryBar.innerHTML = allBtn + btns;
}

function renderProducts() {
  els.productMeta.textContent = `${state.products.length} item${state.products.length === 1 ? "" : "s"}`;
  if (!state.products.length) {
    els.productsGrid.innerHTML = `<div class="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No products match your filter.</div>`;
    return;
  }

  els.productsGrid.innerHTML = state.products.map((p) => {
    const out = p.is_discontinued || p.stock_quantity <= 0;
    return `
      <article class="product-card flex flex-col overflow-hidden rounded-2xl border border-white bg-white/90 shadow-sm">
        <div class="relative aspect-[4/3] overflow-hidden bg-slate-100">
          <img src="${imageFor(p)}" alt="${esc(p.name)}" class="h-full w-full object-cover" loading="lazy" />
          <span class="absolute right-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${out ? "bg-rose-600 text-white" : "bg-white/90 text-emerald-700"}">
            ${out ? "Out of stock" : `${p.stock_quantity} left`}
          </span>
        </div>
        <div class="flex flex-1 flex-col p-4">
          <p class="text-[11px] font-mono text-slate-400">${esc(p.sku)}</p>
          <h3 class="mt-0.5 line-clamp-2 text-sm font-bold text-slate-900">${esc(p.name)}</h3>
          <div class="mt-auto flex items-center justify-between gap-2 pt-4">
            <span class="text-base font-extrabold text-emerald-700">${fmt(p.unit_price)}</span>
            <button
              type="button"
              data-add="${p.product_id}"
              ${out ? "disabled" : ""}
              class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >${out ? "Unavailable" : "Add"}</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function renderCart() {
  const entries = Array.from(state.cart.values());
  const count = entries.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = entries.reduce((sum, item) => sum + Number(item.product.unit_price) * item.quantity, 0);
  const delivery = entries.length === 0 ? 0 : (subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE);

  els.cartCount.textContent = String(count);
  els.subtotalText.textContent = fmt(subtotal);
  els.deliveryText.textContent = delivery === 0 && entries.length ? "FREE" : fmt(delivery);
  els.totalText.textContent = fmt(subtotal + delivery);
  els.placeOrderBtn.disabled = entries.length === 0;

  if (!entries.length) {
    els.cartItems.innerHTML = `<p class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">Your cart is empty.</p>`;
    return;
  }

  els.cartItems.innerHTML = entries.map(({ product, quantity }) => `
    <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <div class="min-w-0">
        <p class="truncate text-sm font-bold text-slate-900">${esc(product.name)}</p>
        <p class="text-xs text-slate-500">${fmt(product.unit_price)} each</p>
      </div>
      <div class="flex items-center gap-1.5">
        <button type="button" data-dec="${product.product_id}" class="h-7 w-7 rounded-lg border border-slate-200 text-sm font-bold hover:bg-slate-100">-</button>
        <span class="w-6 text-center text-sm font-bold">${quantity}</span>
        <button type="button" data-inc="${product.product_id}" class="h-7 w-7 rounded-lg border border-slate-200 text-sm font-bold hover:bg-slate-100">+</button>
        <button type="button" data-rem="${product.product_id}" class="ml-1 text-xs font-semibold text-rose-600 hover:underline">x</button>
      </div>
    </div>
  `).join("");
}

function toggleCart(open) {
  els.cartDrawer.classList.toggle("is-open", open);
  els.cartBackdrop.hidden = !open;
}

async function fetchCategories() {
  const res = await fetch(`${API_BASE}/categories`);
  if (!res.ok) throw new Error(`Categories error (${res.status})`);
  state.categories = await res.json();
  renderCategories();
}

async function fetchProducts() {
  const params = new URLSearchParams({ limit: "24" });
  if (state.activeCategory !== null) params.set("category_id", String(state.activeCategory));
  const search = els.searchInput.value.trim();
  if (search) params.set("search", search);
  if (els.inStockToggle.checked) params.set("in_stock", "true");

  const res = await fetch(`${API_BASE}/products?${params}`);
  if (!res.ok) throw new Error(`Products error (${res.status})`);
  state.products = await res.json();
  renderProducts();
}

// Events
els.categoryBar.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (!btn) return;
  state.activeCategory = btn.dataset.cat ? Number(btn.dataset.cat) : null;
  renderCategories();
  fetchProducts().catch((err) => showNotice(err.message, true));
});

let searchTimer;
els.searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    fetchProducts().catch((err) => showNotice(err.message, true));
  }, 220);
});

els.inStockToggle.addEventListener("change", () => {
  fetchProducts().catch((err) => showNotice(err.message, true));
});

els.productsGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-add]");
  if (!btn) return;
  const id = Number(btn.dataset.add);
  const product = state.products.find((p) => p.product_id === id);
  if (!product) return;
  const existing = state.cart.get(id);
  const nextQty = (existing?.quantity || 0) + 1;
  if (nextQty > Math.min(50, product.stock_quantity)) return;
  state.cart.set(id, { product, quantity: nextQty });
  els.orderResult.hidden = true;
  renderCart();
  toggleCart(true);
});

els.cartItems.addEventListener("click", (e) => {
  const dec = e.target.closest("[data-dec]");
  const inc = e.target.closest("[data-inc]");
  const rem = e.target.closest("[data-rem]");
  if (rem) {
    state.cart.delete(Number(rem.dataset.rem));
  } else if (dec) {
    const id = Number(dec.dataset.dec);
    const entry = state.cart.get(id);
    if (!entry) return;
    if (entry.quantity <= 1) state.cart.delete(id);
    else entry.quantity -= 1;
  } else if (inc) {
    const id = Number(inc.dataset.inc);
    const entry = state.cart.get(id);
    if (!entry || entry.quantity >= Math.min(50, entry.product.stock_quantity)) return;
    entry.quantity += 1;
  }
  renderCart();
});

els.cartOpenBtn.addEventListener("click", () => toggleCart(true));
els.cartCloseBtn.addEventListener("click", () => toggleCart(false));
els.cartBackdrop.addEventListener("click", () => toggleCart(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleCart(false); });

els.checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!state.cart.size) return;

  const payload = {
    customer_name: document.getElementById("custName").value.trim(),
    customer_email: document.getElementById("custEmail").value.trim(),
    phone: document.getElementById("custPhone").value.trim() || null,
    city_id: Number(document.getElementById("custCity").value) || 1,
    items: Array.from(state.cart.values()).map(({ product, quantity }) => ({
      product_id: product.product_id,
      quantity,
    })),
  };

  els.placeOrderBtn.disabled = true;
  els.orderResult.hidden = true;
  try {
    const res = await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || `Order failed (${res.status})`);

    state.cart.clear();
    renderCart();
    els.checkoutForm.reset();
    document.getElementById("custCity").value = "1";
    els.trackInput.value = String(data.order_id);
    els.orderResult.className = "mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900";
    els.orderResult.innerHTML = `<strong>Order #${data.order_id} placed!</strong> Status: ${esc(data.status)} · Total: ${fmt(data.total)}`;
    els.orderResult.hidden = false;
    await fetchProducts();
  } catch (err) {
    els.orderResult.className = "mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800";
    els.orderResult.textContent = err.message;
    els.orderResult.hidden = false;
  } finally {
    els.placeOrderBtn.disabled = state.cart.size === 0;
  }
});

els.trackForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = els.trackInput.value.trim();
  if (!id) return;
  els.trackResult.textContent = "Checking...";
  try {
    const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(id)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Order not found");
    els.trackResult.className = "text-sm font-bold text-emerald-700";
    els.trackResult.textContent = `Order #${data.order_id} — ${data.status.toUpperCase()}`;
  } catch (err) {
    els.trackResult.className = "text-sm font-bold text-rose-600";
    els.trackResult.textContent = err.message;
  }
});

// Boot
(async function init() {
  renderCart();
  try {
    await fetchCategories();
    await fetchProducts();
    setStatus(true, "API Connected");
    hideNotice();
  } catch (err) {
    setStatus(false, "API Offline");
    showNotice(`Cannot reach ${API_BASE}. Start noor-foods-api and refresh. (${err.message})`, true);
  }
})();
