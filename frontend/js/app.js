/* global window, document */

const API_BASE = "http://localhost:5000/api";

const state = {
  token: localStorage.getItem("fc_token") || "",
  user: JSON.parse(localStorage.getItem("fc_user") || "null"),
  buy: { product: null },
  notificationsOpen: false
};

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

function currentRole() {
  return (state.user && state.user.role) || "";
}

function updateRoleUI() {
  const role = currentRole();
  const isAuthed = Boolean(state.token && state.user);

  show($("#authView"), !isAuthed);
  const canUseNotifications = isAuthed && role !== "admin";
  show($("#notifToggleBtn"), canUseNotifications);
  show($("#notificationsDock"), canUseNotifications && state.notificationsOpen);

  for (const el of document.querySelectorAll(".only-farmer")) show(el, role === "farmer");
  for (const el of document.querySelectorAll(".only-customer")) show(el, role === "customer");
  for (const el of document.querySelectorAll(".only-admin")) show(el, role === "admin");

  for (const el of document.querySelectorAll(".only-farmer-field")) show(el, $("#roleSelect").value === "farmer");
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

function setView(viewId) {
  for (const view of document.querySelectorAll(".view")) view.classList.add("hidden");
  show($(`#${viewId}`), true);
}

function wireNav() {
  for (const btn of document.querySelectorAll(".nav-btn")) {
    btn.addEventListener("click", async () => {
      const view = btn.dataset.view;
      setView(view);
      await refreshActiveView(view);
    });
  }
}

async function refreshActiveView(view) {
  if (view === "marketplaceView") await loadMarketplace();
  if (view === "farmerView") await loadFarmer();
  if (view === "customerView") await loadCustomer();
  if (view === "complaintsView") await loadComplaints();
  if (view === "leaderboardView") await loadLeaderboard();
  if (view === "schemesView") await loadSchemes();
  if (view === "adminView") await loadAdmin();
}

function authModeUI() {
  const role = $("#roleSelect").value;
  const mode = $("#modeSelect").value;

  show($("#registerFields"), mode === "register" && role !== "admin");
  show($("#loginFields"), mode === "login");
  show($("#adminNameWrap"), role === "admin" && mode === "login");
  show($("#phoneWrap"), role !== "admin" && mode === "login");

  $("#authSubmitBtn").textContent = mode === "register" ? "Register" : "Login";
  setText("#authError", "");
  updateRoleUI();
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  setText("#authError", "");

  const role = $("#roleSelect").value;
  const mode = $("#modeSelect").value;

  try {
    if (mode === "register") {
      const body = {
        role,
        name: $("#regName").value.trim(),
        shopName: role === "farmer" ? $("#regShopName").value.trim() : undefined,
        phone: $("#regPhone").value.trim(),
        address: $("#regAddress").value.trim(),
        password: $("#regPassword").value
      };
      const data = await api("/auth/register", { method: "POST", body });
      state.token = data.token;
      state.user = data.user;
    } else {
      const body =
        role === "admin"
          ? { role, name: $("#adminName").value.trim() || "admin", password: $("#loginPassword").value }
          : { role, phone: $("#loginPhone").value.trim(), password: $("#loginPassword").value };
      const data = await api("/auth/login", { method: "POST", body });
      state.token = data.token;
      state.user = data.user;
    }

    persistSession();
    setSessionLabel();
    updateRoleUI();
    setView("marketplaceView");
    await loadMarketplace();
    await refreshNotifications();
  } catch (err) {
    setText("#authError", err.message);
  }
}

async function restoreSession() {
  if (!state.token) return;
  try {
    const me = await api("/users/me");
    state.user = me;
    persistSession();
  } catch {
    clearSession();
  }
}

function productCard(p) {
  const img = p.imageUrl ? `<img src="${p.imageUrl}" alt="${p.name}" />` : `<img alt="${p.name}" />`;
  const buyBtn =
    currentRole() === "customer"
      ? `<button class="btn btn-primary btn-sm" data-buy="${p._id}">Buy</button>`
      : `<button class="btn btn-ghost btn-sm" disabled title="Login as customer to buy">Buy</button>`;

  return `
    <div class="product">
      ${img}
      <div class="product-title">${p.name}</div>
      <div class="product-meta">
        <div>${fmtMoney(p.price)}</div>
        <div>Qty: ${p.quantity}</div>
      </div>
      <div class="row">
        <div class="muted" style="font-size:12px;">${p.shopName}</div>
        ${buyBtn}
      </div>
    </div>
  `;
}

async function loadMarketplace() {
  const list = $("#marketplaceList");
  if (!list) return;
  list.innerHTML = `<div class="muted">Loading...</div>`;

  const q = $("#searchInput").value.trim();
  const minPrice = $("#minPriceInput").value;
  const maxPrice = $("#maxPriceInput").value;

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (minPrice) params.set("minPrice", minPrice);
  if (maxPrice) params.set("maxPrice", maxPrice);

  const data = await api(`/products/grouped?${params.toString()}`);

  const shops = Object.keys(data.grouped || {});
  if (shops.length === 0) {
    list.innerHTML = `<div class="muted">No products found.</div>`;
    return;
  }

  list.innerHTML = shops
    .map((shopName) => {
      const productsHtml = (data.grouped[shopName] || []).map(productCard).join("");
      return `
        <div class="shop">
          <div class="shop-title">
            <div>${shopName}</div>
            <div class="muted" style="font-size:12px;">${(data.grouped[shopName] || []).length} items</div>
          </div>
          <div class="products">${productsHtml}</div>
        </div>
      `;
    })
    .join("");

  for (const btn of document.querySelectorAll("[data-buy]")) {
    btn.addEventListener("click", () => openBuyModal(btn.dataset.buy));
  }
}

async function openBuyModal(productId) {
  setText("#buyError", "");
  setText("#buySuccess", "");

  const data = await api(`/products?q=&page=1&limit=50`);
  const p = (data.items || []).find((x) => x._id === productId);
  if (!p) return;

  state.buy.product = p;
  setText("#buyTitle", `Buy: ${p.name}`);
  setText("#buyMeta", `${p.shopName} • ${fmtMoney(p.price)} • Available: ${p.quantity}`);
  $("#buyQty").value = 1;
  setText("#buyTotal", fmtMoney(p.price));
  show($("#buyModal"), true);
}

function closeBuyModal() {
  state.buy.product = null;
  show($("#buyModal"), false);
}

async function confirmBuy() {
  setText("#buyError", "");
  setText("#buySuccess", "");

  const p = state.buy.product;
  if (!p) return;
  const qty = Number($("#buyQty").value || 0);
  if (!qty || qty <= 0) {
    setText("#buyError", "Enter a valid quantity");
    return;
  }

  try {
    await api("/orders", { method: "POST", body: { productId: p._id, quantity: qty } });
    setText("#buySuccess", "Order placed!");
    await loadMarketplace();
    await loadCustomer();
    await refreshNotifications();
  } catch (e) {
    setText("#buyError", e.message);
  }
}

async function loadFarmer() {
  setText("#addProdError", "");
  setText("#addProdSuccess", "");
  const list = $("#myProductsList");
  list.innerHTML = `<div class="muted">Loading...</div>`;
  setText("#farmerShopPill", state.user && state.user.shopName ? `Shop: ${state.user.shopName}` : "");

  const data = await api("/products/mine");
  const items = data.items || [];
  if (!items.length) {
    list.innerHTML = `<div class="muted">No products yet.</div>`;
    return;
  }
  list.innerHTML = items
    .map(
      (p) => `
      <div class="product">
        ${p.imageUrl ? `<img src="${p.imageUrl}" alt="${p.name}" />` : `<img alt="${p.name}" />`}
        <div class="product-title">${p.name}</div>
        <div class="product-meta"><div>${fmtMoney(p.price)}</div><div>Qty: ${p.quantity}</div></div>
        <div class="row-right">
          <button class="btn btn-ghost btn-sm" data-delete-product="${p._id}">Delete</button>
        </div>
      </div>
    `
    )
    .join("");

  for (const btn of document.querySelectorAll("[data-delete-product]")) {
    btn.addEventListener("click", async () => {
      const ok = window.confirm("Delete this product?");
      if (!ok) return;

      setText("#addProdError", "");
      setText("#addProdSuccess", "");
      try {
        await api(`/products/${btn.dataset.deleteProduct}`, { method: "DELETE" });
        setText("#addProdSuccess", "Product deleted.");
        await loadFarmer();
        await loadMarketplace();
      } catch (err) {
        setText("#addProdError", err.message);
      }
    });
  }
}

async function handleAddProduct(e) {
  e.preventDefault();
  setText("#addProdError", "");
  setText("#addProdSuccess", "");

  const fd = new FormData();
  fd.append("name", $("#prodName").value.trim());
  fd.append("quantity", $("#prodQty").value);
  fd.append("price", $("#prodPrice").value);
  const file = $("#prodImage").files && $("#prodImage").files[0];
  if (file) fd.append("image", file);

  try {
    await api("/products", { method: "POST", body: fd, isForm: true });
    setText("#addProdSuccess", "Product added.");
    $("#addProductForm").reset();
    await loadFarmer();
    await loadMarketplace();
  } catch (err) {
    setText("#addProdError", err.message);
  }
}

function orderCard(o) {
  const item = (o.items || [])[0];
  const idShort = String(o._id).slice(-6);
  return `
    <div class="shop">
      <div class="shop-title">
        <div>Order #${idShort}</div>
        <div class="pill">${o.status}</div>
      </div>
      <div class="muted" style="font-size:12px;margin-top:8px;">
        ${item ? `${item.productName} • ${item.quantity} × ${fmtMoney(item.unitPrice)} = ${fmtMoney(item.totalPrice)}` : ""}
      </div>
      <div class="muted" style="font-size:12px;margin-top:6px;">Shop: ${item ? item.shopName : ""}</div>
    </div>
  `;
}

function farmerOrderCard(o) {
  const item = (o.items || [])[0];
  const idShort = String(o._id).slice(-6);
  const canDeliver = o.status !== "Delivered";
  return `
    <div class="shop">
      <div class="shop-title">
        <div>Order #${idShort}</div>
        <div class="row-right">
          <div class="pill">${o.status}</div>
          ${
            canDeliver
              ? `<button class="btn btn-primary btn-sm" data-deliver="${o._id}">Mark Delivered</button>`
              : ""
          }
        </div>
      </div>
      <div class="muted" style="font-size:12px;margin-top:8px;">
        ${item ? `${item.productName} • ${item.quantity} × ${fmtMoney(item.unitPrice)} = ${fmtMoney(item.totalPrice)}` : ""}
      </div>
      <div class="muted" style="font-size:12px;margin-top:6px;">
        Customer: ${o.customerSnapshot?.name || ""} • ${o.customerSnapshot?.phone || ""} • ${o.customerSnapshot?.address || ""}
      </div>
    </div>
  `;
}

async function loadCustomer() {
  const list = $("#myOrdersList");
  if (!list) return;
  list.innerHTML = `<div class="muted">Loading...</div>`;

  if (currentRole() === "customer") {
    const data = await api("/orders/mine");
    const items = data.items || [];
    list.innerHTML = items.length ? items.map(orderCard).join("") : `<div class="muted">No orders yet.</div>`;
  } else if (currentRole() === "farmer") {
    const data = await api("/orders/for-farmer");
    const items = data.items || [];
    list.innerHTML = items.length ? items.map(farmerOrderCard).join("") : `<div class="muted">No orders yet.</div>`;

    for (const btn of document.querySelectorAll("[data-deliver]")) {
      btn.addEventListener("click", async () => {
        await api(`/orders/${btn.dataset.deliver}/delivered`, { method: "POST" });
        await loadCustomer();
        await loadLeaderboard();
        await refreshNotifications();
      });
    }
  } else {
    list.innerHTML = `<div class="muted">Login to see orders.</div>`;
  }
}

function complaintCard(c, { showActions } = {}) {
  const idShort = String(c._id).slice(-6);
  const msgs = (c.messages || [])
    .slice(-3)
    .map((m) => `<div class="muted" style="font-size:12px;">• ${m.message}</div>`)
    .join("");

  const farmerActions =
    showActions && currentRole() === "farmer"
      ? `<div class="row-right">
          <button class="btn btn-ghost btn-sm" data-reply="${c._id}">Reply</button>
          <button class="btn btn-primary btn-sm" data-resolve="${c._id}">Mark Resolved</button>
        </div>`
      : "";

  const customerConfirm =
    showActions && currentRole() === "customer" && c.status === "ResolvedByFarmer"
      ? `<div class="row-right">
          <button class="btn btn-primary btn-sm" data-confirm="${c._id}" data-val="yes">Yes, Resolved</button>
          <button class="btn btn-ghost btn-sm" data-confirm="${c._id}" data-val="no">No</button>
        </div>`
      : "";

  return `
    <div class="shop">
      <div class="shop-title">
        <div>Complaint #${idShort}</div>
        <div class="row-right">
          <div class="pill">${c.status}</div>
          ${farmerActions}
          ${customerConfirm}
        </div>
      </div>
      <div class="muted" style="font-size:12px;margin-top:8px;">Order: ${c.order ? String(c.order).slice(-6) : "None"}</div>
      <div style="margin-top:8px;">${msgs || `<div class="muted" style="font-size:12px;">No messages.</div>`}</div>
    </div>
  `;
}

async function loadComplaints() {
  setText("#complaintError", "");
  setText("#complaintSuccess", "");
  const myList = $("#myComplaintsList");
  const assignedList = $("#assignedComplaintsList");
  myList.innerHTML = `<div class="muted">Loading...</div>`;
  if (assignedList) assignedList.innerHTML = "";

  if (!state.user) {
    myList.innerHTML = `<div class="muted">Login to use complaints.</div>`;
    return;
  }

  const [mine, orders] =
    currentRole() === "customer"
      ? await Promise.all([api("/complaints/mine"), api("/orders/mine")])
      : await Promise.all([api("/complaints/mine"), api("/orders/for-farmer")]);

  const orderSelect = $("#complaintOrderSelect");
  orderSelect.innerHTML = `<option value="">None</option>` +
    (orders.items || [])
      .slice(0, 50)
      .map((o) => `<option value="${o._id}">#${String(o._id).slice(-6)} (${o.status})</option>`)
      .join("");

  const myItems = mine.items || [];
  myList.innerHTML = myItems.length ? myItems.map((c) => complaintCard(c, { showActions: true })).join("") : `<div class="muted">No complaints.</div>`;

  if (currentRole() === "farmer") {
    const assigned = await api("/complaints/assigned");
    const assignedItems = assigned.items || [];
    assignedList.innerHTML = assignedItems.length
      ? assignedItems.map((c) => complaintCard(c, { showActions: true })).join("")
      : `<div class="muted">No assigned complaints.</div>`;
  }

  for (const btn of document.querySelectorAll("[data-reply]")) {
    btn.addEventListener("click", async () => {
      const msg = window.prompt("Reply message");
      if (!msg) return;
      await api(`/complaints/${btn.dataset.reply}/messages`, { method: "POST", body: { message: msg } });
      await loadComplaints();
      await refreshNotifications();
    });
  }
  for (const btn of document.querySelectorAll("[data-resolve]")) {
    btn.addEventListener("click", async () => {
      await api(`/complaints/${btn.dataset.resolve}/farmer-resolve`, { method: "POST" });
      await loadComplaints();
      await refreshNotifications();
    });
  }
  for (const btn of document.querySelectorAll("[data-confirm]")) {
    btn.addEventListener("click", async () => {
      const resolved = btn.dataset.val === "yes";
      await api(`/complaints/${btn.dataset.confirm}/customer-confirm`, { method: "POST", body: { resolved } });
      await loadComplaints();
      await refreshNotifications();
    });
  }
}

async function handleCreateComplaint(e) {
  e.preventDefault();
  setText("#complaintError", "");
  setText("#complaintSuccess", "");
  try {
    const body = {
      orderId: $("#complaintOrderSelect").value || undefined,
      message: $("#complaintMessage").value.trim()
    };
    await api("/complaints", { method: "POST", body });
    $("#complaintForm").reset();
    setText("#complaintSuccess", "Complaint submitted.");
    await loadComplaints();
    await refreshNotifications();
  } catch (err) {
    setText("#complaintError", err.message);
  }
}

async function loadLeaderboard() {
  const list = $("#leaderboardList");
  if (!list) return;
  list.innerHTML = `<div class="muted">Loading...</div>`;
  const metric = $("#leaderMetric").value || "revenue";
  const data = await api(`/leaderboard?metric=${encodeURIComponent(metric)}`);
  const items = data.items || [];
  if (!items.length) {
    list.innerHTML = `<div class="muted">No delivered orders yet. Leaderboard will appear after farmers mark orders delivered.</div>`;
    return;
  }
  list.innerHTML = items
    .map(
      (r) => `
      <div class="shop">
        <div class="shop-title">
          <div>#${r.rank} • ${r.shopName}</div>
          <div class="pill">${metric === "sold" ? `${r.totalSold} sold` : fmtMoney(r.totalRevenue)}</div>
        </div>
        <div class="muted" style="font-size:12px;margin-top:8px;">Sold: ${r.totalSold} • Revenue: ${fmtMoney(
        r.totalRevenue
      )}</div>
      </div>
    `
    )
    .join("");
}

async function loadSchemes() {
  const list = $("#schemesList");
  if (!list) return;
  list.innerHTML = `<div class="muted">Loading...</div>`;
  const data = await api("/schemes");
  const items = data.items || [];
  list.innerHTML = items
    .map(
      (s) => `
      <div class="shop">
        <div class="shop-title">
          <div>${s.title || s.name || "Scheme"}</div>
          <div class="pill">${data.source}</div>
        </div>
        <div class="muted" style="font-size:12px;margin-top:8px;">${s.description || s.desc || ""}</div>
        ${s.link ? `<div style="margin-top:8px;"><a href="${s.link}" target="_blank" rel="noreferrer">Open</a></div>` : ""}
      </div>
    `
    )
    .join("");
}

async function loadAdmin() {
  const usersList = $("#adminUsersList");
  const complaintsList = $("#adminComplaintsList");
  usersList.innerHTML = `<div class="muted">Loading...</div>`;
  complaintsList.innerHTML = `<div class="muted">Loading...</div>`;

  const [users, complaints] = await Promise.all([api("/admin/users"), api("/admin/complaints")]);
  usersList.innerHTML = (users.items || [])
    .map((u) => {
      const idShort = String(u._id).slice(-6);
      const actions =
        u.role === "customer"
          ? `
            <button class="btn btn-ghost btn-sm" data-admin="${u._id}" data-act="${
              u.isBlocked ? "unblockCustomer" : "blockCustomer"
            }">${u.isBlocked ? "Unblock" : "Block"}</button>`
          : u.role === "farmer"
            ? `
            <button class="btn btn-ghost btn-sm" data-admin="${u._id}" data-act="${
              u.storeBlocked ? "unblockStore" : "blockStore"
            }">${u.storeBlocked ? "Unblock store" : "Block store"}</button>`
            : "";

      return `
        <div class="shop">
          <div class="shop-title">
            <div>${u.name} • ${u.role} • #${idShort}</div>
            <div class="row-right">${actions}</div>
          </div>
          <div class="muted" style="font-size:12px;margin-top:8px;">
            ${u.shopName ? `Shop: ${u.shopName} • ` : ""}Phone: ${u.phone} • ${u.address}
          </div>
        </div>
      `;
    })
    .join("");

  complaintsList.innerHTML = (complaints.items || [])
    .slice(0, 80)
    .map((c) => complaintCard(c))
    .join("");

  for (const btn of document.querySelectorAll("[data-admin]")) {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.admin;
      const act = btn.dataset.act;
      if (act === "blockCustomer") await api(`/admin/customers/${id}/block`, { method: "POST" });
      if (act === "unblockCustomer") await api(`/admin/customers/${id}/unblock`, { method: "POST" });
      if (act === "blockStore") await api(`/admin/farmers/${id}/block-store`, { method: "POST" });
      if (act === "unblockStore") await api(`/admin/farmers/${id}/unblock-store`, { method: "POST" });
      await loadAdmin();
    });
  }
}

async function refreshNotifications() {
  if (!state.user || state.user.role === "admin") return;
  const list = $("#notificationsList");
  const data = await api("/users/notifications");
  const items = data.items || [];
  if (!items.length) {
    list.innerHTML = `<div class="muted">No notifications.</div>`;
    return;
  }
  list.innerHTML = items
    .map(
      (n) => `
      <div class="notif">
        <div class="notif-title">${n.title}</div>
        <div class="notif-body">${n.body}</div>
      </div>
    `
    )
    .join("");
}

async function toggleNotificationsDock() {
  state.notificationsOpen = !state.notificationsOpen;
  updateRoleUI();
  if (state.notificationsOpen) {
    await refreshNotifications();
  }
}

function closeNotificationsDock() {
  state.notificationsOpen = false;
  updateRoleUI();
}

function wireMarketplaceSearch() {
  $("#searchBtn").addEventListener("click", loadMarketplace);
  $("#searchInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") loadMarketplace();
  });
}

function wireBuyModal() {
  $("#closeBuyModalBtn").addEventListener("click", closeBuyModal);
  $("#confirmBuyBtn").addEventListener("click", confirmBuy);
  $("#buyQty").addEventListener("input", () => {
    const p = state.buy.product;
    const qty = Number($("#buyQty").value || 0);
    setText("#buyTotal", p ? fmtMoney(p.price * (qty || 0)) : fmtMoney(0));
  });
  $("#buyModal").addEventListener("click", (e) => {
    if (e.target && e.target.id === "buyModal") closeBuyModal();
  });
}

function init() {
  wireNav();
  wireMarketplaceSearch();
  wireBuyModal();

  $("#roleSelect").addEventListener("change", authModeUI);
  $("#modeSelect").addEventListener("change", authModeUI);
  $("#authForm").addEventListener("submit", handleAuthSubmit);

  $("#addProductForm").addEventListener("submit", handleAddProduct);
  $("#complaintForm").addEventListener("submit", handleCreateComplaint);

  $("#refreshComplaintsBtn").addEventListener("click", loadComplaints);
  $("#refreshLeaderboardBtn").addEventListener("click", loadLeaderboard);
  $("#refreshSchemesBtn").addEventListener("click", loadSchemes);
  $("#refreshAdminBtn").addEventListener("click", loadAdmin);
  $("#refreshNotifsBtn").addEventListener("click", refreshNotifications);
  $("#notifToggleBtn").addEventListener("click", toggleNotificationsDock);
  $("#closeNotifsBtn").addEventListener("click", closeNotificationsDock);

  $("#leaderMetric").addEventListener("change", loadLeaderboard);

  $("#logoutBtn").addEventListener("click", () => {
    clearSession();
    setSessionLabel();
    updateRoleUI();
    setView("authView");
  });

  authModeUI();
  setSessionLabel();

  restoreSession()
    .then(async () => {
      setSessionLabel();
      updateRoleUI();

      if (state.user) {
        setView("marketplaceView");
        await loadMarketplace();
        await refreshNotifications();
      } else {
        setView("authView");
      }
    })
    .catch(() => {
      setView("authView");
    });
}

document.addEventListener("DOMContentLoaded", init);

