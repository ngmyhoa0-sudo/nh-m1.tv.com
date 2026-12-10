/* =====================================================================
   core.js — cấu hình, dữ liệu tỉnh/thành, IndexedDB, đăng nhập, tiện ích
   Dùng chung cho mọi trang.
   ===================================================================== */

/* ---------- 1. CẤU HÌNH (muốn đổi luật thì sửa ở đây) ---------- */
const CFG = {
  limits: {
    imgMin: 1, imgMax: 20, imgMaxMB: 5, imgMinPx: 300,
    titleMin: 10, titleMax: 120,
    summaryMax: 300,
    contentMin: 100, contentMax: 5000,
    tagsMax: 10, tagLen: 30,
  },
  dupThreshold: 0.8,   // nội dung trùng > 80% thì cảnh báo mức cao
  reportAlert: 3,      // bài bị báo cáo từ 3 lần trở lên sẽ được đánh dấu
  hotFires: 5,         // đủ 5 lượt 🔥 thì tự lên mục "Nổi bật"
  autoReject: false,   // true = bài dính lỗi mức cao bị từ chối tự động (sau khi đã gửi)
  blockCodes: ["duplicate"], // lỗi bị CHẶN ngay lúc người dùng bấm gửi. Có thể thêm "keyword", "link", "phone"
  pageSize: 6,
};

const CATS = {
  homestay: { label: "Homestay",          icon: "🏡" },
  food:     { label: "Ăn uống",           icon: "🍜" },
  fun:      { label: "Giải trí",          icon: "🎡" },
  culture:  { label: "Văn hóa – Di tích", icon: "🏛️" },
};

const PRICES = [
  { k: "all",       label: "Mọi mức giá" },
  { k: "free",      label: "Miễn phí",               min: 0,       max: 1 },
  { k: "0-200",     label: "Dưới 200.000đ",          min: 0,       max: 200000 },
  { k: "200-500",   label: "200.000đ – 500.000đ",    min: 200000,  max: 500000 },
  { k: "500-1000",  label: "500.000đ – 1.000.000đ",  min: 500000,  max: 1000000 },
  { k: "1000-2000", label: "1.000.000đ – 2.000.000đ", min: 1000000, max: 2000000 },
  { k: "2000+",     label: "Trên 2.000.000đ",        min: 2000000, max: null },
];

const REPORT_REASONS = [
  "Tin rác / quảng cáo", "Thông tin sai sự thật", "Nội dung tục tĩu, xúc phạm",
  "Nội dung nhạy cảm / người lớn", "Bài trùng lặp", "Link lạ / lừa đảo", "Khác",
];

/* ---------- 2. TỈNH / THÀNH ----------
   Địa chỉ MỚI: 34 tỉnh/thành (từ 1/7/2025). Mỗi mục ghi các tỉnh CŨ được sáp nhập vào.
   Địa chỉ CŨ: 63 tỉnh/thành, suy ra từ danh sách trên. */
const PROV_NEW = [
  { name: "Hà Nội",        old: ["Hà Nội"] },
  { name: "Huế",           old: ["Thừa Thiên Huế"] },
  { name: "Hải Phòng",     old: ["Hải Phòng", "Hải Dương"] },
  { name: "Đà Nẵng",       old: ["Đà Nẵng", "Quảng Nam"] },
  { name: "TP. Hồ Chí Minh", old: ["TP. Hồ Chí Minh", "Bình Dương", "Bà Rịa - Vũng Tàu"] },
  { name: "Cần Thơ",       old: ["Cần Thơ", "Sóc Trăng", "Hậu Giang"] },
  { name: "Tuyên Quang",   old: ["Tuyên Quang", "Hà Giang"] },
  { name: "Lào Cai",       old: ["Lào Cai", "Yên Bái"] },
  { name: "Thái Nguyên",   old: ["Thái Nguyên", "Bắc Kạn"] },
  { name: "Phú Thọ",       old: ["Phú Thọ", "Vĩnh Phúc", "Hòa Bình"] },
  { name: "Bắc Ninh",      old: ["Bắc Ninh", "Bắc Giang"] },
  { name: "Hưng Yên",      old: ["Hưng Yên", "Thái Bình"] },
  { name: "Ninh Bình",     old: ["Ninh Bình", "Hà Nam", "Nam Định"] },
  { name: "Quảng Ninh",    old: ["Quảng Ninh"] },
  { name: "Thanh Hóa",     old: ["Thanh Hóa"] },
  { name: "Nghệ An",       old: ["Nghệ An"] },
  { name: "Hà Tĩnh",       old: ["Hà Tĩnh"] },
  { name: "Quảng Trị",     old: ["Quảng Trị", "Quảng Bình"] },
  { name: "Khánh Hòa",     old: ["Khánh Hòa", "Ninh Thuận"] },
  { name: "Gia Lai",       old: ["Gia Lai", "Bình Định"] },
  { name: "Quảng Ngãi",    old: ["Quảng Ngãi", "Kon Tum"] },
  { name: "Đắk Lắk",       old: ["Đắk Lắk", "Phú Yên"] },
  { name: "Lâm Đồng",      old: ["Lâm Đồng", "Đắk Nông", "Bình Thuận"] },
  { name: "Đồng Nai",      old: ["Đồng Nai", "Bình Phước"] },
  { name: "Tây Ninh",      old: ["Tây Ninh", "Long An"] },
  { name: "Đồng Tháp",     old: ["Đồng Tháp", "Tiền Giang"] },
  { name: "Vĩnh Long",     old: ["Vĩnh Long", "Bến Tre", "Trà Vinh"] },
  { name: "An Giang",      old: ["An Giang", "Kiên Giang"] },
  { name: "Cà Mau",        old: ["Cà Mau", "Bạc Liêu"] },
  { name: "Lạng Sơn",      old: ["Lạng Sơn"] },
  { name: "Cao Bằng",      old: ["Cao Bằng"] },
  { name: "Điện Biên",     old: ["Điện Biên"] },
  { name: "Lai Châu",      old: ["Lai Châu"] },
  { name: "Sơn La",        old: ["Sơn La"] },
];
const PROV_OLD = PROV_NEW.flatMap((p) => p.old).sort((a, b) => a.localeCompare(b, "vi"));
const newOf = (oldName) => (PROV_NEW.find((p) => p.old.includes(oldName)) || {}).name || "";

/** Đổ danh sách tỉnh vào <select> theo kiểu địa chỉ (giống chọn địa chỉ Shopee: chọn Tỉnh → nhập địa phương) */
function fillProvinces(select, mode, firstLabel) {
  const list = mode === "old" ? PROV_OLD : PROV_NEW.map((p) => p.name);
  select.innerHTML = `<option value="">${esc(firstLabel || "-- Chọn tỉnh/thành --")}</option>` +
    list.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
}

/* ---------- 3. TIỆN ÍCH ---------- */
/* Giao diện sáng/tối: áp dụng ngay khi tải trang */
try { const t = localStorage.getItem("tw_theme"); if (t) document.documentElement.setAttribute("data-bs-theme", t); } catch (e) { /* bỏ qua */ }
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtDate = (t) => new Date(t).toLocaleString("vi-VN");
const money = (n) => (n == null || n === "" ? "Chưa rõ" : Number(n) === 0 ? "Miễn phí" : Number(n).toLocaleString("vi-VN") + "đ");
/** Bỏ dấu + chữ thường: "Đà Lạt" -> "da lat" */
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

function toast(msg, type = "success") {
  let box = $("#toastBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "toastBox";
    box.className = "toast-container position-fixed bottom-0 start-50 translate-middle-x p-3";
    box.style.zIndex = 3000;
    document.body.appendChild(box);
  }
  const el = document.createElement("div");
  el.className = `toast align-items-center text-bg-${type} border-0`;
  el.setAttribute("role", "status");
  el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(msg)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
  box.appendChild(el);
  el.addEventListener("hidden.bs.toast", () => el.remove());
  new bootstrap.Toast(el, { delay: 3800 }).show();
}

/** Gợi ý "địa phương" theo tỉnh: lấy từ các bài đã đăng (cấp 3 phụ thuộc cấp 2) */
async function fillLocalList(listEl, provNew) {
  const posts = await DB.all("posts");
  const set = new Set(posts.filter((p) => p.status === "approved" && p.local && (!provNew || p.provNew === provNew)).map((p) => p.local));
  listEl.innerHTML = [...set].sort((a, b) => a.localeCompare(b, "vi")).map((x) => `<option value="${esc(x)}">`).join("");
}

/* ---------- 4. KHO DỮ LIỆU: IndexedDB (chứa được nhiều ảnh, không bị giới hạn 5MB như localStorage) ---------- */
const DB = (() => {
  let dbp;
  function open() {
    if (!dbp) {
      dbp = new Promise((res, rej) => {
        const r = indexedDB.open("travelweb", 2);
        r.onupgradeneeded = () => ["users", "posts", "reports", "messages"].forEach((s) => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: "id" }); });
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    }
    return dbp;
  }
  async function tx(store, mode, fn) {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r && r.result);
      t.onerror = t.onabort = () => rej(t.error);
    });
  }
  return {
    all: (s) => tx(s, "readonly", (o) => o.getAll()),
    get: (s, id) => tx(s, "readonly", (o) => o.get(id)),
    put: (s, v) => tx(s, "readwrite", (o) => o.put(v)),
    del: (s, id) => tx(s, "readwrite", (o) => o.delete(id)),
    clear: (s) => tx(s, "readwrite", (o) => o.clear()),
  };
})();

/* Báo cho các tab khác (VD: trang chủ) biết dữ liệu vừa đổi */
const bus = "BroadcastChannel" in window ? new BroadcastChannel("travelweb") : null;
const notifyChange = () => bus && bus.postMessage("changed");

/* ---------- 5. ĐĂNG NHẬP: 3 bên = Khách (chưa đăng nhập) / Người dùng / Quản trị viên ---------- */
const Auth = {
  key: "tw_session",
  current() { try { return JSON.parse(localStorage.getItem(this.key) || "null"); } catch (e) { return null; } },
  set(u) { localStorage.setItem(this.key, JSON.stringify({ id: u.id, username: u.username, name: u.name, role: u.role })); },
  logout() { localStorage.removeItem(this.key); },
  async hash(pw) {
    if (window.crypto && crypto.subtle) {
      const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tw:" + pw));
      return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
    }
    let h = 5381; for (const c of pw) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return "x" + h;
  },
  async register({ username, name, password }) {
    username = username.trim().toLowerCase();
    const users = await DB.all("users");
    if (users.some((u) => u.username === username)) throw new Error("Tên đăng nhập đã tồn tại.");
    const u = { id: uid(), username, name: name.trim(), role: "user", pass: await this.hash(password), createdAt: Date.now() };
    await DB.put("users", u);
    this.set(u);
    return u;
  },
  async login(username, password) {
    const users = await DB.all("users");
    const u = users.find((x) => x.username === username.trim().toLowerCase());
    if (!u || u.pass !== (await this.hash(password))) throw new Error("Sai tên đăng nhập hoặc mật khẩu.");
    this.set(u);
    return u;
  },
  /** Bắt buộc đăng nhập (và đúng vai trò), nếu không thì chuyển sang trang đăng nhập */
  require(role) {
    const s = this.current();
    if (!s || (role && s.role !== role)) {
      location.href = "login.html?next=" + encodeURIComponent(location.pathname.split("/").pop() || "index.html") + (s ? "&denied=1" : "");
      return null;
    }
    return s;
  },
};

/** Mã định danh người báo cáo (người dùng hoặc khách) để chặn báo cáo lặp */
function reporterId() {
  const s = Auth.current();
  if (s) return s.id;
  let g = localStorage.getItem("tw_guest");
  if (!g) { g = "guest-" + uid(); localStorage.setItem("tw_guest", g); }
  return g;
}

/* ---------- 6. THANH MENU (thay đổi theo vai trò) ---------- */
function renderNav(active) {
  const s = Auth.current();
  const links = [["index.html", "Trang chủ", "home"]];
  if (s && s.role === "user") links.push(["user-post.html", "Đăng bài", "post"]);
  if (s && s.role === "admin") links.push(["admin.html", "Duyệt bài", "admin"], ["admin-post.html", "Tạo bài viết", "apost"]);
  links.push(["contact.html", "Liên hệ & Quảng cáo", "contact"]);
  const right = s
    ? `<span class="badge ${s.role === "admin" ? "bg-warning text-dark" : "bg-info text-dark"}">${s.role === "admin" ? "Quản trị viên" : "Người dùng"}</span>
       <span class="text-white small">${esc(s.name)}</span>
       <button class="btn btn-sm btn-outline-light" id="btnLogout">Đăng xuất</button>`
    : `<a class="btn btn-sm btn-light" href="login.html">Đăng nhập / Đăng ký</a>`;
  const nav = $("#mainNav");
  nav.innerHTML = `<div class="container-fluid">
    <span class="navbar-brand d-md-none">🧭 Du lịch</span>
    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navMenu" aria-label="Menu"><span class="navbar-toggler-icon"></span></button>
    <div class="collapse navbar-collapse" id="navMenu">
      <ul class="navbar-nav me-auto">${links.map(([h, t, k]) => `<li class="nav-item"><a class="nav-link ${k === active ? "active" : ""}" href="${h}">${t}</a></li>`).join("")}</ul>
      <div class="nav-right py-2 py-md-0"><button class="btn btn-sm btn-outline-light" id="btnTheme" type="button" title="Giao diện sáng/tối">🌓</button>${right}</div>
    </div></div>`;
  const out = $("#btnLogout");
  if (out) out.addEventListener("click", () => { Auth.logout(); location.href = "index.html"; });
  $("#btnTheme").addEventListener("click", () => {
    const t = document.documentElement.getAttribute("data-bs-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-bs-theme", t);
    try { localStorage.setItem("tw_theme", t); } catch (e) { /* bỏ qua */ }
  });
}

/* ---------- 7. XỬ LÝ ẢNH: nén + tính "dấu vân tay" để phát hiện ảnh trùng ---------- */
async function processImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("Không đọc được ảnh: " + file.name));
      i.src = url;
    });
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    const sc = Math.min(1, 1280 / Math.max(w0, h0));
    const c = document.createElement("canvas");
    c.width = Math.round(w0 * sc); c.height = Math.round(h0 * sc);
    const cx = c.getContext("2d");
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, c.width, c.height);
    cx.drawImage(img, 0, 0, c.width, c.height);
    const src = c.toDataURL("image/jpeg", 0.78);
    // aHash 8x8: ảnh giống nhau thì chuỗi bit gần giống nhau
    const s = document.createElement("canvas"); s.width = s.height = 8;
    const sx = s.getContext("2d"); sx.drawImage(img, 0, 0, 8, 8);
    const d = sx.getImageData(0, 0, 8, 8).data, g = [];
    for (let i = 0; i < 64; i++) g.push(d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11);
    const avg = g.reduce((a, b) => a + b) / 64;
    return { src, hash: g.map((v) => (v >= avg ? "1" : "0")).join(""), w: w0, h: h0, size: file.size, name: file.name };
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- 8. DỮ LIỆU MẪU (chỉ nạp lần đầu) ---------- */
function svgImg(emoji, c1, c2, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><text x="400" y="260" font-size="120" text-anchor="middle">${emoji}</text><text x="400" y="360" font-size="34" fill="#fff" text-anchor="middle" font-family="Arial">${label}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

/** Bài đã lưu từ trước khi chuyển HTML vào thư mục html/ còn trỏ ảnh "images/..." -> sửa thành "../images/..." */
async function fixImagePaths() {
  const posts = await DB.all("posts");
  for (const p of posts) {
    let changed = false;
    (p.images || []).forEach((im) => { if (im && typeof im.src === "string" && im.src.startsWith("images/")) { im.src = "../" + im.src; changed = true; } });
    if (changed) await DB.put("posts", p);
  }
}

async function seed() {
  await fixImagePaths();
  const users = await DB.all("users");
  if (!users.some((u) => u.role === "admin")) {
    await DB.put("users", { id: "admin", username: "admin", name: "Quản trị viên", role: "admin", pass: await Auth.hash("admin123"), createdAt: Date.now() });
  }
  if (localStorage.getItem("tw_seeded2")) return seedMore();
  const now = Date.now();
  const mk = (i, o) => ({
    id: "seed" + i, authorId: "admin", authorName: "Quản trị viên", role: "admin", status: "approved", reason: "",
    featured: false, views: 0, fires: [], flags: [], risk: "clean", createdAt: now - i * 3600e3, reviewedAt: now - i * 3600e3, addrMode: "new", provOld: null, ...o,
  });
  const samples = [
    mk(1, { title: "Homestay view đồi chè yên tĩnh (bài mẫu)", summary: "Căn nhà gỗ nhỏ giữa đồi chè, sáng ra có sương, tối có bếp lửa.",
      content: "Đây là bài mẫu để xem giao diện. Homestay nằm giữa đồi chè, phòng gỗ ấm cúng, có ban công nhìn ra thung lũng. Buổi sáng có thể đi dạo quanh đồi, buổi tối nướng đồ ngoài sân. Giá chỉ mang tính tham khảo.\n#homestay #doiche",
      provNew: "Lâm Đồng", local: "Phường Xuân Trường", cats: ["homestay"], price: 450000, tags: ["#homestay", "#doiche"], featured: true,
      images: [{ src: encodeURI("../images/homestay đồi chè.jpg"), hash: "01".repeat(32) }] }),
    mk(2, { title: "Quán bún chả đông khách giờ trưa (bài mẫu)", summary: "Chả nướng thơm, nước chấm vừa miệng, giá sinh viên.",
      content: "Đây là bài mẫu. Quán nằm trong một con hẻm nhỏ, giờ trưa khá đông nên nên đến sớm. Chả nướng than, nước chấm chua ngọt, rau sống tươi. Mỗi suất giá khoảng 60.000đ, giá có thể thay đổi.\n#anuong #bunCha",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["food"], price: 60000, tags: ["#anuong", "#buncha"],
      images: [{ src: encodeURI("../images/bún chả.jpg"), hash: "10".repeat(32) }] }),
    mk(3, { title: "Dạo Văn Miếu buổi sáng sớm cho đỡ đông (bài mẫu)", summary: "Không gian cổ kính, nhiều cây xanh, hợp đi chụp ảnh và tìm hiểu lịch sử.",
      content: "Đây là bài mẫu. Nên đi vào buổi sáng sớm để tránh đông người và có ánh sáng đẹp để chụp ảnh. Bên trong có nhiều khu vực để tham quan, mỗi khu có bảng giới thiệu. Mang giày thoải mái vì phải đi bộ nhiều.\n#vanhoa #dituch",
      provNew: "Hà Nội", local: "Phường Văn Miếu", cats: ["culture"], price: 30000, tags: ["#vanhoa", "#dituch"],
      images: [{ src: encodeURI("../images/văn miếu.jpg"), hash: "0011".repeat(16) }] }),
    mk(5, { title: "Săn mây trên đồi chè xanh mướt lúc bình minh (bài mẫu)", summary: "Đồi chè trải dài, không khí mát lành, hợp đi dạo và chụp ảnh.",
      content: "Đây là bài mẫu. Nên đến từ sáng sớm để thấy sương còn đọng trên lá chè và có ánh nắng đẹp để chụp ảnh. Đường đi giữa các luống chè khá bằng phẳng, mang giày thoải mái và áo khoác mỏng. Vào cổng thường miễn phí, một số điểm có thu phí gửi xe.\n#sanmay #checkin",
      provNew: "Lâm Đồng", local: "Phường Xuân Trường", cats: ["fun"], price: 0, tags: ["#sanmay", "#checkin"],
      images: [{ src: encodeURI("../images/săn mây.jpg"), hash: "0f0f".repeat(16) }] }),
    mk(6, { title: "Dạo quanh đồi chè xanh mướt (bài mẫu)", summary: "Những luống chè uốn lượn, hợp đi dạo, chụp ảnh và uống trà tại chỗ.",
      content: "Đây là bài mẫu. Đồi chè rộng, có đường mòn nhỏ giữa các luống chè nên đi bộ khá dễ. Nên đi vào buổi sáng hoặc chiều muộn cho mát và lên ảnh đẹp. Mang theo nước và mũ nón.\n#doiche #thiennhien",
      provNew: "Lâm Đồng", local: "Phường Xuân Trường", cats: ["fun"], price: 0, tags: ["#doiche", "#thiennhien"],
      images: [{ src: encodeURI("../images/đồi chè.jpg"), hash: "f0f0".repeat(16) }] }),
    mk(4, { title: "Chợ nổi buổi sớm trên sông, đi thuyền ngắm bình minh (bài mẫu)", summary: "Chờ duyệt: bài mẫu của người dùng để quản trị viên thử bấm duyệt.",
      content: "Đây là bài mẫu đang chờ duyệt. Nên đi thuyền từ sáng sớm để thấy nhiều ghe bán hàng nhất. Có thể ăn sáng ngay trên thuyền, mang theo áo khoác mỏng vì gió sông khá mát.\n#chonoi #saomai",
      provNew: "Cần Thơ", local: "Phường Cái Răng", cats: ["fun", "food"], price: 150000, tags: ["#chonoi", "#saomai"],
      authorId: "demo", authorName: "Người dùng mẫu", role: "user", status: "pending", reviewedAt: null,
      images: [{ src: svgImg("🛶", "#1098ad", "#1864ab", "Chợ nổi (mẫu)"), hash: "00001111".repeat(8) }] }),
  ];
  for (const p of samples) await DB.put("posts", p);
  localStorage.setItem("tw_seeded2", "1");
  await seedMore();
}


/** Bài mẫu bổ sung từ các ảnh có sẵn trong thư mục images/ (nạp 1 lần, không đụng bài cũ) */
async function seedMore() {
  if (localStorage.getItem("tw_seeded3")) return seedMore2();
  const now = Date.now();
  const mk = (i, o) => ({
    id: "seed" + i, authorId: "admin", authorName: "Quản trị viên", role: "admin", status: "approved", reason: "",
    featured: false, views: 0, fires: [], flags: [], risk: "clean", createdAt: now - i * 3600e3, reviewedAt: now - i * 3600e3, addrMode: "new", provOld: null, ...o,
  });
  const more = [
    mk(7, { title: "Leo Hang Múa ngắm hoàng hôn trên đỉnh núi (bài mẫu)", summary: "Hàng trăm bậc đá dẫn lên đỉnh, nhìn xuống cánh đồng và dòng sông uốn lượn.",
      content: "Đây là bài mẫu. Hang Múa nổi tiếng với con đường đá dẫn lên đỉnh núi, trên cùng có chùa nhỏ nhìn ra toàn cảnh Tam Cốc. Nên lên vào chiều muộn để ngắm hoàng hôn, mang giày bám tốt và nước uống vì bậc thang khá dốc. Giá vé chỉ mang tính tham khảo.\n#hangmua #ninhbinh",
      provNew: "Ninh Bình", local: "Phường Hoa Lư", cats: ["fun", "culture"], price: 100000, tags: ["#hangmua", "#ninhbinh"],
      images: [{ src: encodeURI("../images/Hang Múa NB.jpg"), hash: "7070707070707070707070707070707070707070707070707070707070707070" }] }),
    mk(8, { title: "Lâu đài kiểu châu Âu giữa đồi chè Tam Đảo (bài mẫu)", summary: "Tòa lâu đài mái nhọn nổi bật trên nền trời, rất hợp chụp ảnh check-in.",
      content: "Đây là bài mẫu. Tòa lâu đài mang phong cách châu Âu cổ điển, nằm trên đồi cao nên nhìn từ xa rất nổi bật, nhất là lúc chiều tà. Nên đi sớm để tránh đông và hỏi trước giờ mở cửa, giá vé nếu có.\n#tamdao #checkin",
      provNew: "Phú Thọ", local: "Xã Tam Đảo", cats: ["fun"], price: 0, tags: ["#tamdao", "#checkin"],
      images: [{ src: encodeURI("../images/Lâu đài Tam Đảo.jpg"), hash: "8080808080808080808080808080808080808080808080808080808080808080" }] }),
    mk(9, { title: "Mực nướng than hoa ăn kèm muối ớt xanh (bài mẫu)", summary: "Mực tươi nướng trên than, thơm lừng, chấm muối ớt là hết ý.",
      content: "Đây là bài mẫu. Mực được nướng trên bếp than cho thơm và giữ độ ngọt, thường ăn kèm muối ớt xanh hoặc tương ớt. Nên chọn quán đông khách để mực tươi, hỏi giá trước khi gọi vì mực tính theo cân. Giá chỉ tham khảo.\n#anuong #haisan",
      provNew: "Khánh Hòa", local: "Phường Nha Trang", cats: ["food"], price: 150000, tags: ["#anuong", "#haisan"],
      images: [{ src: encodeURI("../images/Mực nướng.jpg"), hash: "9090909090909090909090909090909090909090909090909090909090909090" }] }),
    mk(10, { title: "Vịt quay da giòn thái lát ăn kèm rau (bài mẫu)", summary: "Da vịt vàng bóng, thịt mềm, thái lát đẹp mắt, hợp đi nhóm.",
      content: "Đây là bài mẫu. Vịt quay có lớp da giòn, thịt mềm, thường ăn với bánh cuốn hoặc rau sống và nước sốt riêng. Một đĩa đủ cho 2–3 người ăn nhẹ. Giá có thể thay đổi theo quán.\n#anuong #vitquay",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["food"], price: 250000, tags: ["#anuong", "#vitquay"],
      images: [{ src: encodeURI("../images/Vịt Quay Bắc Kinh.jpg"), hash: "a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0" }] }),
    mk(11, { title: "Xôi mặn đủ vị: thịt kho, chả, ruốc, lạp xưởng (bài mẫu)", summary: "Bát xôi nóng ăn sáng, topping đầy đặn, giá bình dân.",
      content: "Đây là bài mẫu. Xôi mặn được ăn kèm thịt kho, trứng, chả, ruốc và lạp xưởng, thêm chén dưa chuột chua cho đỡ ngán. Quán thường đông vào sáng sớm nên nên đi sớm. Mỗi bát khoảng 35.000đ, giá có thể thay đổi.\n#anuong #xoi",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["food"], price: 35000, tags: ["#anuong", "#xoi"],
      images: [{ src: encodeURI("../images/xôi Bắc.jpg"), hash: "b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0" }, { src: encodeURI("../images/Xôi Bắc 2.jpg"), hash: "b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1" }] }),
    mk(12, { title: "Chùa Bái Đính và ngọn bảo tháp giữa núi non (bài mẫu)", summary: "Quần thể chùa rộng, bảo tháp cao nổi bật, cảnh đẹp nhất lúc sáng sớm có sương.",
      content: "Đây là bài mẫu. Quần thể chùa rất rộng nên cần đi bộ khá nhiều hoặc đi xe điện trong khuôn viên. Nên mặc trang phục kín đáo, đi giày thoải mái và đến sớm để tránh đông. Mức phí tham quan và xe điện có thể thay đổi.\n#baidinh #chua",
      provNew: "Ninh Bình", local: "Xã Gia Viễn", cats: ["culture", "fun"], price: 0, tags: ["#baidinh", "#chua"],
      images: [{ src: encodeURI("../images/chùa Bái Đính.jpg"), hash: "c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0" }] }),
    mk(13, { title: "Viếng Lăng Bác: lưu ý giờ mở cửa và trang phục (bài mẫu)", summary: "Công trình trang nghiêm giữa quảng trường Ba Đình, khuôn viên xanh mát.",
      content: "Đây là bài mẫu. Khi vào viếng cần ăn mặc lịch sự, giữ trật tự và làm theo hướng dẫn của lực lượng bảo vệ. Lăng có thời gian mở cửa nhất định trong tuần nên hãy kiểm tra thông tin chính thức trước khi đi.\n#vanhoa #hanoi",
      provNew: "Hà Nội", local: "Phường Ba Đình", cats: ["culture"], price: 0, tags: ["#vanhoa", "#hanoi"],
      images: [{ src: encodeURI("../images/lăng bác.jpg"), hash: "d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0d0" }] }),
    mk(14, { title: "Sườn xào chua ngọt đậm đà ăn với cơm nóng (bài mẫu)", summary: "Sườn bóng sốt chua ngọt, thơm mùi hành, rất hao cơm.",
      content: "Đây là bài mẫu. Sườn được xào với sốt chua ngọt cho đến khi sệt lại và bám đều miếng thịt, rắc thêm rau mùi cho thơm. Hợp ăn cơm nhà hoặc cơm văn phòng. Giá một phần khoảng 80.000đ, chỉ mang tính tham khảo.\n#anuong #suonxao",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["food"], price: 80000, tags: ["#anuong", "#suonxao"],
      images: [{ src: encodeURI("../images/sườn xào chua ngọt.jpg"), hash: "e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0" }] }),
    mk(15, { title: "Đà Lạt sáng sớm phủ sương mờ nhìn từ trên cao (bài mẫu)", summary: "Thành phố nhỏ ẩn hiện trong sương, mát lạnh và rất yên tĩnh.",
      content: "Đây là bài mẫu. Buổi sáng sớm Đà Lạt thường có sương mỏng, nhìn từ điểm cao thấy rõ những mái nhà và tháp ăng-ten. Nên mang áo ấm và dậy sớm để đón khung cảnh đẹp nhất.\n#dalat #sanmay",
      provNew: "Lâm Đồng", local: "Phường Xuân Hương", cats: ["fun"], price: 0, tags: ["#dalat", "#sanmay"],
      images: [{ src: encodeURI("../images/Đà Lạt.jpg"), hash: "f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0" }] }),
    mk(16, { title: "Nhà thờ Lớn Hà Nội với kiến trúc Gothic cổ kính (bài mẫu)", summary: "Mặt tiền đá rêu phong, cửa sổ hoa hồng nổi bật, hợp chụp ảnh phố cổ.",
      content: "Đây là bài mẫu. Nhà thờ có kiến trúc Gothic với hai tháp chuông và cửa sổ kính hoa hồng. Khi vào cần giữ trật tự và ăn mặc lịch sự, vì đây là nơi sinh hoạt tôn giáo. Giờ mở cửa cho khách tham quan có thể thay đổi.\n#vanhoa #nhathoLon",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["culture"], price: 0, tags: ["#vanhoa", "#nhathoLon"],
      images: [{ src: encodeURI("../images/đền thờ.jpg"), hash: "100100100100100100100100100100100100100100100100100100100100100100100100100100100100100100100100" }] }),
  ];
  for (const p of more) await DB.put("posts", p);
  localStorage.setItem("tw_seeded3", "1");
  await seedMore2();
}

/** Bài mẫu từ các ảnh bổ sung (nạp 1 lần, không đụng bài cũ) */
async function seedMore2() {
  if (localStorage.getItem("tw_seeded4")) return;
  const now = Date.now();
  const mk = (i, o) => ({
    id: "seed" + i, authorId: "admin", authorName: "Quản trị viên", role: "admin", status: "approved", reason: "",
    featured: false, views: 0, fires: [], flags: [], risk: "clean", createdAt: now - i * 3600e3, reviewedAt: now - i * 3600e3, addrMode: "new", provOld: null, ...o,
  });
  const more = [
    mk(17, { title: "Bánh xèo miền Tây giòn rụm cuốn rau rừng (bài mẫu)", summary: "Vỏ vàng giòn, nhân tôm thịt, chấm nước mắm chua ngọt.",
      content: "Đây là bài mẫu. Bánh xèo được đổ giòn, ăn kèm rau sống và cuốn bằng bánh tráng hoặc lá cải. Một phần thường đủ cho 2 người ăn nhẹ. Giá chỉ mang tính tham khảo.\n#anuong #banhxeo",
      provNew: "TP. Hồ Chí Minh", local: "Phường Sài Gòn", cats: ["food"], price: 60000, tags: ['#anuong', '#banhxeo'],
      images: [{ src: encodeURI("../images/Bánh Xèo miền Tây.jpg"), hash: "1111111111111111111111111111111111111111111111111111111111111111" }] }),
    mk(18, { title: "Bánh bao Thuý Đỗ nhiều nhân, ăn sáng no bụng (bài mẫu)", summary: "Bánh bao to, nhân trứng cút, thịt, xúc xích và nhiều vị khác.",
      content: "Đây là bài mẫu. Bánh bao có nhiều loại nhân như thịt trứng, nhân ngọt và nhân đặc biệt, hấp nóng bán trong ngày. Nên đi sớm vì dễ hết các vị được ưa chuộng. Mỗi cái khoảng 25.000đ, giá có thể thay đổi.\n#anuong #banhbao",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["food"], price: 25000, tags: ['#anuong', '#banhbao'],
      images: [{ src: encodeURI("../images/Bánh bao Thuý Đỗ.jpg"), hash: "2222222222222222222222222222222222222222222222222222222222222222" }] }),
    mk(19, { title: "Bánh đa trộn rau muống và thịt gà, đậm đà (bài mẫu)", summary: "Sợi bánh đa mềm dai trộn cùng rau, thịt và hành phi thơm.",
      content: "Đây là bài mẫu. Bánh đa trộn được ăn kèm rau muống, thịt và hành phi, có chén nước dùng nóng đi cùng. Hợp bữa sáng hoặc bữa trưa nhẹ. Giá khoảng 40.000đ một tô, chỉ mang tính tham khảo.\n#anuong #banhda",
      provNew: "Hải Phòng", local: "Phường Hồng Bàng", cats: ["food"], price: 40000, tags: ['#anuong', '#banhda'],
      images: [{ src: encodeURI("../images/Bánh đa trộn.jpg"), hash: "3333333333333333333333333333333333333333333333333333333333333333" }] }),
    mk(20, { title: "Cơm cháy Ninh Bình giòn tan, ăn kèm ruốc (bài mẫu)", summary: "Miếng cơm cháy vàng giòn, ăn không hay chan sốt đều ngon.",
      content: "Đây là bài mẫu. Cơm cháy được chiên giòn, thường ăn kèm ruốc hoặc chan sốt thịt. Đây cũng là món quà mua về phổ biến của khách đến Ninh Bình. Giá một đĩa khoảng 70.000đ, có thể thay đổi theo quán.\n#anuong #comchay #ninhbinh",
      provNew: "Ninh Bình", local: "Phường Hoa Lư", cats: ["food"], price: 70000, tags: ['#anuong', '#comchay', '#ninhbinh'],
      images: [{ src: encodeURI("../images/Cơm cháy Ninh Bình.jpg"), hash: "4444444444444444444444444444444444444444444444444444444444444444" }] }),
    mk(21, { title: "Gà ủ muối da vàng óng, thịt thơm ngọt (bài mẫu)", summary: "Gà luộc ủ muối, da vàng, chấm muối chanh ớt rất đưa cơm.",
      content: "Đây là bài mẫu. Gà được ủ muối cho thấm vị rồi chặt miếng, ăn kèm rau thơm và muối tiêu chanh. Món thích hợp cho bữa ăn gia đình hoặc nhóm bạn. Giá nguyên con khoảng 350.000đ, chỉ tham khảo.\n#anuong #gaumuoi",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["food"], price: 350000, tags: ['#anuong', '#gaumuoi'],
      images: [{ src: encodeURI("../images/Gà ủ muối.jpg"), hash: "5555555555555555555555555555555555555555555555555555555555555555" }] }),
    mk(22, { title: "Lẩu bò nhúng đủ loại thịt và rau (bài mẫu)", summary: "Mâm lẩu bò đầy đặn, thịt tươi thái mỏng, nước dùng đậm vị.",
      content: "Đây là bài mẫu. Mâm lẩu gồm nhiều phần thịt bò, đậu phụ, rau và nấm, hợp đi nhóm 3–4 người. Nên gọi vừa đủ rồi thêm dần để thịt luôn tươi. Giá khoảng 400.000đ cho cả mâm, chỉ tham khảo.\n#anuong #laubo",
      provNew: "Hà Nội", local: "Phường Cầu Giấy", cats: ["food"], price: 400000, tags: ['#anuong', '#laubo'],
      images: [{ src: encodeURI("../images/Lẩu bò Wang.jpg"), hash: "6666666666666666666666666666666666666666666666666666666666666666" }] }),
    mk(23, { title: "Mèn mén Lào Cai, món ăn của người vùng cao (bài mẫu)", summary: "Món bột ngô hấp ăn cùng canh nóng, mang hương vị núi rừng.",
      content: "Đây là bài mẫu. Mèn mén làm từ bột ngô xay, hấp chín tơi, thường ăn kèm canh hoặc thịt xào. Đây là món quen thuộc của người dân tộc vùng cao. Giá khoảng 30.000đ một phần, chỉ tham khảo.\n#anuong #menmen #laocai",
      provNew: "Lào Cai", local: "Phường Lào Cai", cats: ["food","culture"], price: 30000, tags: ['#anuong', '#menmen', '#laocai'],
      images: [{ src: encodeURI("../images/Mèn mén Lào Cai.jpg"), hash: "7777777777777777777777777777777777777777777777777777777777777777" }] }),
    mk(24, { title: "Nem chua rán Tạm Thương, ăn kèm xoài chấm tương (bài mẫu)", summary: "Nem rán vàng giòn, khoai chiên và xoài xanh chua nhẹ.",
      content: "Đây là bài mẫu. Nem chua rán ăn nóng với khoai tây chiên, xoài và nước chấm đặc trưng, rất hợp ngồi nhâm nhi cùng bạn bè. Giá khoảng 55.000đ một đĩa, chỉ mang tính tham khảo.\n#anuong #nemchua",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["food"], price: 55000, tags: ['#anuong', '#nemchua'],
      images: [{ src: encodeURI("../images/Nem chua rán 36 ngõ Tạm Thương.jpg"), hash: "8888888888888888888888888888888888888888888888888888888888888888" }] }),
    mk(25, { title: "Săn mây Tà Xùa trên biển mây trắng xóa (bài mẫu)", summary: "Đứng trên đỉnh núi nhìn biển mây dưới chân, cảnh rất ấn tượng.",
      content: "Đây là bài mẫu. Tà Xùa nổi tiếng với biển mây, đẹp nhất vào sáng sớm khi trời quang. Nên mang áo ấm, giày bám tốt và đi cùng người quen đường vì sống lưng khủng long khá hẹp. Chi phí chủ yếu là đi lại và lưu trú.\n#taxua #sanmay",
      provNew: "Sơn La", local: "Xã Tà Xùa", cats: ["fun"], price: 0, tags: ['#taxua', '#sanmay'],
      images: [{ src: encodeURI("../images/Săn mây Tà Xùa.jpg"), hash: "9999999999999999999999999999999999999999999999999999999999999999" }] }),
    mk(26, { title: "Thịt dê tái chanh ăn kèm rau thơm, Ninh Bình (bài mẫu)", summary: "Dê tái mềm, ăn cùng rau thơm và chén mắm gừng cay nhẹ.",
      content: "Đây là bài mẫu. Thịt dê tái chanh ăn với lá mơ, rau thơm và nước chấm gừng. Món thường dùng trong các bữa tụ tập, nên hỏi giá theo cân trước khi gọi. Giá khoảng 250.000đ một đĩa, chỉ tham khảo.\n#anuong #thitde",
      provNew: "Ninh Bình", local: "Phường Phủ Lý", cats: ["food"], price: 250000, tags: ['#anuong', '#thitde'],
      images: [{ src: encodeURI("../images/Thịt dê Hà Nam.jpg"), hash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }] }),
    mk(27, { title: "Bún thang Hà Nội thanh nhẹ, nhiều topping (bài mẫu)", summary: "Nước dùng trong, trứng thái sợi, giò, nấm và thịt gà đẹp mắt.",
      content: "Đây là bài mẫu. Bún thang có nước dùng ngọt thanh nấu từ xương và tôm khô, kèm trứng tráng thái chỉ, giò lụa và thịt gà xé. Hợp bữa sáng. Giá khoảng 50.000đ một tô, chỉ mang tính tham khảo.\n#anuong #bunthang",
      provNew: "Hà Nội", local: "Phường Hoàn Kiếm", cats: ["food"], price: 50000, tags: ['#anuong', '#bunthang'],
      images: [{ src: encodeURI("../images/bún thang.jpg"), hash: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }] }),
    mk(28, { title: "Homestay Hải Phòng giữa rừng thông bên hồ nhỏ (bài mẫu)", summary: "Nhà gỗ yên tĩnh có hồ, cầu gỗ và thuyền nhỏ, hợp nghỉ cuối tuần.",
      content: "Đây là bài mẫu. Homestay có nhà gỗ nhìn ra hồ, bao quanh là cây xanh nên rất yên tĩnh. Nên đặt phòng trước vào cuối tuần và hỏi rõ giờ nhận, trả phòng. Giá một đêm khoảng 900.000đ, có thể thay đổi theo mùa.\n#homestay #haiphong",
      provNew: "Hải Phòng", local: "Đặc khu Cát Hải", cats: ["homestay"], price: 900000, tags: ['#homestay', '#haiphong'],
      images: [{ src: encodeURI("../images/homestay Hải Phòng.jpg"), hash: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc" }] }),
    mk(29, { title: "Homestay Vũng Tàu phong cách Địa Trung Hải trắng xanh (bài mẫu)", summary: "Tường trắng, cửa vòm xanh, rất hợp chụp ảnh check-in.",
      content: "Đây là bài mẫu. Homestay xây theo phong cách Địa Trung Hải với tông trắng và xanh, có sân nhỏ trồng cọ. Phòng nhìn ra khoảng sân nắng nên chụp ảnh đẹp nhất vào buổi sáng. Giá một đêm khoảng 700.000đ, chỉ tham khảo.\n#homestay #vungtau #checkin",
      provNew: "TP. Hồ Chí Minh", local: "Phường Vũng Tàu", cats: ["homestay","fun"], price: 700000, tags: ['#homestay', '#vungtau', '#checkin'],
      images: [{ src: encodeURI("../images/homestay Vũng Tàu.jpg"), hash: "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd" }] }),
    mk(30, { title: "Nem nướng Nha Trang cuốn bánh tráng, nước chấm đặc trưng (bài mẫu)", summary: "Nem nướng thơm, cuốn cùng rau sống và bún, chấm nước tương đậm.",
      content: "Đây là bài mẫu. Nem nướng được cuốn với bánh tráng, rau sống, dưa leo, xoài và chấm nước sốt đặc trưng. Một suất đủ cho 1–2 người. Giá khoảng 80.000đ, có thể thay đổi theo quán.\n#anuong #nemnuong",
      provNew: "Khánh Hòa", local: "Phường Nha Trang", cats: ["food"], price: 80000, tags: ['#anuong', '#nemnuong'],
      images: [{ src: encodeURI("../images/nem nướng Nha Trang.jpg"), hash: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee" }] }),
  ];
  for (const p of more) await DB.put("posts", p);
  localStorage.setItem("tw_seeded4", "1");
}

/** Ảnh mẫu chưa được chép vào thư mục images/ thì hiện ảnh thay thế thay vì ảnh vỡ */
document.addEventListener("error", (e) => {
  const t = e.target;
  if (t && t.tagName === "IMG" && !t.dataset.fb) { t.dataset.fb = "1"; t.src = svgImg("🖼️", "#b8996a", "#7a6244", "Chưa có ảnh"); }
}, true);

/** Mọi trang chờ `ready` xong rồi mới đọc dữ liệu */
const ready = seed().catch((e) => {
  console.error(e);
  alert("Trình duyệt không mở được IndexedDB (đang ở chế độ ẩn danh?). Hãy dùng cửa sổ thường.");
});
