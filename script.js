const art = { Seminar: "🎤", Workshop: "✍️", Kompetisi: "🏆", Organisasi: "🌱" };
const colors = {
  Seminar: "cover-seminar",
  Workshop: "cover-workshop",
  Kompetisi: "cover-competition",
  Organisasi: "cover-organization"
};
const ROLE_LABELS = { student: "Mahasiswa", organizer: "Penyelenggara", admin: "Administrator" };
const DEMO_ACCOUNTS = [
  { role: "Mahasiswa", id: "mahasiswa@binus.ac.id", pw: "password123" },
  { role: "Penyelenggara", id: "dosen@binus.ac.id", pw: "Dosen123!" },
  { role: "Administrator", id: "admin@binus.ac.id", pw: "Admin123!" }
];
const VIEWS = { discover: "discoverView", "my-events": "myEventsView", manage: "manageView", admin: "adminView" };
const VIEW_TITLES = { discover: "Jelajahi Event", "my-events": "Event Saya", manage: "Kelola Event", admin: "Admin Panel" };

let events = [];
let registeredEvents = [];
let registeredIds = [];
let managedEvents = [];
let currentUser = null;
let currentView = "discover";
let activeCategory = "Semua";
let currentEvent = null;
let editingEventId = null;
let searchTimer = null;

const $ = id => document.getElementById(id);
const role = () => currentUser?.role || "guest";
const canManage = () => role() === "organizer" || role() === "admin";

function injectEnhancements() {
  const style = document.createElement("style");
  style.textContent = `
    .profile{cursor:pointer;border-radius:11px;padding:12px 9px 10px;transition:background .2s}
    .profile:hover{background:#f6f5ff}
    .top-actions .avatar{cursor:pointer}
    .role-chip{background:#f0efff;color:var(--purple);border-radius:7px;padding:5px 9px;font-size:9px;font-weight:800;letter-spacing:.7px}
    .quota-pill{margin-left:auto;background:#f4f4fa;color:#6b6c82;padding:4px 8px;border-radius:6px;font-weight:600;font-size:10px}
    .quota-pill.full{background:#ffecec;color:#c94242}
    .quota-pill.past{background:#eeeef3;color:#8a8a9c}
    .event-card.is-past{opacity:.62}
    .form-actions{display:flex;gap:10px;align-items:center}
    .secondary-btn{background:#f1f0f8;color:#52536a;padding:13px 16px;border-radius:10px;font-size:12px;font-weight:700;white-space:nowrap}
    .secondary-btn:hover{background:#e6e4f3}
    .danger-btn{background:#fff0f0;color:#d63e3e;padding:9px 13px;border-radius:8px;font-size:11px;font-weight:700}
    .danger-btn:hover{background:#ffe0e0}
    .manage-list-card,.admin-card{margin-top:24px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:22px 25px}
    .manage-list-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
    .manage-list-head h2{font-family:"Plus Jakarta Sans",sans-serif;font-size:17px;margin:0 0 4px}
    .manage-list-head p{font-size:11px;color:var(--muted);margin:0}
    .manage-total{background:#f0efff;color:var(--purple);padding:6px 11px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap}
    .manage-list{display:grid;gap:10px}
    .manage-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 15px;border:1px solid #efeff6;border-radius:12px;background:#fafafd}
    .manage-row-info{min-width:0}
    .manage-row-info strong{display:block;font-size:13px;color:var(--ink);margin-bottom:4px}
    .manage-row-info small{display:block;font-size:11px;color:var(--muted);line-height:1.5}
    .manage-row-actions{display:flex;gap:8px;flex-shrink:0}
    .edit-btn{background:#f0efff;color:var(--purple);padding:8px 12px;border-radius:8px;font-size:11px;font-weight:700}
    .edit-btn:hover{background:#e4e2ff}
    .muted-note{font-size:12px;color:#85869b;margin:4px 0}
    .admin-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
    .admin-stat{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 20px}
    .admin-stat b{display:block;font-family:"Plus Jakarta Sans",sans-serif;font-size:28px;color:var(--purple);letter-spacing:-1px}
    .admin-stat span{font-size:11px;color:var(--muted);font-weight:600}
    .admin-stat small{display:block;font-size:10px;color:#a3a3b5;margin-top:4px}
    .admin-table-wrap{overflow-x:auto}
    .admin-table{width:100%;border-collapse:collapse;font-size:12px}
    .admin-table th,.admin-table td{text-align:left;padding:11px 10px;border-bottom:1px solid #f0f0f6;white-space:nowrap}
    .admin-table th{color:var(--muted);font-size:10px;letter-spacing:.8px;text-transform:uppercase}
    .admin-table td small{display:block;color:var(--muted);font-size:10px}
    .admin-table select{padding:7px 9px;border:1px solid #e3e3ee;border-radius:8px;font-size:11px;background:#fff}
    .self-tag{background:#f0efff;color:var(--purple);padding:4px 8px;border-radius:6px;font-size:10px;font-weight:700}
    .auth-modal .modal-body{padding:26px}
    .auth-current{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#f6f5ff;border:1px solid #e7e5ff;border-radius:12px;padding:13px 14px;margin:12px 0 18px;flex-wrap:wrap}
    .auth-current-info{display:flex;align-items:center;gap:10px}
    .auth-current-info strong{display:block;font-size:13px}
    .auth-current-info small{display:block;font-size:11px;color:var(--muted)}
    .auth-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f4f4fa;padding:5px;border-radius:11px;margin:14px 0 18px}
    .auth-tab{background:transparent;padding:9px 12px;border-radius:8px;font-size:12px;font-weight:700;color:#787990}
    .auth-tab.active{background:#fff;color:var(--purple);box-shadow:0 2px 8px #23205a10}
    .auth-form label{display:block;font-size:11px;font-weight:700;color:#5b5b72;margin-bottom:13px}
    .auth-form input{display:block;width:100%;margin-top:7px;padding:11px 13px;border:1px solid #e8e8f0;border-radius:9px;outline:none;font-size:12px;color:#44445b}
    .auth-form input:focus{border-color:#928cff;box-shadow:0 0 0 3px #635bff12}
    .auth-error{color:#d64b62;font-size:11px;min-height:14px;margin:10px 0 0;text-align:center}
    .demo-box{margin-top:18px;padding:12px 14px;border-radius:11px;background:#f7f6ff}
    .demo-box b{display:block;font-size:10px;color:#4d4b68;margin-bottom:8px;letter-spacing:.6px}
    .demo-list{display:grid;gap:6px}
    .demo-fill{display:flex;justify-content:space-between;gap:8px;background:#fff;border:1px solid #ecebfa;border-radius:8px;padding:8px 10px;font-size:11px;color:#5b5b72;text-align:left}
    .demo-fill:hover{border-color:#cfcaff}
    .demo-fill span{color:var(--purple);font-weight:700}
    .quota-pill.wait{background:#fff6e5;color:#b7791f}
    .quota-pill.done{background:#e8f8f0;color:#1f8f5f}
    .wait-note{background:#fff6e5;color:#8a5a12;border-radius:10px;padding:10px 12px;font-size:11px;margin:0 0 12px;line-height:1.5}
    .people-btn{background:#eefaf4;color:#1f8f5f;padding:8px 12px;border-radius:8px;font-size:11px;font-weight:700}
    .people-btn:hover{background:#dcf4e8}
    .modal.participants-modal{max-width:820px;width:calc(100vw - 32px)}
    .participants-modal .modal-body{padding:26px}
    .participants-modal .modal-close{background:#f4f4fa}
    .p-head{padding-right:44px}
    .p-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;margin-bottom:16px}
    .p-head h2{margin:6px 0 4px}
    .p-head small{color:var(--muted);font-size:11px}
    .p-chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
    .p-chip{background:#f4f4fa;border-radius:8px;padding:7px 10px;font-size:11px;color:#55566c}
    .p-chip b{color:var(--ink)}
    .csv-btn{display:inline-flex;align-items:center;gap:6px;background:var(--purple);color:#fff;text-decoration:none;padding:10px 14px;border-radius:9px;font-size:12px;font-weight:700}
    .p-table-wrap{max-height:52vh;overflow:auto;border:1px solid #f0f0f6;border-radius:12px}
    .admin-table input[type=checkbox]{width:16px;height:16px;accent-color:var(--purple);cursor:pointer}
    .admin-table input[type=checkbox]:disabled{cursor:not-allowed;opacity:.4}
    .status-tag{display:inline-block;padding:4px 8px;border-radius:6px;font-size:10px;font-weight:700;background:#f0efff;color:var(--purple)}
    .status-tag.wait{background:#fff6e5;color:#b7791f}
    .admin-grid{display:grid;grid-template-columns:1.3fr 1fr;gap:16px}
    .admin-grid .admin-card{margin-top:16px}
    .bar{height:7px;border-radius:9px;background:#f0f0f6;overflow:hidden;min-width:90px}
    .bar span{display:block;height:100%;background:var(--purple);border-radius:9px}
    .top-row{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid #f3f3f8;font-size:12px}
    .top-row:last-child{border-bottom:0}
    .top-row small{display:block;color:var(--muted);font-size:10px;margin-top:3px}
    .top-row b{color:var(--purple);font-size:13px;white-space:nowrap}
    .log-list{display:grid;gap:2px;max-height:360px;overflow:auto}
    .log-item{display:flex;gap:10px;padding:9px 4px;border-bottom:1px solid #f3f3f8;font-size:12px;color:#44455b}
    .log-dot{width:8px;height:8px;border-radius:50%;background:var(--purple);margin-top:5px;flex-shrink:0}
    .log-item small{display:block;color:var(--muted);font-size:10px;margin-top:3px}
    .pw-toggle{background:none;color:var(--purple);font-size:11px;font-weight:700;padding:0;margin:-6px 0 12px}
    @media(max-width:900px){.admin-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.admin-grid{grid-template-columns:1fr}}
    @media(max-width:760px){.manage-row{flex-direction:column;align-items:flex-start}.manage-row-actions{width:100%}.manage-row-actions button{flex:1}.role-chip{display:none}.participants-modal th:nth-child(3),.participants-modal td:nth-child(3){display:none}.participants-modal .modal-body{padding:22px 16px}}
  `;
  document.head.appendChild(style);

  const formNote = document.querySelector("#eventForm .form-note");
  if (formNote) formNote.textContent = "Event akan langsung muncul di halaman Jelajahi Event.";
  const modalNote = document.querySelector("#modalBackdrop .modal-note");
  if (modalNote) modalNote.textContent = "Kuota penuh? Kamu tetap bisa masuk daftar tunggu.";

  const manageNav = document.querySelector('.nav-item[data-view="manage"]');
  if (manageNav) {
    const adminNav = document.createElement("button");
    adminNav.className = "nav-item hidden";
    adminNav.dataset.view = "admin";
    adminNav.innerHTML = `<span class="nav-icon">⚙</span> Admin Panel`;
    manageNav.after(adminNav);
  }

  const topActions = document.querySelector(".top-actions");
  if (topActions) {
    const chip = document.createElement("span");
    chip.className = "role-chip hidden";
    chip.id = "roleChip";
    topActions.insertBefore(chip, topActions.querySelector(".avatar"));
  }

  const formSubmit = document.querySelector('#eventForm button[type="submit"]');
  if (formSubmit) {
    const actionsWrap = document.createElement("div");
    actionsWrap.className = "form-actions";
    formSubmit.parentNode.insertBefore(actionsWrap, formSubmit);
    actionsWrap.appendChild(formSubmit);
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.id = "cancelEditBtn";
    cancelBtn.className = "secondary-btn hidden";
    cancelBtn.textContent = "Batal edit";
    actionsWrap.appendChild(cancelBtn);
  }

  const manageView = $("manageView");
  if (manageView) {
    const listCard = document.createElement("div");
    listCard.className = "manage-list-card";
    listCard.innerHTML = `
      <div class="manage-list-head">
        <div>
          <h2 id="manageListTitle">Event yang kamu kelola</h2>
          <p id="manageListSub">Ubah detail atau hapus event milikmu.</p>
        </div>
        <span class="manage-total" id="manageTotalCount">0 event</span>
      </div>
      <div class="manage-list" id="manageEventList"></div>
    `;
    manageView.appendChild(listCard);

    const adminView = document.createElement("section");
    adminView.className = "content hidden";
    adminView.id = "adminView";
    adminView.innerHTML = `
      <div class="page-title"><div class="eyebrow muted">SYSTEM ADMINISTRATION</div><h1>Admin <span class="title-accent">Panel</span></h1><p>Pantau aktivitas CampusEvent dan atur role setiap akun.</p></div>
      <div class="admin-stats" id="adminStats"></div>
      <div class="admin-card">
        <div class="manage-list-head">
          <div><h2>Pengguna terdaftar</h2><p>Ubah role untuk menjadikan akun sebagai penyelenggara event atau administrator.</p></div>
          <span class="manage-total" id="adminUserCount">0 akun</span>
        </div>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Nama</th><th>Email</th><th>NIM / ID</th><th>Aktivitas</th><th>Role</th></tr></thead><tbody id="adminUsersBody"></tbody></table></div>
      </div>
      <div class="admin-grid">
        <div class="admin-card">
          <div class="manage-list-head"><div><h2>Laporan per kategori</h2><p>Jumlah peserta dan persentase kuota terisi di setiap kategori.</p></div></div>
          <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Kategori</th><th>Event</th><th>Peserta</th><th>Antre</th><th>Hadir</th><th>Keterisian</th></tr></thead><tbody id="adminCategoryBody"></tbody></table></div>
        </div>
        <div class="admin-card">
          <div class="manage-list-head"><div><h2>Event terpopuler</h2><p>Berdasarkan persentase kuota terisi.</p></div></div>
          <div id="adminTopEvents"></div>
        </div>
      </div>
      <div class="admin-card">
        <div class="manage-list-head"><div><h2>Log aktivitas</h2><p>Pendaftaran, presensi, dan perubahan event terbaru.</p></div></div>
        <div class="log-list" id="adminActivity"></div>
      </div>
    `;
    manageView.after(adminView);
  }

  const authBackdrop = document.createElement("div");
  authBackdrop.id = "authBackdrop";
  authBackdrop.className = "modal-backdrop hidden";
  authBackdrop.innerHTML = `
    <div class="modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="authTitle">
      <button class="modal-close" id="authClose" aria-label="Tutup">×</button>
      <div class="modal-body">
        <div class="eyebrow muted">CAMPUSEVENT ACCOUNT</div>
        <h2 id="authTitle">Akun CampusEvent</h2>
        <div class="auth-current hidden" id="authCurrentBox">
          <div class="auth-current-info">
            <div class="avatar" id="authAvatar">?</div>
            <div>
              <strong id="authCurrentName"></strong>
              <small id="authCurrentMeta"></small>
            </div>
          </div>
          <button class="danger-btn" id="logoutBtn" type="button">Keluar</button>
        </div>
        <button class="pw-toggle hidden" id="pwToggle" type="button">Ganti password</button>
        <form class="auth-form hidden" id="passwordForm">
          <label>Password lama <input required name="current_password" type="password" autocomplete="current-password" /></label>
          <label>Password baru <input required name="new_password" type="password" minlength="6" autocomplete="new-password" placeholder="Minimal 6 karakter" /></label>
          <button class="primary-btn full" type="submit">Simpan password baru</button>
        </form>
        <div class="auth-tabs" id="authTabs">
          <button class="auth-tab active" data-auth-tab="login" type="button">Masuk</button>
          <button class="auth-tab" data-auth-tab="register" type="button">Daftar Mahasiswa</button>
        </div>
        <form class="auth-form" id="loginForm">
          <label>Email atau NIM <input required name="identifier" autocomplete="username" placeholder="Email kampus atau NIM" /></label>
          <label>Password <input required name="password" type="password" autocomplete="current-password" placeholder="Masukkan password" /></label>
          <button class="primary-btn full" type="submit">Masuk <span>↗</span></button>
        </form>
        <form class="auth-form hidden" id="registerForm">
          <label>NIM <input required name="nim" maxlength="20" inputmode="numeric" pattern="[0-9]{5,20}" placeholder="Contoh: 2702345678" /></label>
          <label>Nama lengkap <input required name="name" maxlength="100" placeholder="Nama lengkap kamu" /></label>
          <label>Email kampus <input required name="email" type="email" autocomplete="email" maxlength="120" placeholder="nama@binus.ac.id" /></label>
          <label>Password <input required name="password" type="password" autocomplete="new-password" minlength="6" placeholder="Minimal 6 karakter" /></label>
          <button class="primary-btn full" type="submit">Buat akun mahasiswa <span>↗</span></button>
        </form>
        <p class="auth-error" id="authError"></p>
        <div class="demo-box">
          <b>AKUN DEMO (klik untuk mengisi)</b>
          <div class="demo-list">
            ${DEMO_ACCOUNTS.map((a, i) => `<button type="button" class="demo-fill" data-demo="${i}"><span>${a.role}</span>${a.id}</button>`).join("")}
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(authBackdrop);

  const pBackdrop = document.createElement("div");
  pBackdrop.id = "participantsBackdrop";
  pBackdrop.className = "modal-backdrop hidden";
  pBackdrop.innerHTML = `
    <div class="modal participants-modal" role="dialog" aria-modal="true" aria-labelledby="pTitle">
      <button class="modal-close" id="participantsClose" aria-label="Tutup">×</button>
      <div class="modal-body">
        <div class="p-head">
          <div><div class="eyebrow muted">DAFTAR PESERTA</div><h2 id="pTitle"></h2><small id="pMeta"></small></div>
          <a class="csv-btn" id="pCsv" href="#">Export CSV ↓</a>
        </div>
        <div class="p-chips" id="pChips"></div>
        <p class="wait-note hidden" id="pNote"></p>
        <div class="p-table-wrap"><table class="admin-table"><thead><tr><th>#</th><th>Nama</th><th>Email</th><th>Status</th><th>Hadir</th></tr></thead><tbody id="pBody"></tbody></table></div>
      </div>
    </div>
  `;
  document.body.appendChild(pBackdrop);
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error("Gagal terhubung ke server.");
  }
  if (!res.ok || !data.ok) {
    const err = new Error(data.message || "Terjadi kesalahan.");
    err.status = res.status;
    throw err;
  }
  return data;
}

const formatDate = d => new Date(d + "T12:00:00").toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
const dateParts = d => {
  const x = new Date(d + "T12:00:00");
  return {
    day: x.toLocaleDateString("id-ID", { day: "2-digit" }),
    month: x.toLocaleDateString("id-ID", { month: "short" }).replace(".", "").toUpperCase()
  };
};

function escapeHTML(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function cardTemplate(e) {
  const dp = dateParts(e.date);
  const isRegistered = e.my_status === "registered";
  const isWaiting = e.my_status === "waitlisted";
  const isFull = Number(e.remaining_quota) <= 0;
  const code = e.code || ("E" + e.id);
  const coverClass = e.cover_class || colors[e.category] || colors.Seminar;
  const icon = e.category_icon || art[e.category] || "✦";
  let pill;
  if (isWaiting) pill = `<span class="quota-pill wait">Antrean #${e.queue_position}</span>`;
  else if (e.is_past && e.attended) pill = `<span class="quota-pill done">Hadir ✓</span>`;
  else if (e.is_past) pill = `<span class="quota-pill past">Selesai</span>`;
  else if (isFull) pill = `<span class="quota-pill full">Penuh${e.waitlist_count ? ` · ${e.waitlist_count} antre` : ""}</span>`;
  else pill = `<span class="quota-pill">${e.registered_count}/${e.capacity}</span>`;
  return `<article class="event-card ${e.is_past ? "is-past" : ""}">
    <div class="event-cover ${coverClass}">
      <span class="cover-number">CAMPUS / ${escapeHTML(code)}</span>
      <div class="cover-art">${icon}</div>
      <div class="cover-date"><b>${dp.day}</b><small>${dp.month}</small></div>
    </div>
    <div class="event-body">
      <div class="event-meta">
        <span class="category-pill">${escapeHTML(e.category)}</span>
        <span>${escapeHTML(e.fee)}</span>
        ${pill}
      </div>
      <h3>${escapeHTML(e.title)}</h3>
      <p class="organizer">${escapeHTML(e.organizer)}</p>
      <div class="event-details">
        <span>◷ ${escapeHTML(e.time)}</span>
        <span>⌖ ${escapeHTML(e.location)}</span>
      </div>
      <div class="card-bottom">
        <span class="fee ${e.fee === "Berbayar" ? "paid" : ""}">${e.fee === "Gratis" ? "FREE EVENT" : "PAID EVENT"}</span>
        <button class="detail-btn" data-detail="${e.id}">${isRegistered ? "Lihat detail ✓" : isWaiting ? "Lihat detail ⏳" : "Lihat detail"} ↗</button>
      </div>
    </div>
  </article>`;
}

function applyRoleUI() {
  const r = role();
  const initial = currentUser ? currentUser.name.trim().charAt(0).toUpperCase() : "?";
  const sideAvatar = document.querySelector(".sidebar .profile .avatar");
  const sideName = document.querySelector(".sidebar .profile strong");
  const sideSub = document.querySelector(".sidebar .profile small");
  const topAvatar = document.querySelector(".top-actions .avatar");
  if (sideAvatar) sideAvatar.textContent = initial;
  if (topAvatar) topAvatar.textContent = initial;

  if (currentUser) {
    if (sideName) sideName.textContent = currentUser.name;
    if (sideSub) sideSub.textContent = currentUser.role_label || ROLE_LABELS[r];
    $("authCurrentBox").classList.remove("hidden");
    $("authAvatar").textContent = initial;
    $("authCurrentName").textContent = currentUser.name;
    $("authCurrentMeta").textContent = `${currentUser.role_label || ROLE_LABELS[r]} · ${currentUser.email}`;
    $("roleChip").textContent = (ROLE_LABELS[r] || "").toUpperCase();
    $("pwToggle").classList.remove("hidden");
  } else {
    $("pwToggle").classList.add("hidden");
    $("passwordForm").classList.add("hidden");
    if (sideName) sideName.textContent = "Masuk / Daftar";
    if (sideSub) sideSub.textContent = "Klik untuk kelola akun";
    $("authCurrentBox").classList.add("hidden");
  }
  $("roleChip").classList.toggle("hidden", !currentUser);

  const visible = {
    discover: true,
    "my-events": r === "student" || r === "guest",
    manage: canManage(),
    admin: r === "admin"
  };
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("hidden", !visible[b.dataset.view]));

  $("manageListTitle").textContent = r === "admin" ? "Semua event di CampusEvent" : "Event yang kamu kelola";
  $("manageListSub").textContent = r === "admin"
    ? "Sebagai administrator kamu dapat mengubah atau menghapus event siapa pun."
    : "Ubah detail atau hapus event yang kamu buat.";

  if (!visible[currentView]) showView("discover");
}

function renderEvents() {
  $("eventGrid").innerHTML = events.map(cardTemplate).join("");
  $("emptyState").classList.toggle("hidden", events.length > 0);
  $("sideCount").textContent = registeredIds.length;
}

function renderRegistered() {
  $("registeredGrid").innerHTML = registeredEvents.map(cardTemplate).join("");
  $("registeredEmpty").classList.toggle("hidden", registeredEvents.length > 0);
  $("sideCount").textContent = registeredIds.length;
}

function renderManageList() {
  const container = $("manageEventList");
  $("manageTotalCount").textContent = `${managedEvents.length} event`;
  if (managedEvents.length === 0) {
    container.innerHTML = `<p class="muted-note">Belum ada event. Buat event pertamamu lewat form di atas.</p>`;
    return;
  }
  container.innerHTML = managedEvents.map(e => `
    <div class="manage-row">
      <div class="manage-row-info">
        <strong>${escapeHTML(e.title)}${e.is_past ? " · Selesai" : ""}</strong>
        <small>${escapeHTML(e.category)} · ${formatDate(e.date)} ${escapeHTML(e.time)} · ${escapeHTML(e.location)} · Peserta ${e.registered_count}/${e.capacity}${e.waitlist_count ? ` · ${e.waitlist_count} antre` : ""}${e.is_past ? ` · ${e.attended_count} hadir` : ""}</small>
        ${role() === "admin" && e.creator_name ? `<small>Dibuat oleh ${escapeHTML(e.creator_name)}</small>` : ""}
      </div>
      <div class="manage-row-actions">
        <button class="people-btn" type="button" data-participants="${e.id}">Peserta</button>
        <button class="edit-btn" type="button" data-edit="${e.id}">Edit</button>
        <button class="danger-btn" type="button" data-delete="${e.id}">Hapus</button>
      </div>
    </div>
  `).join("");
}

function renderAdmin(data) {
  const s = data.stats;
  const tiles = [
    { n: s.total_users, label: "Total pengguna", sub: `${s.total_students} mahasiswa · ${s.total_organizers} penyelenggara · ${s.total_admins} admin` },
    { n: s.total_events, label: "Total event", sub: `${s.upcoming_events} akan datang` },
    { n: s.total_registrations, label: "Peserta terdaftar", sub: `${s.total_waitlisted} di daftar tunggu` },
    { n: s.total_attended, label: "Kehadiran tercatat", sub: "Dari presensi penyelenggara" }
  ];
  $("adminStats").innerHTML = tiles.map(t => `<div class="admin-stat"><b>${t.n}</b><span>${t.label}</span><small>${t.sub}</small></div>`).join("");
  $("adminUserCount").textContent = `${data.users.length} akun`;
  $("adminUsersBody").innerHTML = data.users.map(u => `
    <tr>
      <td><strong>${escapeHTML(u.name)}</strong><small>Bergabung ${formatDate(u.created_at.slice(0, 10))}</small></td>
      <td>${escapeHTML(u.email)}</td>
      <td>${escapeHTML(u.nim)}</td>
      <td>${u.role === "student" ? `${u.registrations} pendaftaran` : u.role === "organizer" ? `${u.events_created} event dibuat` : "-"}</td>
      <td>${u.is_self
        ? `<span class="self-tag">${ROLE_LABELS[u.role]} (kamu)</span>`
        : `<select data-role-user="${u.id}">${Object.entries(ROLE_LABELS).map(([k, v]) => `<option value="${k}" ${k === u.role ? "selected" : ""}>${v}</option>`).join("")}</select>`}</td>
    </tr>
  `).join("");

  $("adminCategoryBody").innerHTML = data.categories.map(c => `
    <tr>
      <td>${c.icon} ${escapeHTML(c.category)}</td>
      <td>${c.total_events}</td>
      <td>${c.total_registered}/${c.total_capacity}</td>
      <td>${c.total_waitlisted}</td>
      <td>${c.total_attended}</td>
      <td><div class="bar"><span style="width:${Math.min(100, c.fill_rate)}%"></span></div><small>${c.fill_rate}%</small></td>
    </tr>
  `).join("");

  $("adminTopEvents").innerHTML = data.top_events.map(e => `
    <div class="top-row">
      <div>${escapeHTML(e.title)}<small>${formatDate(e.date)} · ${e.registered_count}/${e.capacity} peserta${e.waitlist_count ? ` · ${e.waitlist_count} antre` : ""}</small></div>
      <b>${e.fill_rate}%</b>
    </div>
  `).join("");

  $("adminActivity").innerHTML = data.activity.length
    ? data.activity.map(a => `
      <div class="log-item"><span class="log-dot"></span><div>${escapeHTML(a.description)}<small>${escapeHTML(a.actor_name || "Sistem")} · ${formatDateTime(a.created_at)}</small></div></div>
    `).join("")
    : `<p class="muted-note">Belum ada aktivitas.</p>`;
}

const formatDateTime = s => new Date(s.replace(" ", "T")).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

let participantsEventId = null;

async function openParticipants(id) {
  participantsEventId = Number(id);
  const data = await apiRequest(`api/participants.php?event_id=${participantsEventId}`);
  const e = data.event;
  const future = !e.is_past && e.date > todayLocal();
  $("pTitle").textContent = e.title;
  $("pMeta").textContent = `${formatDate(e.date)} · ${e.time} · ${e.location}`;
  $("pCsv").href = `api/participants.php?event_id=${e.id}&format=csv`;
  $("pChips").innerHTML = [
    `Peserta <b>${e.registered_count}/${e.capacity}</b>`,
    `Daftar tunggu <b>${e.waitlist_count}</b>`,
    `Hadir <b>${e.attended_count}</b>`
  ].map(t => `<span class="p-chip">${t}</span>`).join("");
  $("pNote").textContent = future ? "Kolom hadir bisa diisi mulai hari pelaksanaan event." : "";
  $("pNote").classList.toggle("hidden", !future);
  $("pBody").innerHTML = data.participants.length
    ? data.participants.map((p, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.nim)}</small></td>
        <td>${escapeHTML(p.email)}</td>
        <td>${p.status === "registered" ? `<span class="status-tag">Peserta</span>` : `<span class="status-tag wait">Antrean #${p.queue_position}</span>`}</td>
        <td><input type="checkbox" data-attend="${p.user_id}" ${p.attended_at ? "checked" : ""} ${future || p.status !== "registered" ? "disabled" : ""} aria-label="Hadir ${escapeHTML(p.name)}" /></td>
      </tr>
    `).join("")
    : `<tr><td colspan="5" class="muted-note">Belum ada peserta.</td></tr>`;
  $("participantsBackdrop").classList.remove("hidden");
}

function todayLocal() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

async function loadAuth() {
  const data = await apiRequest("api/auth.php");
  currentUser = data.user;
  applyRoleUI();
}

async function loadEvents() {
  const q = $("searchInput").value.trim();
  const params = new URLSearchParams();
  if (activeCategory && activeCategory !== "Semua") params.set("category", activeCategory);
  if (q) params.set("q", q);
  const queryStr = params.toString() ? `?${params.toString()}` : "";
  const data = await apiRequest(`api/events.php${queryStr}`);
  events = data.events || [];
  registeredIds = (data.registered_ids || []).map(Number);
  renderEvents();
}

async function loadRegistered() {
  if (role() !== "student") {
    registeredEvents = [];
    renderRegistered();
    return;
  }
  const data = await apiRequest("api/registrations.php");
  registeredEvents = data.events || [];
  registeredIds = (data.registered_ids || []).map(Number);
  renderRegistered();
}

async function loadManaged() {
  if (!canManage()) {
    managedEvents = [];
    return;
  }
  const data = await apiRequest("api/events.php?scope=manage");
  managedEvents = data.events || [];
  renderManageList();
}

async function loadAdmin() {
  if (role() !== "admin") return;
  renderAdmin(await apiRequest("api/admin.php"));
}

async function refreshAll() {
  await Promise.all([loadEvents(), loadRegistered(), loadManaged()]);
  if (currentView === "admin") await loadAdmin();
}

function showView(view) {
  if (view === "my-events" && role() === "guest") {
    openAuthModal("login");
    showToast("Masuk sebagai mahasiswa untuk melihat Event Saya.");
    return;
  }
  currentView = view;
  Object.entries(VIEWS).forEach(([v, id]) => $(id).classList.toggle("hidden", v !== view));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  $("breadcrumbTitle").textContent = VIEW_TITLES[view];
  const fail = err => showToast(err.message);
  if (view === "my-events") loadRegistered().catch(fail);
  if (view === "manage") loadManaged().catch(fail);
  if (view === "admin") loadAdmin().catch(fail);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

let toastTimer = null;
function showToast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2800);
}

function findEvent(id) {
  const numId = Number(id);
  return [...events, ...registeredEvents, ...managedEvents].find(e => Number(e.id) === numId);
}

function openDetail(id) {
  currentEvent = findEvent(id);
  if (!currentEvent) return;
  const e = currentEvent;
  const coverClass = e.cover_class || colors[e.category] || colors.Seminar;
  const icon = e.category_icon || art[e.category] || "✦";
  $("modalCategory").textContent = e.category;
  $("modalFee").textContent = e.fee;
  $("modalTitle").textContent = e.title;
  $("modalDescription").textContent = e.description;
  $("modalDate").textContent = formatDate(e.date);
  $("modalTime").textContent = e.time;
  $("modalLocation").textContent = e.location;
  $("modalOrganizer").textContent = e.organizer;
  $("modalCapacity").textContent = `Terisi ${e.registered_count} / ${e.capacity} peserta (sisa ${e.remaining_quota})${e.waitlist_count ? ` · ${e.waitlist_count} di daftar tunggu` : ""}`;
  $("modalArt").className = "modal-art " + coverClass;
  $("modalArt").innerHTML = `<span>${icon} &nbsp; CAMPUS EVENT</span>`;

  const btn = $("registerBtn");
  const isFull = Number(e.remaining_quota) <= 0;
  btn.classList.toggle("hidden", canManage());
  btn.disabled = false;
  if (role() === "guest") {
    btn.innerHTML = "Masuk untuk mendaftar <span>↗</span>";
  } else if (e.my_status === "registered") {
    btn.textContent = e.is_past ? (e.attended ? "Kamu hadir di event ini ✓" : "Event sudah selesai") : "Batalkan pendaftaran";
    btn.disabled = e.is_past;
  } else if (e.my_status === "waitlisted") {
    btn.textContent = `Keluar dari daftar tunggu (antrean #${e.queue_position})`;
  } else if (e.is_past) {
    btn.textContent = "Event sudah selesai";
    btn.disabled = true;
  } else if (isFull) {
    btn.innerHTML = "Kuota penuh, masuk daftar tunggu <span>↗</span>";
  } else {
    btn.innerHTML = "Daftar event <span>↗</span>";
  }
  $("modalBackdrop").classList.remove("hidden");
}

function openAuthModal(tab = "login") {
  switchAuthTab(tab);
  $("authError").textContent = "";
  $("authBackdrop").classList.remove("hidden");
}

function switchAuthTab(tab) {
  document.querySelectorAll(".auth-tab").forEach(b => b.classList.toggle("active", b.dataset.authTab === tab));
  $("loginForm").classList.toggle("hidden", tab !== "login");
  $("registerForm").classList.toggle("hidden", tab !== "register");
  $("authError").textContent = "";
}

function startEditEvent(id) {
  const e = managedEvents.find(x => Number(x.id) === Number(id));
  if (!e) return;
  const form = $("eventForm");
  editingEventId = Number(e.id);
  form.elements.title.value = e.title;
  form.elements.category.value = e.category;
  form.elements.organizer.value = e.organizer;
  form.elements.date.value = e.date;
  form.elements.date.min = "";
  form.elements.time.value = e.time;
  form.elements.location.value = e.location;
  form.elements.capacity.value = e.capacity;
  form.elements.capacity.min = Math.max(1, e.registered_count);
  form.elements.fee.value = e.fee;
  form.elements.description.value = e.description;

  form.querySelector(".form-head h2").textContent = "Edit event";
  form.querySelector(".form-head p").textContent = `Mengubah detail "${e.title}"`;
  form.querySelector('button[type="submit"]').innerHTML = "Simpan perubahan <span>✓</span>";
  $("cancelEditBtn").classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetEventForm() {
  const form = $("eventForm");
  form.reset();
  editingEventId = null;
  form.elements.capacity.min = 1;
  form.querySelector(".form-head h2").textContent = "Buat event baru";
  form.querySelector(".form-head p").textContent = "Isi detail event yang ingin kamu publikasikan.";
  form.querySelector('button[type="submit"]').innerHTML = "Publikasikan event <span>↗</span>";
  $("cancelEditBtn").classList.add("hidden");
  setDefaultMinDate();
}

function setDefaultMinDate() {
  $("eventForm").elements.date.min = todayLocal();
}

async function afterAuthChange(res) {
  currentUser = res.user;
  resetEventForm();
  applyRoleUI();
  showToast(res.message);
  await refreshAll();
}

function handleAuthError(err) {
  if (err.status === 401) openAuthModal("login");
  showToast(err.message);
}

injectEnhancements();
setDefaultMinDate();

document.querySelectorAll(".nav-item").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => showView(b.dataset.goto)));
$("exploreBtn").addEventListener("click", () => document.querySelector(".section-heading").scrollIntoView({ behavior: "smooth" }));
$("viewAllBtn").addEventListener("click", () => {
  $("searchInput").value = "";
  activeCategory = "Semua";
  document.querySelectorAll(".filter").forEach(b => b.classList.toggle("active", b.dataset.category === "Semua"));
  loadEvents().catch(err => showToast(err.message));
});
$("filterTabs").addEventListener("click", e => {
  const b = e.target.closest(".filter");
  if (!b) return;
  activeCategory = b.dataset.category;
  document.querySelectorAll(".filter").forEach(x => x.classList.toggle("active", x === b));
  loadEvents().catch(err => showToast(err.message));
});
$("searchInput").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadEvents().catch(err => showToast(err.message)), 200);
});

document.addEventListener("click", async e => {
  const detailBtn = e.target.closest("[data-detail]");
  if (detailBtn) {
    openDetail(detailBtn.dataset.detail);
    return;
  }
  const peopleBtn = e.target.closest("[data-participants]");
  if (peopleBtn) {
    openParticipants(peopleBtn.dataset.participants).catch(handleAuthError);
    return;
  }
  const editBtn = e.target.closest("[data-edit]");
  if (editBtn) {
    startEditEvent(editBtn.dataset.edit);
    return;
  }
  const delBtn = e.target.closest("[data-delete]");
  if (delBtn) {
    const id = Number(delBtn.dataset.delete);
    const ev = managedEvents.find(x => Number(x.id) === id);
    const extra = ev && ev.registered_count > 0 ? ` ${ev.registered_count} pendaftaran peserta juga akan terhapus.` : "";
    if (!confirm(`Hapus event "${ev ? ev.title : id}"?${extra}`)) return;
    try {
      const res = await apiRequest(`api/events.php?id=${id}`, { method: "DELETE" });
      showToast(res.message);
      if (editingEventId === id) resetEventForm();
      await refreshAll();
    } catch (err) {
      handleAuthError(err);
    }
  }
});

document.addEventListener("change", async e => {
  const box = e.target.closest("[data-attend]");
  if (box) {
    box.disabled = true;
    try {
      const res = await apiRequest("api/participants.php", {
        method: "POST",
        body: JSON.stringify({ action: "attendance", event_id: participantsEventId, user_id: Number(box.dataset.attend), attended: box.checked })
      });
      showToast(res.message);
    } catch (err) {
      showToast(err.message);
    }
    await openParticipants(participantsEventId).catch(err => showToast(err.message));
    loadManaged().catch(() => {});
    return;
  }
  const sel = e.target.closest("[data-role-user]");
  if (!sel) return;
  sel.disabled = true;
  try {
    const res = await apiRequest("api/admin.php", {
      method: "POST",
      body: JSON.stringify({ action: "set_role", user_id: Number(sel.dataset.roleUser), role: sel.value })
    });
    showToast(res.message);
  } catch (err) {
    showToast(err.message);
  }
  await loadAdmin().catch(err => showToast(err.message));
});

$("modalClose").addEventListener("click", () => $("modalBackdrop").classList.add("hidden"));
$("modalBackdrop").addEventListener("click", e => {
  if (e.target === $("modalBackdrop")) $("modalBackdrop").classList.add("hidden");
});

$("registerBtn").addEventListener("click", async () => {
  if (!currentEvent) return;
  if (role() === "guest") {
    $("modalBackdrop").classList.add("hidden");
    openAuthModal("login");
    return;
  }
  const eventId = Number(currentEvent.id);
  const already = Boolean(currentEvent.my_status);
  if (already && currentEvent.my_status === "registered" && !confirm(`Batalkan pendaftaran "${currentEvent.title}"? Kursimu akan diberikan ke antrean berikutnya.`)) return;
  $("registerBtn").disabled = true;
  try {
    const res = already
      ? await apiRequest(`api/registrations.php?event_id=${eventId}`, { method: "DELETE" })
      : await apiRequest("api/registrations.php", { method: "POST", body: JSON.stringify({ event_id: eventId }) });
    showToast(res.message);
    await refreshAll();
    openDetail(eventId);
  } catch (err) {
    if (err.status === 401) $("modalBackdrop").classList.add("hidden");
    handleAuthError(err);
    await refreshAll().catch(() => {});
    if (err.status !== 401) openDetail(eventId);
  }
});

$("eventForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const payload = {
    title: f.get("title").trim(),
    category: f.get("category"),
    organizer: f.get("organizer").trim(),
    date: f.get("date"),
    time: f.get("time"),
    location: f.get("location").trim(),
    capacity: Number(f.get("capacity")),
    fee: f.get("fee"),
    description: f.get("description").trim()
  };
  const wasEditing = Boolean(editingEventId);
  try {
    const res = wasEditing
      ? await apiRequest("api/events.php", { method: "PUT", body: JSON.stringify({ ...payload, id: editingEventId }) })
      : await apiRequest("api/events.php", { method: "POST", body: JSON.stringify(payload) });
    resetEventForm();
    await refreshAll();
    if (!wasEditing) showView("discover");
    showToast(res.message);
  } catch (err) {
    handleAuthError(err);
  }
});
$("cancelEditBtn").addEventListener("click", resetEventForm);

const profileEl = document.querySelector(".sidebar .profile");
if (profileEl) {
  profileEl.setAttribute("role", "button");
  profileEl.setAttribute("tabindex", "0");
  profileEl.addEventListener("click", () => openAuthModal("login"));
  profileEl.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openAuthModal("login");
    }
  });
}
const topAvatarEl = document.querySelector(".top-actions .avatar");
if (topAvatarEl) topAvatarEl.addEventListener("click", () => openAuthModal("login"));

$("authClose").addEventListener("click", () => $("authBackdrop").classList.add("hidden"));
$("authBackdrop").addEventListener("click", e => {
  if (e.target === $("authBackdrop")) $("authBackdrop").classList.add("hidden");
});
$("authTabs").addEventListener("click", e => {
  const btn = e.target.closest(".auth-tab");
  if (btn) switchAuthTab(btn.dataset.authTab);
});
document.querySelectorAll("[data-demo]").forEach(b => b.addEventListener("click", () => {
  const acc = DEMO_ACCOUNTS[Number(b.dataset.demo)];
  switchAuthTab("login");
  $("loginForm").elements.identifier.value = acc.id;
  $("loginForm").elements.password.value = acc.pw;
}));
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  ["authBackdrop", "modalBackdrop", "participantsBackdrop"].forEach(id => $(id).classList.add("hidden"));
});
$("participantsClose").addEventListener("click", () => $("participantsBackdrop").classList.add("hidden"));
$("participantsBackdrop").addEventListener("click", e => {
  if (e.target === $("participantsBackdrop")) $("participantsBackdrop").classList.add("hidden");
});
$("pwToggle").addEventListener("click", () => $("passwordForm").classList.toggle("hidden"));
$("passwordForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const res = await apiRequest("api/auth.php", {
      method: "POST",
      body: JSON.stringify({ action: "change_password", current_password: f.get("current_password"), new_password: f.get("new_password") })
    });
    e.target.reset();
    e.target.classList.add("hidden");
    $("authError").textContent = "";
    showToast(res.message);
  } catch (err) {
    $("authError").textContent = err.message;
  }
});

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const res = await apiRequest("api/auth.php", {
      method: "POST",
      body: JSON.stringify({ action: "login", identifier: f.get("identifier").trim(), password: f.get("password") })
    });
    e.target.reset();
    $("authBackdrop").classList.add("hidden");
    await afterAuthChange(res);
  } catch (err) {
    $("authError").textContent = err.message;
  }
});

$("registerForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const res = await apiRequest("api/auth.php", {
      method: "POST",
      body: JSON.stringify({
        action: "register",
        nim: f.get("nim").trim(),
        name: f.get("name").trim(),
        email: f.get("email").trim(),
        password: f.get("password")
      })
    });
    e.target.reset();
    $("authBackdrop").classList.add("hidden");
    await afterAuthChange(res);
  } catch (err) {
    $("authError").textContent = err.message;
  }
});

$("logoutBtn").addEventListener("click", async () => {
  try {
    const res = await apiRequest("api/auth.php", { method: "POST", body: JSON.stringify({ action: "logout" }) });
    registeredIds = [];
    await afterAuthChange(res);
  } catch (err) {
    showToast(err.message);
  }
});

(async function init() {
  try {
    await loadAuth();
    await refreshAll();
  } catch (err) {
    showToast(err.message);
  }
})();
