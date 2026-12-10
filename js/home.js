/* ===== Trang chủ: danh sách bài + bộ lọc + chi tiết + báo cáo ===== */
(async function () {
  await ready;
  renderNav("home");

  let posts = [];
  const f = { q: "", mode: "new", prov: "", local: "", cats: [], price: "all", hot: false, sort: "new", shown: CFG.pageSize };
  const isHot = (p) => p.featured || (p.fires || []).length >= CFG.hotFires;
  const hotScore = (p) => (p.featured ? 1000 : 0) + (p.fires || []).length * 10 + (p.views || 0);
  const fmtShort = (t) => { const d = new Date(t), z = (n) => String(n).padStart(2, "0"); return `${z(d.getDate())}/${z(d.getMonth() + 1)}/${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())}`; };
  let tab = "new";
  const locText = (p) => [p.local, p.provNew].filter(Boolean).join(", ");

  /* ---------- bộ lọc ---------- */
  function buildFilters() {
    fillProvinces($("#fProv"), f.mode, "Tất cả tỉnh/thành");
    $("#catBox").innerHTML = Object.entries(CATS).map(([k, c]) =>
      `<div class="form-check"><input class="form-check-input fcat" type="checkbox" id="c_${k}" value="${k}"><label class="form-check-label" for="c_${k}">${c.icon} ${esc(c.label)}</label></div>`).join("") +
      `<div class="form-check"><input class="form-check-input" type="checkbox" id="c_hot"><label class="form-check-label" for="c_hot">🔥 Nổi bật</label></div>`;
    $("#fPrice").innerHTML = PRICES.map((p) => `<option value="${p.k}">${esc(p.label)}</option>`).join("");
    $("#rules").innerHTML = [
      `Ảnh: ${CFG.limits.imgMin}–${CFG.limits.imgMax} ảnh, mỗi ảnh ≤ ${CFG.limits.imgMaxMB}MB`,
      `Nội dung: ${CFG.limits.contentMin}–${CFG.limits.contentMax} ký tự`,
      `Tối đa ${CFG.limits.tagsMax} hashtag`,
      "Không từ ngữ tục tĩu, xúc phạm, kỳ thị, phản động, bạo động, nội dung người lớn",
      "Không link lạ, không chép nội dung đã có",
    ].map((t) => `<li>${esc(t)}</li>`).join("");
    $("#rReason").innerHTML = REPORT_REASONS.map((r) => `<option>${esc(r)}</option>`).join("");
  }

  function match(p) {
    if (f.q && !norm([p.title, p.summary, p.content, (p.tags || []).join(" "), p.local, p.provNew, p.provOld].join(" ")).includes(norm(f.q))) return false;
    if (f.prov) {
      if (f.mode === "new") { if (p.provNew !== f.prov) return false; }
      else if (p.provOld ? p.provOld !== f.prov : p.provNew !== newOf(f.prov)) return false;
    }
    if (f.local && !norm(p.local || "").includes(norm(f.local))) return false;
    if (f.cats.length && !f.cats.some((c) => (p.cats || []).includes(c))) return false;
    if (f.price !== "all") {
      if (p.price == null) return false;
      const r = PRICES.find((x) => x.k === f.price);
      if (p.price < r.min || (r.max != null && p.price >= r.max)) return false;
    }
    if (f.hot && !isHot(p)) return false;
    return true;
  }

  /* ---------- vẽ danh sách ---------- */
  function render() {
    const list = posts.filter(match).sort((a, b) => {
      if (f.sort === "hot") return hotScore(b) - hotScore(a);
      if (f.sort === "asc") return (a.price ?? Infinity) - (b.price ?? Infinity);
      if (f.sort === "desc") return (b.price ?? -1) - (a.price ?? -1);
      return b.createdAt - a.createdAt;
    });
    $("#countText").textContent = `${list.length} bài viết`;
    renderHero();
    const shown = list.slice(0, f.shown);
    // 1) Thẻ bài mẫu viết sẵn trong HTML: chỉ ẩn/hiện và đặt thứ tự bằng CSS (không vẽ lại ảnh)
    const statics = new Map($$("#postList [data-static]").map((el) => [el.dataset.id, el]));
    statics.forEach((el, id) => {
      const i = shown.findIndex((p) => p.id === id), p = posts.find((x) => x.id === id);
      el.classList.toggle("d-none", i < 0);
      el.style.order = i;
      if (p) { el.querySelector(".js-hot").classList.toggle("d-none", !isHot(p)); el.querySelector(".js-time").textContent = fmtShort(p.createdAt); }
    });
    // 2) Bài do người dùng đăng (ảnh lưu trong trình duyệt) thì JS vẽ thêm
    $("#dynPosts").innerHTML = shown.filter((p) => !statics.has(p.id)).map((p) => `
      <div class="col-12 col-sm-6" style="order:${shown.indexOf(p)}"><div class="card post-card" data-id="${esc(p.id)}">
        <div class="position-relative">
          <img class="cover card-img-top" src="${p.images[0].src}" alt="" loading="lazy">
          ${isHot(p) ? `<span class="badge hot position-absolute top-0 start-0 m-2">🔥 Nổi bật</span>` : ""}
          ${p.images.length > 1 ? `<span class="badge bg-dark position-absolute bottom-0 end-0 m-2">🖼 ${p.images.length}</span>` : ""}
        </div>
        <div class="card-body p-2">
          <h6 class="card-title clamp2 mb-1">${esc(p.title)}</h6>
          <div class="small text-muted mb-1">📍 ${esc(locText(p))}</div>
          <div class="small text-muted mb-1">🕒 ${fmtShort(p.createdAt)}</div>
          <p class="small clamp2 mb-2">${esc(p.summary)}</p>
          <div class="d-flex justify-content-between align-items-center">
            <span class="fw-semibold text-danger small">${p.price != null ? money(p.price) : ""}</span>
            <span class="small">${(p.cats || []).map((c) => CATS[c] ? CATS[c].icon : "").join(" ")}</span>
          </div>
        </div></div></div>`).join("");
    $("#emptyMsg").classList.toggle("d-none", shown.length > 0);
    $("#btnMore").classList.toggle("d-none", list.length <= f.shown);
    renderSide();
  }

  function renderSide() {
    const src = tab === "hot" ? posts.filter(isHot).sort((a, b) => hotScore(b) - hotScore(a))
      : tab === "views" ? [...posts].sort((a, b) => (b.views || 0) - (a.views || 0))
      : [...posts].sort((a, b) => b.createdAt - a.createdAt);
    const top = src.slice(0, 5);
    const meta = (p) => (tab === "views" ? "👁 " + (p.views || 0) : fmtShort(p.createdAt));
    // Mục có ảnh viết sẵn trong HTML: chỉ đặt thứ tự + ẩn/hiện
    const ids = new Set();
    $$("#hotList .mini-item[data-id]").forEach((el) => {
      ids.add(el.dataset.id);
      const i = top.findIndex((p) => p.id === el.dataset.id);
      el.classList.toggle("d-none", i < 0); el.style.order = i;
      if (i >= 0) el.querySelector(".js-meta").textContent = meta(top[i]);
    });
    // Bài do người dùng đăng (ảnh lưu trong trình duyệt) thì JS vẽ thêm
    $("#sideDyn").innerHTML = top.filter((p) => !ids.has(p.id)).map((p) =>
      `<div class="mini-item d-flex gap-2 p-1 rounded mb-1" data-id="${esc(p.id)}" style="order:${top.indexOf(p)}"><img src="${p.images[0].src}" width="56" height="56" class="rounded" style="object-fit:cover" alt=""><div><div class="small clamp2">${esc(p.title)}</div><div class="small text-muted">${meta(p)}</div></div></div>`).join("");
    $("#sideEmpty").classList.toggle("d-none", top.length > 0);
    const count = {};
    posts.forEach((p) => (p.tags || []).forEach((t) => (count[t] = (count[t] || 0) + 1)));
    const tags = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 12);
    $("#tagCloud").innerHTML = tags.length ? tags.map(([t, n]) => `<span class="tag me-2" data-tag="${esc(t)}">${esc(t)} <small class="text-muted">${n}</small></span>`).join("") : `<span class="small text-muted">Chưa có hashtag.</span>`;
    $$("#tagCloud .tag").forEach((el) => el.addEventListener("click", () => setSearch(el.dataset.tag)));
  }

  $("#hotList").addEventListener("click", (e) => { const c = e.target.closest(".mini-item"); if (c) openDetail(c.dataset.id); });
  $("#hero").addEventListener("click", (e) => { const c = e.target.closest("[data-id]"); if (c) openDetail(c.dataset.id); });
  $("#postList").addEventListener("click", (e) => { const c = e.target.closest(".post-card"); if (c) openDetail(c.dataset.id); });

  /* ---------- khối bài nổi bật đầu trang (kiểu trang báo) ---------- */
  function renderHero() {
    const filtering = f.q || f.prov || f.local || f.cats.length || f.price !== "all" || f.hot;
    $("#hero").classList.toggle("d-none", !!filtering);
    $$("#hero [data-id]").forEach((el) => {
      const p = posts.find((x) => x.id === el.dataset.id);
      el.classList.toggle("d-none", !p);
      if (!p) return;
      const t = el.querySelector(".js-time"), h = el.querySelector(".js-hot");
      if (t) t.textContent = fmtShort(p.createdAt);
      if (h) h.classList.toggle("d-none", !isHot(p));
    });
  }

  $("#sideTabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]"); if (!b) return;
    tab = b.dataset.tab;
    $$("#sideTabs .nav-link").forEach((x) => x.classList.toggle("active", x === b));
    renderSide();
  });

  function setSearch(q) { f.q = q; f.shown = CFG.pageSize; $("#fSearch").value = q; bootstrap.Modal.getInstance($("#detailModal"))?.hide(); render(); }

  /* ---------- chi tiết bài ---------- */
  const detail = new bootstrap.Modal($("#detailModal"));
  let current = null;
  async function openDetail(id) {
    const p = posts.find((x) => x.id === id);
    if (!p) return;
    current = p;
    if (!sessionStorage.getItem("seen_" + id)) { sessionStorage.setItem("seen_" + id, "1"); p.views = (p.views || 0) + 1; await DB.put("posts", p); }
    $("#dTitle").textContent = p.title;
    const slides = p.images.map((im, i) => `<div class="carousel-item ${i ? "" : "active"}"><img class="detail-img" src="${im.src}" alt=""></div>`).join("");
    const multi = p.images.length > 1;
    const body = esc(p.content).replace(/\n/g, "<br>").replace(/(?<![&\p{L}\p{N}_])#([\p{L}\p{N}_]+)/gu, '<span class="tag" data-tag="#$1">#$1</span>');
    $("#dBody").innerHTML = `
      <div id="car" class="carousel slide mb-3"><div class="carousel-inner">${slides}</div>
        ${multi ? `<button class="carousel-control-prev" data-bs-target="#car" data-bs-slide="prev"><span class="carousel-control-prev-icon"></span></button>
        <button class="carousel-control-next" data-bs-target="#car" data-bs-slide="next"><span class="carousel-control-next-icon"></span></button>` : ""}</div>
      <div class="d-flex flex-wrap gap-2 mb-2">
        ${(p.cats || []).map((c) => CATS[c] ? `<span class="badge bg-primary">${CATS[c].icon} ${esc(CATS[c].label)}</span>` : "").join("")}
        ${isHot(p) ? `<span class="badge hot">🔥 Nổi bật</span>` : ""}
      </div>
      <p class="mb-1">📍 ${esc(locText(p))}${p.provOld && p.addrMode === "old" ? ` <span class="text-muted small">(địa chỉ cũ: ${esc(p.provOld)})</span>` : ""}</p>
      <p class="mb-2">💰 Giá tham khảo: <strong>${money(p.price)}</strong></p>
      <p class="fw-semibold text-secondary">${esc(p.summary)}</p>
      <div>${body}</div>
      <hr><div class="small text-muted">Đăng bởi ${esc(p.authorName)} · ${fmtDate(p.createdAt)} · 👁 ${p.views || 0}</div>`;
    $$("#dBody .tag").forEach((el) => el.addEventListener("click", () => setSearch(el.dataset.tag)));
    if (multi) new bootstrap.Carousel("#car", { interval: 3500, ride: "carousel" }); // trình chiếu ảnh tự động
    $("#fireN").textContent = (p.fires || []).length;
    const s = Auth.current();
    $("#btnFire").classList.toggle("active", !!(s && (p.fires || []).includes(s.id)));
    detail.show();
  }

  $("#btnFire").addEventListener("click", async () => {
    const s = Auth.current();
    if (!s) return toast("Hãy đăng nhập để thả 🔥.", "warning");
    const p = current, i = (p.fires = p.fires || []).indexOf(s.id);
    i >= 0 ? p.fires.splice(i, 1) : p.fires.push(s.id);
    await DB.put("posts", p);
    $("#fireN").textContent = p.fires.length;
    $("#btnFire").classList.toggle("active", i < 0);
    notifyChange(); render();
  });

  /* ---------- báo cáo bài / báo cáo trang ---------- */
  const reportModal = new bootstrap.Modal($("#reportModal"));
  let target = null;
  function openReport(type, id, title) {
    target = { type, id, title };
    $("#rTitle").textContent = type === "page" ? "Báo cáo trang web" : "Báo cáo bài viết";
    $("#rNote").value = "";
    detail.hide(); reportModal.show();
  }
  $("#btnReportPost").addEventListener("click", () => openReport("post", current.id, current.title));
  $("#btnReportPage").addEventListener("click", () => openReport("page", "site", "Toàn trang"));
  $("#reportForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const rid = reporterId(), s = Auth.current();
    const old = (await DB.all("reports")).find((r) => r.reporterId === rid && r.targetId === target.id && r.status === "new");
    if (old) { reportModal.hide(); return toast("Bạn đã báo cáo mục này, quản trị viên sẽ xem xét.", "info"); }
    await DB.put("reports", { id: uid(), type: target.type, targetId: target.id, targetTitle: target.title, reason: $("#rReason").value,
      note: $("#rNote").value.trim(), reporterId: rid, reporterName: s ? s.name : "Khách", status: "new", createdAt: Date.now() });
    notifyChange(); reportModal.hide(); toast("Đã gửi báo cáo. Cảm ơn bạn!");
  });

  /* ---------- sự kiện bộ lọc ---------- */
  const reset = () => { f.shown = CFG.pageSize; render(); };
  $$("input[name=mode]").forEach((r) => r.addEventListener("change", () => {
    f.mode = r.value; f.prov = ""; fillProvinces($("#fProv"), f.mode, "Tất cả tỉnh/thành");
    $("#provNote").textContent = ""; fillLocalList($("#localList"), ""); reset();
  }));
  $("#fProv").addEventListener("change", (e) => {
    f.prov = e.target.value;
    const n = f.mode === "old" && f.prov ? newOf(f.prov) : "";
    $("#provNote").textContent = n && n !== f.prov ? `Nay thuộc: ${n}` : "";
    fillLocalList($("#localList"), f.mode === "old" ? newOf(f.prov) : f.prov);
    reset();
  });
  $("#fLocal").addEventListener("input", (e) => { f.local = e.target.value; reset(); });
  $("#fSearch").addEventListener("input", (e) => { f.q = e.target.value; reset(); });
  $("#fSort").addEventListener("change", (e) => { f.sort = e.target.value; reset(); });
  $("#fPrice").addEventListener("change", (e) => { f.price = e.target.value; reset(); });
  $("#catBox").addEventListener("change", () => { f.cats = $$(".fcat:checked").map((x) => x.value); f.hot = $("#c_hot").checked; reset(); });
  $("#btnMore").addEventListener("click", () => { f.shown += CFG.pageSize; render(); });
  $("#btnClear").addEventListener("click", () => {
    Object.assign(f, { q: "", prov: "", local: "", cats: [], price: "all", hot: false });
    $("#fSearch").value = ""; $("#fLocal").value = ""; $("#fPrice").value = "all"; $("#fProv").value = "";
    $$("#catBox input").forEach((x) => (x.checked = false)); $("#provNote").textContent = ""; reset();
  });

  /* ---------- nạp dữ liệu ---------- */
  async function load() { posts = (await DB.all("posts")).filter((p) => p.status === "approved"); render(); }
  buildFilters();
  fillLocalList($("#localList"), "");
  await load();
  if (bus) bus.onmessage = load;
  const m = location.hash.match(/post=([\w-]+)/);
  if (m) openDetail(m[1]);
})();
