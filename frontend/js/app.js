/* global window, document, alert, FormData */

// =======================
// CONFIG
// =======================
const API_BASE = (window.API_BASE || "/api").replace(/\/$/, "");

// =======================
// GLOBAL STATE
// =======================
const state = {
  token: localStorage.getItem("fc_token") || "",
  user: JSON.parse(localStorage.getItem("fc_user") || "null"),
  buy: { product: null },
  notificationsOpen: false
};

// =======================
// HELPERS
// =======================
function $(sel) {
  return document.querySelector(sel);
}

function setText(id, text) {
  const el = $(id);
  if (el) el.textContent = text || "";
}

function show(el, on) {
  if (!el) return;
  el.classList.toggle("hidden", !on);
}

function fmtMoney(v) {
  const n = Number(v || 0);
  return `₹ ${n.toFixed(0)}`;
}

function formatDate(d) {
  return new Date(d).toLocaleDateString() + " " + new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// =======================
// API WRAPPER
// =======================
async function api(path, { method = "GET", body, isForm = false } = {}) {
  const headers = {};

  if (!isForm) headers["Content-Type"] = "application/json";
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = (data && data.message) || `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data;
}

// =======================
// SESSION
// =======================
function persistSession() {
  localStorage.setItem("fc_token", state.token || "");
  localStorage.setItem("fc_user", JSON.stringify(state.user || null));
}

function clearSession() {
  state.token = "";
  state.user = null;
  state.notificationsOpen = false;
  persistSession();
}

// =======================
// UI STATE
// =======================
function currentRole() {
  return (state.user && state.user.role) || "";
}

function setSessionLabel() {
  if (!state.user) {
    setText("#sessionUser", "Not signed in");
    return;
  }
  const base = `${state.user.name} (${state.user.role})`;
  const extra = state.user.shopName ? ` • ${state.user.shopName}` : "";
  setText("#sessionUser", base + extra);
}

function updateRoleUI() {
  const role = currentRole();
  const isAuthed = Boolean(state.token && state.user);

  show($("#authView"), !isAuthed);
  show($("#logoutBtn"), isAuthed);

  for (const el of document.querySelectorAll(".only-farmer"))
    show(el, role === "farmer");

  for (const el of document.querySelectorAll(".only-customer"))
    show(el, role === "customer");

  for (const el of document.querySelectorAll(".only-admin"))
    show(el, role === "admin");
}

function syncAuthFormVisibility() {
  const role = $("#roleSelect").value;
  const mode = $("#modeSelect").value;
  const isRegister = mode === "register";

  show($("#registerFields"), isRegister);
  show($("#loginFields"), !isRegister);

  const farmerField = document.querySelector(".only-farmer-field");
  show(farmerField, isRegister && role === "farmer");

  show($("#adminNameWrap"), !isRegister && role === "admin");
  show($("#phoneWrap"), !isRegister && role !== "admin");

  const btn = $("#authSubmitBtn");
  if (btn) btn.textContent = isRegister ? "Register" : "Login";
}

function setView(viewId) {
  for (const view of document.querySelectorAll(".view")) {
    view.classList.add("hidden");
  }
  const target = $(`#${viewId}`);
  if (target) show(target, true);

  for (const btn of document.querySelectorAll(".nav-btn")) {
    btn.classList.toggle("active", btn.dataset.view === viewId);
  }
  
  // Auto-load data for the view
  if (viewId === "marketplaceView") loadMarketplace();
  if (viewId === "farmerView") loadFarmerData();
  if (viewId === "customerView") loadCustomerData();
  if (viewId === "complaintsView") loadComplaintsData();
  if (viewId === "leaderboardView") loadLeaderboard();
  if (viewId === "schemesView") loadSchemes();
  if (viewId === "adminView") loadAdminData();
}

// =======================
// AUTH
// =======================
async function handleAuthSubmit(e) {
  e.preventDefault();
  const role = $("#roleSelect").value;
  const mode = $("#modeSelect").value;
  setText("#authError", "");

  try {
    let data;
    if (mode === "register") {
      const body = {
        role,
        name: $("#regName").value.trim(),
        shopName: role === "farmer" ? $("#regShopName").value.trim() : undefined,
        phone: $("#regPhone").value.trim(),
        address: $("#regAddress").value.trim(),
        password: $("#regPassword").value
      };
      data = await api("/auth/register", { method: "POST", body });
    } else {
      const body = role === "admin"
        ? { role, name: $("#adminName").value.trim() || "admin", password: $("#loginPassword").value }
        : { role, phone: $("#loginPhone").value.trim(), password: $("#loginPassword").value };
      data = await api("/auth/login", { method: "POST", body });
    }

    state.token = data.token;
    state.user = data.user;
    persistSession();
    setSessionLabel();
    updateRoleUI();
    setView("marketplaceView");
  } catch (err) {
    setText("#authError", err.message);
  }
}

function handleLogout() {
  clearSession();
  setSessionLabel();
  updateRoleUI();
  setView("authView");
  const form = $("#authForm");
  if (form) form.reset();
  syncAuthFormVisibility();
  setText("#authError", "");
}

// =======================
// MARKETPLACE
// =======================
async function loadMarketplace() {
  const list = $("#marketplaceList");
  if (!list) return;
  list.innerHTML = "Loading...";

  try {
    const q = $("#searchInput")?.value || "";
    const min = $("#minPriceInput")?.value || "";
    const max = $("#maxPriceInput")?.value || "";
    
    const data = await api(`/products/grouped?q=${encodeURIComponent(q)}&minPrice=${min}&maxPrice=${max}`);
    const grouped = data.grouped || {};
    const shops = Object.keys(grouped);

    if (!shops.length) {
      list.innerHTML = "<p class='muted'>No products found.</p>";
      return;
    }

    list.innerHTML = shops.map(shop => `
      <div class="shop">
        <div class="shop-title">${shop}</div>
        <div class="products">
          ${grouped[shop].map(p => `
            <div class="product">
              ${p.imageUrl ? `<img src="${p.imageUrl}" alt="${p.name}">` : `<div class="no-image">No Image</div>`}
              <div class="product-title">${p.name}</div>
              <div class="product-meta">
                <span>${fmtMoney(p.price)}</span>
                <span>Stock: ${p.quantity}</span>
              </div>
              <button class="btn btn-primary btn-sm" ${currentRole() !== 'customer' || p.quantity <= 0 ? 'disabled' : ''} data-buy="${p._id}">
                ${p.quantity > 0 ? 'Buy Now' : 'Out of Stock'}
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');

    list.querySelectorAll("[data-buy]").forEach(btn => {
      btn.addEventListener("click", () => openBuyModal(btn.dataset.buy));
    });
  } catch (err) {
    list.innerHTML = `<p class='error'>${err.message}</p>`;
  }
}

// =======================
// FARMER DASHBOARD
// =======================
async function handleAddProduct(e) {
  e.preventDefault();
  setText("#addProdError", "");
  setText("#addProdSuccess", "");

  const name = $("#prodName").value.trim();
  const quantity = $("#prodQty").value;
  const price = $("#prodPrice").value;
  const imageFile = $("#prodImage").files[0];

  if (!name || !quantity || !price) {
    setText("#addProdError", "Name, Quantity and Price are required");
    return;
  }

  const formData = new FormData();
  formData.append("name", name);
  formData.append("quantity", quantity);
  formData.append("price", price);
  if (imageFile) formData.append("image", imageFile);

  try {
    await api("/products", { method: "POST", body: formData, isForm: true });
    setText("#addProdSuccess", "Product added successfully!");
    $("#addProductForm").reset();
    loadFarmerData();
  } catch (err) {
    setText("#addProdError", err.message);
  }
}

async function loadFarmerData() {
  const list = $("#myProductsList");
  if (!list) return;
  list.innerHTML = "Loading...";

  try {
    const data = await api("/products/mine");
    const items = data.items || [];

    if (!items.length) {
      list.innerHTML = "<p class='muted'>You haven't added any products yet.</p>";
    } else {
      list.innerHTML = items.map(p => `
        <div class="card row" style="margin-bottom:8px">
          <div class="row" style="gap:16px">
            <div style="font-weight:800">${p.name}</div>
            <div class="pill">${fmtMoney(p.price)}</div>
            <div class="muted">Qty: ${p.quantity}</div>
          </div>
          <button class="btn btn-ghost btn-sm" data-delete-prod="${p._id}">Delete</button>
        </div>
      `).join('');

      list.querySelectorAll("[data-delete-prod]").forEach(btn => {
        btn.addEventListener("click", async () => {
          if (confirm("Delete this product?")) {
            await api(`/products/${btn.dataset.deleteProd}`, { method: "DELETE" });
            loadFarmerData();
          }
        });
      });
    }

    // Load assigned complaints
    const complaintsList = $("#assignedComplaintsList");
    if (complaintsList) {
      const cData = await api("/complaints/assigned");
      const cItems = cData.items || [];
      complaintsList.innerHTML = cItems.length ? cItems.map(c => `
        <div class="card stack" style="margin-bottom:8px">
          <div class="row">
            <div class="pill">${c.status}</div>
            <div class="muted">${formatDate(c.createdAt)}</div>
          </div>
          <p>${c.message}</p>
          ${c.status === 'Open' ? `<button class="btn btn-primary btn-sm" data-resolve-complaint="${c._id}">Resolve</button>` : ''}
        </div>
      `).join('') : "<p class='muted'>No assigned complaints.</p>";
      
      complaintsList.querySelectorAll("[data-resolve-complaint]").forEach(btn => {
        btn.addEventListener("click", async () => {
          await api(`/complaints/${btn.dataset.resolveComplaint}/resolve`, { method: "POST" });
          loadFarmerData();
        });
      });
    }
  } catch (err) {
    list.innerHTML = `<p class='error'>${err.message}</p>`;
  }
}

// =======================
// CUSTOMER DASHBOARD
// =======================
async function loadCustomerData() {
  const list = $("#myOrdersList");
  if (!list) return;
  list.innerHTML = "Loading...";

  try {
    const data = await api("/orders/mine");
    const items = data.items || [];

    if (!items.length) {
      list.innerHTML = "<p class='muted'>You haven't placed any orders yet.</p>";
      return;
    }

    list.innerHTML = items.map(o => `
      <div class="card stack" style="margin-bottom:12px">
        <div class="row">
          <div style="font-weight:800">Order #${o._id.slice(-6).toUpperCase()}</div>
          <div class="pill ${o.status.toLowerCase()}">${o.status}</div>
        </div>
        <div class="muted">${formatDate(o.createdAt)}</div>
        <div class="stack" style="gap:4px">
          ${o.items.map(i => `
            <div class="row">
              <span>${i.productName} (x${i.quantity})</span>
              <span>${fmtMoney(i.totalPrice)}</span>
            </div>
            <div class="muted" style="font-size:11px">Shop: ${i.shopName}</div>
          `).join('')}
        </div>
      </div>
    `).join('');
  } catch (err) {
    list.innerHTML = `<p class='error'>${err.message}</p>`;
  }
}

// =======================
// BUY MODAL
// =======================
async function openBuyModal(productId) {
  try {
    const data = await api("/products?q=&page=1&limit=100");
    const p = (data.items || []).find(x => x._id === productId);
    if (!p) return;
    state.buy.product = p;

    setText("#buyTitle", `Buy: ${p.name}`);
    setText("#buyMeta", `Price: ${fmtMoney(p.price)} | Shop: ${p.shopName} | Available: ${p.quantity}`);
    $("#buyQty").value = 1;
    $("#buyQty").max = p.quantity;
    setText("#buyTotal", fmtMoney(p.price));
    setText("#buyError", "");
    setText("#buySuccess", "");
    $("#buyModal").classList.remove("hidden");
  } catch (err) {
    alert(err.message);
  }
}

async function confirmBuy() {
  const p = state.buy.product;
  const qty = Number($("#buyQty").value);
  setText("#buyError", "");
  setText("#buySuccess", "");

  if (!p || qty <= 0 || qty > p.quantity) {
    setText("#buyError", "Invalid quantity");
    return;
  }

  try {
    await api("/orders", { method: "POST", body: { productId: p._id, quantity: qty } });
    setText("#buySuccess", "Order placed!");
    setTimeout(() => {
      $("#buyModal").classList.add("hidden");
      loadMarketplace();
      if (currentRole() === 'customer') loadCustomerData();
    }, 1200);
  } catch (err) {
    setText("#buyError", err.message);
  }
}

// =======================
// COMPLAINTS
// =======================
async function handleComplaintSubmit(e) {
  e.preventDefault();
  setText("#complaintError", "");
  setText("#complaintSuccess", "");

  const orderId = $("#complaintOrderSelect").value;
  const message = $("#complaintMessage").value.trim();

  if (!message) {
    setText("#complaintError", "Message is required");
    return;
  }

  try {
    await api("/complaints", { method: "POST", body: { orderId: orderId || undefined, message } });
    setText("#complaintSuccess", "Complaint raised.");
    $("#complaintForm").reset();
    loadComplaintsData();
  } catch (err) {
    setText("#complaintError", err.message);
  }
}

async function loadComplaintsData() {
  const list = $("#myComplaintsList");
  if (!list) return;
  list.innerHTML = "Loading...";

  try {
    const data = await api("/complaints/mine");
    const items = data.items || [];
    list.innerHTML = items.length ? items.map(c => `
      <div class="card stack" style="margin-bottom:8px">
        <div class="row">
          <div class="pill">${c.status}</div>
          <div class="muted">${formatDate(c.createdAt)}</div>
        </div>
        <p>${c.message}</p>
      </div>
    `).join('') : "<p class='muted'>No complaints found.</p>";

    // Populate order dropdown
    const orderSelect = $("#complaintOrderSelect");
    if (orderSelect && currentRole() === 'customer') {
      const oData = await api("/orders/mine");
      const oItems = oData.items || [];
      orderSelect.innerHTML = '<option value="">None</option>' + oItems.map(o => `
        <option value="${o._id}">Order #${o._id.slice(-6).toUpperCase()}</option>
      `).join('');
    }
  } catch (err) {
    list.innerHTML = `<p class='error'>${err.message}</p>`;
  }
}

// =======================
// LEADERBOARD
// =======================
async function loadLeaderboard() {
  const list = $("#leaderboardList");
  if (!list) return;
  list.innerHTML = "Loading...";

  try {
    const metric = $("#leaderMetric").value;
    const data = await api(`/leaderboard?metric=${metric}`);
    const items = data.leaderboard || [];

    list.innerHTML = items.length ? `
      <table style="width:100%; border-collapse: collapse;">
        <thead>
          <tr style="text-align:left; border-bottom: 1px solid var(--border);">
            <th style="padding:8px">Rank</th>
            <th style="padding:8px">Farmer</th>
            <th style="padding:8px">Shop</th>
            <th style="padding:8px">${metric === 'revenue' ? 'Revenue' : 'Sold'}</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((it, idx) => `
            <tr style="border-bottom: 1px solid var(--border);">
              <td style="padding:8px">#${idx + 1}</td>
              <td style="padding:8px">${it.name}</td>
              <td style="padding:8px">${it.shopName}</td>
              <td style="padding:8px">${metric === 'revenue' ? fmtMoney(it.revenue) : it.sold}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : "<p class='muted'>No data yet.</p>";
  } catch (err) {
    list.innerHTML = `<p class='error'>${err.message}</p>`;
  }
}

// =======================
// SCHEMES
// =======================
async function loadSchemes() {
  const list = $("#schemesList");
  if (!list) return;
  list.innerHTML = "Loading...";

  try {
    const data = await api("/schemes");
    const items = data.items || [];
    list.innerHTML = items.length ? items.map(s => `
      <div class="card stack" style="margin-bottom:12px">
        <div style="font-weight:800; font-size:18px">${s.title}</div>
        <p>${s.description}</p>
        <div class="muted">Posted on: ${formatDate(s.createdAt)}</div>
      </div>
    `).join('') : "<p class='muted'>No active schemes.</p>";
  } catch (err) {
    list.innerHTML = `<p class='error'>${err.message}</p>`;
  }
}

// =======================
// ADMIN DASHBOARD
// =======================
async function loadAdminData() {
  const usersList = $("#adminUsersList");
  const complaintsList = $("#adminComplaintsList");
  if (!usersList || !complaintsList) return;

  usersList.innerHTML = "Loading...";
  complaintsList.innerHTML = "Loading...";

  try {
    const [uData, cData] = await Promise.all([api("/admin/users"), api("/admin/complaints")]);
    const users = uData.users || [];
    const complaints = cData.complaints || [];

    usersList.innerHTML = users.length ? users.map(u => `
      <div class="card row" style="margin-bottom:8px">
        <div>
          <div style="font-weight:800">${u.name} (${u.role})</div>
          <div class="muted">${u.phone}</div>
        </div>
        ${u.role === 'farmer' ? `<button class="btn btn-sm ${u.storeBlocked ? 'btn-primary' : 'btn-ghost'}" data-toggle-block="${u._id}" data-blocked="${u.storeBlocked}">
          ${u.storeBlocked ? 'Unblock' : 'Block'}
        </button>` : ''}
      </div>
    `).join('') : "<p class='muted'>No users found.</p>";

    complaintsList.innerHTML = complaints.length ? complaints.map(c => `
      <div class="card stack" style="margin-bottom:8px">
        <div class="row">
          <div class="pill">${c.status}</div>
          <div class="muted">By: ${c.customer?.name}</div>
        </div>
        <p>${c.message}</p>
      </div>
    `).join('') : "<p class='muted'>No complaints found.</p>";

    usersList.querySelectorAll("[data-toggle-block]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const isBlocked = btn.dataset.blocked === 'true';
        await api(`/admin/users/${btn.dataset.toggleBlock}/${isBlocked ? 'unblock' : 'block'}`, { method: "POST" });
        loadAdminData();
      });
    });
  } catch (err) {
    usersList.innerHTML = `<p class='error'>${err.message}</p>`;
  }
}

// =======================
// NAV ROUTING
// =======================
function handleNavClick(e) {
  const btn = e.currentTarget;
  const viewId = btn.dataset.view;
  if (viewId) setView(viewId);
}

// =======================
// INIT
// =======================
function init() {
  // Global events
  $("#authForm").addEventListener("submit", handleAuthSubmit);
  $("#logoutBtn").addEventListener("click", handleLogout);
  document.querySelectorAll(".nav-btn").forEach(btn => btn.addEventListener("click", handleNavClick));
  
  // Market events
  $("#searchBtn").addEventListener("click", loadMarketplace);
  $("#confirmBuyBtn").addEventListener("click", confirmBuy);
  $("#closeBuyModalBtn").addEventListener("click", () => $("#buyModal").classList.add("hidden"));
  $("#buyQty").addEventListener("input", () => {
    const p = state.buy.product;
    if (p) setText("#buyTotal", fmtMoney(p.price * Number($("#buyQty").value || 0)));
  });

  // Dashboard events
  $("#addProductForm")?.addEventListener("submit", handleAddProduct);
  $("#complaintForm")?.addEventListener("submit", handleComplaintSubmit);
  $("#refreshComplaintsBtn")?.addEventListener("click", loadComplaintsData);
  $("#refreshLeaderboardBtn")?.addEventListener("click", loadLeaderboard);
  $("#refreshSchemesBtn")?.addEventListener("click", loadSchemes);
  $("#refreshAdminBtn")?.addEventListener("click", loadAdminData);
  $("#leaderMetric")?.addEventListener("change", loadLeaderboard);

  // Sync initial state
  $("#roleSelect").addEventListener("change", syncAuthFormVisibility);
  $("#modeSelect").addEventListener("change", syncAuthFormVisibility);
  syncAuthFormVisibility();
  setSessionLabel();
  updateRoleUI();

  if (state.user) {
    setView("marketplaceView");
  } else {
    setView("authView");
  }
}

document.addEventListener("DOMContentLoaded", init);