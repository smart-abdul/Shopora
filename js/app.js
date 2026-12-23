const CART_STORAGE_KEY = "shopora_cart_v1";

const state = {
  products: [],
  cart: [],
  currency: "USD",
  search: "",
  user: null,
  isSignUp: false,
};

const els = {
  grid: document.getElementById("products-grid"),
  statusBanner: document.getElementById("status-banner"),
  searchInput: document.getElementById("search-input"),
  currencySelect: document.getElementById("currency-select"),
  cartBtn: document.getElementById("cart-btn"),
  cartCount: document.getElementById("cart-count"),
  cartModal: document.getElementById("cart-modal"),
  closeCartBtn: document.getElementById("close-cart-btn"),
  cartItems: document.getElementById("cart-items"),
  cartTotal: document.getElementById("cart-total"),
  shippingInput: document.getElementById("shipping-address-input"),
  checkoutBtn: document.getElementById("checkout-btn"),
  checkoutFeedback: document.getElementById("checkout-feedback"),
  authBtn: document.getElementById("auth-btn"),
  userBadge: document.getElementById("user-badge"),
  authModal: document.getElementById("auth-modal"),
  closeAuthBtn: document.getElementById("close-auth-btn"),
  authForm: document.getElementById("auth-form"),
  authTitle: document.getElementById("auth-title"),
  authEmail: document.getElementById("auth-email"),
  authPassword: document.getElementById("auth-password"),
  toggleAuthMode: document.getElementById("toggle-auth-mode"),
  signOutBtn: document.getElementById("sign-out-btn"),
  authFeedback: document.getElementById("auth-feedback"),
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCartToStorage() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.cart));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

function formatPrice(amountUsd) {
  const rates = typeof CURRENCY_RATES !== "undefined" ? CURRENCY_RATES : { USD: { symbol: "$", rate: 1 } };
  const cfg = rates[state.currency] || rates.USD || { symbol: "$", rate: 1 };
  const converted = (Number(amountUsd) || 0) * (Number(cfg.rate) || 1);
  return `${cfg.symbol}${converted.toLocaleString(undefined, {
    minimumFractionDigits: state.currency === "NGN" ? 0 : 2,
    maximumFractionDigits: state.currency === "NGN" ? 0 : 2,
  })}`;
}

function updateAuthUI() {
  if (!els.authBtn || !els.userBadge || !els.signOutBtn) return;
  if (state.user) {
    els.authBtn.textContent = "Account";
    els.userBadge.textContent = `Signed in: ${state.user.email}`;
    els.signOutBtn.classList.remove("hidden");
  } else {
    els.authBtn.textContent = "Sign In";
    els.userBadge.textContent = "Guest session";
    els.signOutBtn.classList.add("hidden");
  }
}

function renderProducts() {
  if (!els.grid) return;
  const query = state.search.trim().toLowerCase();
  const filtered = state.products.filter(
    (p) =>
      p.name.toLowerCase().includes(query) ||
      (p.description && p.description.toLowerCase().includes(query)) ||
      (p.vendor_id && String(p.vendor_id).toLowerCase().includes(query))
  );

  if (filtered.length === 0) {
    els.grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-12">No matching products found.</p>`;
    return;
  }

  els.grid.innerHTML = filtered
    .map(
      (product) => `
      <article class="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
        <img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}" loading="lazy" class="h-44 w-full object-cover bg-slate-100" />
        <div class="p-4 flex-1 flex flex-col justify-between gap-4">
          <div>
            <div class="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
              <span class="truncate">Seller: ${escapeHtml(product.vendor_id || "Verified")}</span>
              <span>${escapeHtml(product.category)}</span>
            </div>
            <h2 class="font-semibold text-base text-slate-900">${escapeHtml(product.name)}</h2>
            <p class="text-xs text-slate-600 mt-1 line-clamp-2">${escapeHtml(product.description || "")}</p>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-100">
            <span class="font-bold text-base text-slate-900">${formatPrice(product.price_usd)}</span>
            <button
              type="button"
              data-add-id="${escapeHtml(product.id)}"
              class="rounded-lg bg-indigo-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-indigo-700"
            >
              Add to Cart
            </button>
          </div>
        </div>
      </article>
    `
    )
    .join("");
}

function renderCart() {
  if (!els.cartCount || !els.cartItems || !els.cartTotal) return;
  const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  els.cartCount.textContent = totalQty;

  if (state.cart.length === 0) {
    els.cartItems.innerHTML = `<p class="text-sm text-slate-500 text-center py-6">Your cart is empty.</p>`;
    els.cartTotal.textContent = formatPrice(0);
    return;
  }

  els.cartItems.innerHTML = state.cart
    .map(
      (item) => `
      <div class="flex items-center justify-between gap-3 border border-slate-200 rounded-lg p-3">
        <div>
          <p class="text-sm font-semibold">${escapeHtml(item.name)}</p>
          <p class="text-xs text-slate-500">${formatPrice(item.price_usd)} &times; ${item.qty}</p>
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" data-dec-id="${escapeHtml(item.id)}" aria-label="Decrease quantity" class="px-2 py-0.5 rounded border text-sm">-</button>
          <button type="button" data-inc-id="${escapeHtml(item.id)}" aria-label="Increase quantity" class="px-2 py-0.5 rounded border text-sm">+</button>
        </div>
      </div>
    `
    )
    .join("");

  const subtotalUsd = state.cart.reduce((sum, item) => sum + item.price_usd * item.qty, 0);
  els.cartTotal.textContent = formatPrice(subtotalUsd);
}

function addToCart(productId) {
  const product = state.products.find((p) => String(p.id) === String(productId));
  if (!product) return;
  const existing = state.cart.find((i) => String(i.id) === String(productId));
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({ ...product, qty: 1 });
  }
  saveCartToStorage();
  renderCart();
}

function bindEvents() {
  els.searchInput?.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderProducts();
  });

  els.currencySelect?.addEventListener("change", (e) => {
    state.currency = e.target.value;
    renderProducts();
    renderCart();
  });

  els.grid?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-add-id]");
    if (btn) addToCart(btn.getAttribute("data-add-id"));
  });

  els.cartBtn?.addEventListener("click", () => {
    if (els.checkoutFeedback) els.checkoutFeedback.textContent = "";
    renderCart();
    els.cartModal?.classList.remove("hidden");
    els.cartModal?.classList.add("flex");
  });

  els.closeCartBtn?.addEventListener("click", () => {
    els.cartModal?.classList.add("hidden");
    els.cartModal?.classList.remove("flex");
  });

  els.cartItems?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-inc-id], [data-dec-id]");
    if (!btn) return;
    const incId = btn.getAttribute("data-inc-id");
    const decId = btn.getAttribute("data-dec-id");
    const targetId = incId || decId;
    if (!targetId) return;
    const item = state.cart.find((i) => String(i.id) === String(targetId));
    if (!item) return;
    if (incId) item.qty += 1;
    if (decId) item.qty -= 1;
    state.cart = state.cart.filter((i) => i.qty > 0);
    saveCartToStorage();
    renderCart();
  });

  els.checkoutBtn?.addEventListener("click", async () => {
    if (state.cart.length === 0) {
      if (els.checkoutFeedback) els.checkoutFeedback.textContent = "Add at least one item first.";
      return;
    }
    els.checkoutBtn.disabled = true;
    if (els.checkoutFeedback) els.checkoutFeedback.textContent = "Syncing cart and processing order...";
    try {
      const result = await API.checkoutAtomic(
        state.cart,
        state.currency,
        els.shippingInput ? els.shippingInput.value.trim() : ""
      );
      state.cart = [];
      saveCartToStorage();
      renderCart();
      const orderRef =
        typeof result === "object" && result !== null
          ? result.order_id || result.id || "submitted"
          : result || "submitted";
      if (els.checkoutFeedback) els.checkoutFeedback.textContent = `Order confirmed (${orderRef}).`;
    } catch (err) {
      if (els.checkoutFeedback) els.checkoutFeedback.textContent = err.message || "Checkout failed.";
    } finally {
      els.checkoutBtn.disabled = false;
    }
  });

  els.authBtn?.addEventListener("click", () => {
    if (els.authFeedback) els.authFeedback.textContent = "";
    els.authModal?.classList.remove("hidden");
    els.authModal?.classList.add("flex");
  });

  els.closeAuthBtn?.addEventListener("click", () => {
    els.authModal?.classList.add("hidden");
    els.authModal?.classList.remove("flex");
  });

  els.toggleAuthMode?.addEventListener("click", () => {
    state.isSignUp = !state.isSignUp;
    if (els.authTitle) {
      els.authTitle.textContent = state.isSignUp ? "Create SHOPORA Account" : "Sign In to SHOPORA";
    }
    els.toggleAuthMode.textContent = state.isSignUp
      ? "Already have an account? Sign in"
      : "Need an account? Sign up";
  });

  els.authForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (els.authFeedback) els.authFeedback.textContent = "Authenticating...";
    try {
      state.user = state.isSignUp
        ? await API.signUp(els.authEmail.value, els.authPassword.value)
        : await API.signIn(els.authEmail.value, els.authPassword.value);
      updateAuthUI();
      if (els.authFeedback) els.authFeedback.textContent = "Success!";
      setTimeout(() => {
        els.authModal?.classList.add("hidden");
        els.authModal?.classList.remove("flex");
      }, 500);
    } catch (err) {
      if (els.authFeedback) els.authFeedback.textContent = err.message || "Authentication failed.";
    }
  });

  els.signOutBtn?.addEventListener("click", async () => {
    await API.signOut();
    state.user = null;
    updateAuthUI();
    if (els.authFeedback) els.authFeedback.textContent = "Signed out.";
  });
}

async function init() {
  state.cart = loadCartFromStorage();
  bindEvents();
  renderCart();

  state.user = await API.getCurrentUser();
  updateAuthUI();

  const { items, live, reason } = await API.fetchProducts();
  state.products = items;
  if (els.statusBanner) {
    els.statusBanner.textContent = live
      ? `Connected to Mini-Schema (${items.length} active products)`
      : `Starter catalog active (${reason || "add active rows to Supabase products"})`;
  }

  renderProducts();
}

init();
