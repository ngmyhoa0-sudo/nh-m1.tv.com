/* ===== Form tạo / sửa bài — dùng chung cho user-post.html và admin-post.html =====
   body[data-role="user"]  : bài vào hàng chờ duyệt; có "thiết lập mặc định" (giống địa chỉ Shopee)
   body[data-role="admin"] : bài được đăng ngay
   Thêm ?edit=<id> vào địa chỉ trang để SỬA bài đã có.                                           */
(async function () {
  await ready;
  const role = document.body.dataset.role;
  const session = Auth.require(role);
  if (!session) return;
  renderNav(role === "admin" ? "apost" : "post");

  const L = CFG.limits;
  let imgs = [];            // [{src, hash, w, h, size, name}]
  let busy = false;
  let editing = null;       // bài đang sửa (nếu có)

  /* ---------- dựng form ---------- */
  $("#imgMaxTxt").textContent = L.imgMax;
  fillProvinces($("#fProv"), "new");
  $("#imgMaxMB").textContent = L.imgMaxMB;
  $("#catBox").innerHTML = Object.entries(CATS).map(([k, c]) =>
    `<label class="cat-pill"><input class="fcat" type="checkbox" id="c_${k}" value="${k}"><span>${c.icon} ${esc(c.label)}</span></label>`).join("");

  const mode = () => $("input[name=addrMode]:checked").value;
  const provNewOf = () => (mode() === "old" ? newOf($("#fProv").value) : $("#fProv").value);

  /* Chọn địa chỉ: Hệ địa chỉ → Tỉnh/thành → Địa phương (gợi ý theo tỉnh) */
  async function onProvChange() {
    const v = $("#fProv").value, n = mode() === "old" && v ? newOf(v) : "";
    $("#provNote").textContent = n && n !== v ? `Hiện nay thuộc: ${n}` : "";
    await fillLocalList($("#localList"), provNewOf());
    updatePanel();
  }
  function setAddress(m, prov, local) {
    $(m === "old" ? "#aOld" : "#aNew").checked = true;
    fillProvinces($("#fProv"), m);
    $("#fProv").value = prov || "";
    $("#fLocal").value = local || "";
    return onProvChange();
  }
  $$("input[name=addrMode]").forEach((r) => r.addEventListener("change", () => { fillProvinces($("#fProv"), mode()); onProvChange(); }));
  $("#fProv").addEventListener("change", onProvChange);

  /* ---------- đếm chữ trực tiếp ---------- */
  function counter(id, outId, min, max) {
    const upd = () => {
      const n = $(id).value.trim().length, el = $(outId);
      el.textContent = `(${n}/${max}${min ? `, tối thiểu ${min}` : ""})`;
      el.classList.toggle("over", n > max || (min && n > 0 && n < min));
    };
    $(id).addEventListener("input", upd); upd();
  }
  counter("#fTitle", "#cTitle", L.titleMin, L.titleMax);
  counter("#fSummary", "#cSummary", 0, L.summaryMax);
  counter("#fContent", "#cContent", L.contentMin, L.contentMax);
  const allTags = () => [...new Set([...Mod.parseTagInput($("#fTags").value), ...Mod.extractTags($("#fContent").value)])];
  const updTags = () => { const n = allTags().length; $("#cTags").textContent = `(${n}/${L.tagsMax})`; $("#cTags").classList.toggle("over", n > L.tagsMax); };
  $("#fTags").addEventListener("input", updTags); $("#fContent").addEventListener("input", updTags);
  updTags();
  const refreshCounters = () => ["#fTitle", "#fSummary", "#fContent", "#fTags"].forEach((s) => $(s).dispatchEvent(new Event("input")));
  // (sau khi gán dữ liệu bằng mã, cần gọi updatePanel() để bảng kiểm tra và xem trước cập nhật theo)

  /* ---------- ảnh: kéo thả, đặt ảnh bìa, đổi chỗ, xóa ---------- */
  function renderImgs() {
    $("#imgCount").textContent = imgs.length;
    $("#imgGrid").innerHTML = imgs.map((im, i) => `
      <div class="pp-thumb${i === 0 ? " cover" : ""}">
        <img src="${im.src}" alt="Ảnh ${i + 1}">
        ${i === 0 ? '<span class="pp-cover-tag">★ Ảnh bìa</span>' : ""}
        <div class="pp-thumb-bar">
          <button type="button" data-act="left" data-i="${i}" ${i === 0 ? "disabled" : ""} title="Dời sang trái" aria-label="Dời ảnh ${i + 1} sang trái">◀</button>
          <button type="button" data-act="cover" data-i="${i}" ${i === 0 ? "disabled" : ""} title="Đặt làm ảnh bìa" aria-label="Đặt ảnh ${i + 1} làm ảnh bìa">★</button>
          <button type="button" data-act="right" data-i="${i}" ${i === imgs.length - 1 ? "disabled" : ""} title="Dời sang phải" aria-label="Dời ảnh ${i + 1} sang phải">▶</button>
          <button type="button" class="rm" data-act="rm" data-i="${i}" title="Xóa ảnh" aria-label="Xóa ảnh ${i + 1}">✕</button>
        </div>
      </div>`).join("");
    updatePanel();
  }
  $("#imgGrid").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    const i = +b.dataset.i, act = b.dataset.act;
    if (act === "rm") imgs.splice(i, 1);
    else if (act === "cover" && i > 0) imgs.unshift(imgs.splice(i, 1)[0]);              // đưa lên đầu = ảnh bìa
    else if (act === "left" && i > 0) [imgs[i - 1], imgs[i]] = [imgs[i], imgs[i - 1]];
    else if (act === "right" && i < imgs.length - 1) [imgs[i + 1], imgs[i]] = [imgs[i], imgs[i + 1]];
    renderImgs(); scheduleDraft();
  });

  /* Thêm ảnh từ ô chọn tệp HOẶC kéo thả vào khung */
  async function addFiles(files) {
    busy = true;
    for (const f of files) {
      if (imgs.length >= L.imgMax) { toast(`Tối đa ${L.imgMax} ảnh.`, "warning"); break; }
      if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) { toast(`${f.name}: chỉ nhận JPG, PNG, WEBP, GIF.`, "danger"); continue; }
      if (f.size > L.imgMaxMB * 1024 * 1024) { toast(`${f.name}: vượt ${L.imgMaxMB}MB.`, "danger"); continue; }
      try { imgs.push(await processImage(f)); renderImgs(); } catch (err) { toast(err.message, "danger"); }
    }
    busy = false;
  }
  $("#imgInput").addEventListener("change", (e) => { const files = [...e.target.files]; e.target.value = ""; addFiles(files); });
  const dz = $("#dropZone");
  ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("drag"); }));
  ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("drag"); }));
  dz.addEventListener("drop", (e) => addFiles([...e.dataTransfer.files]));

  /* ---------- Bảng kiểm tra (cập nhật trực tiếp) + xem trước bài ---------- */
  function updatePanel() {
    const t = $("#fTitle").value.trim(), s = $("#fSummary").value.trim(), c = $("#fContent").value.trim();
    const tags = allTags(), cats = $$(".fcat:checked").map((x) => x.value), prov = provNewOf(), local = $("#fLocal").value.trim();
    const items = [
      [imgs.length >= L.imgMin && imgs.length <= L.imgMax, `Ảnh (${imgs.length}/${L.imgMax})`, `cần ít nhất ${L.imgMin} ảnh`],
      [t.length >= L.titleMin && t.length <= L.titleMax, "Tiêu đề", `${L.titleMin}–${L.titleMax} ký tự (hiện ${t.length})`],
      [s.length > 0 && s.length <= L.summaryMax, "Tóm tắt", s ? `tối đa ${L.summaryMax} ký tự` : "chưa nhập"],
      [c.length >= L.contentMin && c.length <= L.contentMax, "Nội dung", `${L.contentMin}–${L.contentMax} ký tự (hiện ${c.length})`],
      [tags.length <= L.tagsMax, `Hashtag (${tags.length}/${L.tagsMax})`, `tối đa ${L.tagsMax} hashtag`],
      [!!prov, "Tỉnh/thành", "chưa chọn"],
      [cats.length > 0, "Danh mục", "chọn ít nhất 1"],
    ];
    const ok = items.filter((x) => x[0]).length;
    $("#ckList").innerHTML = items.map(([good, label, hint], i) =>
      `<li class="${good ? "ok" : "bad"}"><span class="ic" aria-hidden="true">${good ? "✔" : i + 1}</span><span><span class="${good ? "" : "fw-semibold"}">${esc(label)}</span><small>${esc(hint)}</small></span></li>`).join("");
    $("#ckDone").textContent = `${ok}/${items.length}`;
    $("#ckBar").classList.toggle("full", ok === items.length);
    $("#ckBar i").style.width = Math.round((ok / items.length) * 100) + "%";

    const price = $("#fPrice").value;
    const place = [local, prov].filter(Boolean).join(", ");
    $("#pvBox").innerHTML = `<div class="card post-card pp-preview">
      ${imgs[0] ? `<img class="cover" src="${imgs[0].src}" alt="Ảnh bìa">` : '<div class="pv-empty" aria-hidden="true">🖼️<span>Chưa có ảnh bìa</span></div>'}
      <div class="card-body">
        <div class="mb-1">${cats.map((k) => (CATS[k] ? `<span class="badge bg-primary me-1">${CATS[k].icon} ${esc(CATS[k].label)}</span>` : "")).join("")}</div>
        <h3 class="card-title clamp2">${t ? esc(t) : '<span class="text-muted">Tiêu đề bài viết…</span>'}</h3>
        <div class="small text-muted mb-1">📍 ${place ? esc(place) : "Địa điểm…"}</div>
        <p class="small clamp2 mb-2">${s ? esc(s) : '<span class="text-muted">Phần tóm tắt…</span>'}</p>
        <div class="d-flex justify-content-between align-items-center gap-2">
          <strong class="text-danger">${price !== "" ? money(+price) : ""}</strong>
          <span class="small tag text-truncate">${tags.slice(0, 3).map(esc).join(" ")}</span>
        </div>
      </div></div>`;
  }
  const pfEl = $("#pf");
  pfEl.addEventListener("input", () => { updatePanel(); scheduleDraft(); });
  pfEl.addEventListener("change", () => { updatePanel(); scheduleDraft(); });

  /* ---------- Bản nháp tự lưu (mỗi tài khoản một nháp; không lưu ảnh để khỏi đầy bộ nhớ) ---------- */
  const draftKey = `tw_draft_${role}_${session.id}`;
  let draftTimer = null;
  const hhmm = (t) => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  function draftData() {
    return {
      t: $("#fTitle").value, s: $("#fSummary").value, c: $("#fContent").value, g: $("#fTags").value, price: $("#fPrice").value,
      mode: mode(), prov: $("#fProv").value, local: $("#fLocal").value, cats: $$(".fcat:checked").map((x) => x.value),
      feat: $("#fFeatured") ? $("#fFeatured").checked : false, at: Date.now(),
    };
  }
  function scheduleDraft() {
    if (editing) return;                       // đang sửa bài cũ thì không lưu nháp
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      const d = draftData();
      if (!(d.t.trim() || d.s.trim() || d.c.trim() || d.g.trim())) return;
      try { localStorage.setItem(draftKey, JSON.stringify(d)); $("#draftStat").textContent = "✔ Đã lưu nháp lúc " + hhmm(d.at); } catch (e) { /* bỏ qua */ }
    }, 600);
  }
  function clearDraft() { clearTimeout(draftTimer); try { localStorage.removeItem(draftKey); } catch (e) { /* bỏ qua */ } $("#draftStat").textContent = ""; }
  function readDraft() { try { return JSON.parse(localStorage.getItem(draftKey) || "null"); } catch (e) { return null; } }
  async function restoreDraft(d) {
    $("#fTitle").value = d.t || ""; $("#fSummary").value = d.s || ""; $("#fContent").value = d.c || "";
    $("#fTags").value = d.g || ""; $("#fPrice").value = d.price || "";
    await setAddress(d.mode || "new", d.prov, d.local);
    $$(".fcat").forEach((x) => (x.checked = (d.cats || []).includes(x.value)));
    if ($("#fFeatured")) $("#fFeatured").checked = !!d.feat;
    refreshCounters(); updatePanel();
  }
  function initDraft() {
    const d = !editing && readDraft(); if (!d) return;
    $("#draftTxt").textContent = `Bạn có bản nháp chưa gửi, lưu lúc ${hhmm(d.at)} ngày ${new Date(d.at).toLocaleDateString("vi-VN")}.`;
    $("#draftBanner").classList.add("show");
    $("#draftRestore").addEventListener("click", async () => { await restoreDraft(d); $("#draftBanner").classList.remove("show"); toast("Đã khôi phục bản nháp. Ảnh cần chọn lại."); });
    $("#draftDrop").addEventListener("click", () => { clearDraft(); $("#draftBanner").classList.remove("show"); });
  }
  renderImgs();

  /* ---------- Thiết lập đăng bài đã lưu — giống "Địa chỉ của tôi" bên Shopee ----------
     Mỗi người dùng có một danh sách thiết lập (tên gọi + tỉnh/thành + địa phương + danh mục + giá).
     Thiết lập có nhãn "Mặc định" tự điền vào mỗi bài mới; có thể thêm, sửa, xóa, đổi mặc định. */
  let me = null, presets = [], editPreset = null;
  const presetAddr = (p) => {
    const n = p.mode === "old" && p.prov ? newOf(p.prov) : "";
    return `${p.local ? esc(p.local) + ", " : ""}${esc(p.prov)}${p.mode === "old" ? ` <span class="text-muted">(địa chỉ cũ, nay thuộc ${esc(n)})</span>` : ""}`;
  };
  async function loadMe() {
    me = await DB.get("users", session.id);
    if (!me) { presets = []; return; }
    if (!me.presets) { // chuyển dữ liệu cũ (nếu có) sang dạng danh sách
      me.presets = me.defaults ? [{ id: uid(), label: "Thiết lập mặc định", ...me.defaults, price: null, isDefault: true }] : [];
      delete me.defaults; await DB.put("users", me);
    }
    presets = me.presets;
  }
  async function savePresets() { if (me) { me.presets = presets; await DB.put("users", me); } }

  async function applyPreset(p, silent) {
    await setAddress(p.mode, p.prov, p.local);
    $$(".fcat").forEach((x) => (x.checked = (p.cats || []).includes(x.value)));
    if (p.price != null && $("#fPrice").value === "") $("#fPrice").value = p.price;
    $("#presetNote").textContent = `✔ Đang dùng thiết lập "${p.label}". Bạn vẫn có thể đổi cho từng bài.`;
    updatePanel();
    if (!silent) toast(`Đã áp dụng "${p.label}" vào bài đang viết.`);
  }

  function renderPresets() {
    const box = $("#presetList"); if (!box) return;
    const b = (cls, pa, id, t) => `<button type="button" class="btn btn-${cls} btn-sm" data-pa="${pa}" data-id="${esc(id)}">${t}</button>`;
    box.innerHTML = presets.length ? presets.map((p) => `
      <div class="preset-item">
        <div class="flex-grow-1">
          <div><strong>${esc(p.label)}</strong>${p.isDefault ? ' <span class="tag-default">Mặc định</span>' : ""}</div>
          <div class="small mt-1">📍 ${presetAddr(p)}</div>
          <div class="mt-2">${(p.cats || []).map((c) => (CATS[c] ? `<span class="badge bg-primary me-1">${CATS[c].icon} ${esc(CATS[c].label)}</span>` : "")).join("")}${p.price != null ? `<span class="small text-muted ms-1">💰 ${money(p.price)}</span>` : ""}</div>
        </div>
        <div class="preset-actions">${b("outline-primary", "use", p.id, "Dùng cho bài này")}${b("outline-secondary", "edit", p.id, "Sửa")}${p.isDefault ? "" : b("outline-secondary", "default", p.id, "Đặt mặc định")}${b("outline-secondary", "del", p.id, "Xóa")}</div>
      </div>`).join("")
      : `<div class="text-muted py-2">Bạn chưa có thiết lập nào. Bấm "＋ Thêm thiết lập mới" để tạo thiết lập đầu tiên.</div>`;
  }

  const pm = role === "user" && $("#presetModal") ? new bootstrap.Modal($("#presetModal")) : null;
  const pMode = () => $("input[name=pMode]:checked").value;
  function openPreset(p) {
    editPreset = p || null;
    $("#pTitle").textContent = p ? "Sửa thiết lập" : presets.length ? "Thêm thiết lập mới" : "Tạo thiết lập đăng bài đầu tiên";
    $("#pName").value = p ? p.label : "";
    $(p && p.mode === "old" ? "#pOld" : "#pNew").checked = true;
    fillProvinces($("#pProv"), p ? p.mode : "new"); $("#pProv").value = p ? p.prov : "";
    $("#pLocal").value = p ? p.local || "" : "";
    $$(".pcat").forEach((x) => (x.checked = !!(p && (p.cats || []).includes(x.value))));
    $("#pPrice").value = p && p.price != null ? p.price : "";
    const first = !presets.length || !!(p && p.isDefault);
    $("#pDefault").checked = first; $("#pDefault").disabled = first;
    $("#pErr").textContent = "";
    pm.show();
  }
  function promptFirstPreset() {
    $("#presetNote").textContent = "Bạn chưa có thiết lập đăng bài. Hãy tạo thiết lập đầu tiên để các bài sau được điền sẵn.";
    if (!sessionStorage.getItem("tw_preset_prompt")) { sessionStorage.setItem("tw_preset_prompt", "1"); openPreset(null); }
  }

  if (role === "user" && pm) {
    $("#pCatBox").innerHTML = Object.entries(CATS).map(([k, c]) =>
      `<div class="form-check form-check-inline"><input class="form-check-input pcat" type="checkbox" id="pc_${k}" value="${k}"><label class="form-check-label" for="pc_${k}">${c.icon} ${esc(c.label)}</label></div>`).join("");
    $$("input[name=pMode]").forEach((r) => r.addEventListener("change", () => { fillProvinces($("#pProv"), pMode()); $("#pProvNote").textContent = ""; }));
    $("#pProv").addEventListener("change", async (e) => {
      const v = e.target.value, n = pMode() === "old" && v ? newOf(v) : "";
      $("#pProvNote").textContent = n && n !== v ? `Hiện nay thuộc: ${n}` : "";
      await fillLocalList($("#localList"), pMode() === "old" ? n : v);
    });
    $("#btnAddPreset").addEventListener("click", () => openPreset(null));

    $("#presetForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const label = $("#pName").value.trim(), prov = $("#pProv").value, cats = $$(".pcat:checked").map((x) => x.value), err = $("#pErr");
      if (!label) return (err.textContent = "Hãy đặt tên cho thiết lập (VD: Homestay Đà Lạt).");
      if (!prov) return (err.textContent = "Hãy chọn tỉnh/thành phố.");
      if (!cats.length) return (err.textContent = "Chọn ít nhất 1 danh mục.");
      const data = { label, mode: pMode(), prov, local: $("#pLocal").value.trim(), cats, price: $("#pPrice").value === "" ? null : Math.max(0, +$("#pPrice").value) };
      const makeDefault = $("#pDefault").checked || !presets.length;
      let target = editPreset;
      if (target) Object.assign(target, data); else { target = { id: uid(), ...data, isDefault: false }; presets.push(target); }
      if (makeDefault) presets.forEach((x) => (x.isDefault = x === target));
      await savePresets(); renderPresets(); pm.hide();
      if (makeDefault && !editing) await applyPreset(target, true);
      toast("Đã lưu thiết lập.");
    });

    $("#presetList").addEventListener("click", async (e) => {
      const b = e.target.closest("[data-pa]"); if (!b) return;
      const p = presets.find((x) => x.id === b.dataset.id); if (!p) return;
      if (b.dataset.pa === "use") await applyPreset(p);
      else if (b.dataset.pa === "edit") openPreset(p);
      else if (b.dataset.pa === "default") { presets.forEach((x) => (x.isDefault = x === p)); await savePresets(); renderPresets(); toast(`Đã đặt "${p.label}" làm mặc định.`); }
      else if (b.dataset.pa === "del") {
        if (!confirm(`Xóa thiết lập "${p.label}"?`)) return;
        presets = presets.filter((x) => x !== p);
        if (p.isDefault && presets.length) presets[0].isDefault = true;
        await savePresets(); renderPresets();
      }
    });
  }

  /* ---------- nạp dữ liệu có sẵn: bài đang sửa HOẶC thiết lập mặc định của người dùng ---------- */
  const editId = new URLSearchParams(location.search).get("edit");
  if (editId) {
    const p = await DB.get("posts", editId);
    if (p && (role === "admin" || p.authorId === session.id)) editing = p;
    else toast("Không tìm thấy bài hoặc bạn không có quyền sửa bài này.", "danger");
  }

  if (role === "user") { await loadMe(); renderPresets(); }

  if (editing) {
    $("#formTitle").textContent = "Sửa bài viết";
    $("#btnSubmit").textContent = role === "admin" ? "Lưu thay đổi" : "Lưu & gửi duyệt lại";
    $("#btnCancelEdit").classList.remove("d-none");
    $("#fTitle").value = editing.title; $("#fSummary").value = editing.summary; $("#fContent").value = editing.content;
    $("#fTags").value = (editing.tags || []).join(" ");
    $("#fPrice").value = editing.price == null ? "" : editing.price;
    (editing.cats || []).forEach((c) => { const el = $("#c_" + c); if (el) el.checked = true; });
    imgs = (editing.images || []).map((im, i) => ({ src: im.src, hash: im.hash, w: null, h: null, name: "ảnh " + (i + 1) }));
    renderImgs();
    if ($("#fFeatured")) $("#fFeatured").checked = !!editing.featured;
    await setAddress(editing.addrMode || "new", editing.addrMode === "old" ? editing.provOld : editing.provNew, editing.local);
    refreshCounters();
  } else if (role === "user") {
    const d = presets.find((x) => x.isDefault) || presets[0];
    if (d) await applyPreset(d, true); else promptFirstPreset();
  }
  await onProvChange();
  initDraft();

  /* ---------- thu dữ liệu + quét ---------- */
  function collect() {
    return {
      id: editing ? editing.id : undefined,
      title: $("#fTitle").value.trim(), summary: $("#fSummary").value.trim(), content: $("#fContent").value.trim(),
      tags: allTags(), cats: $$(".fcat:checked").map((x) => x.value),
      addrMode: mode(), provNew: provNewOf(), provOld: mode() === "old" ? $("#fProv").value : null,
      local: $("#fLocal").value.trim(), price: $("#fPrice").value === "" ? null : Math.max(0, +$("#fPrice").value),
      imgs, images: imgs.map(({ src, hash }) => ({ src, hash })),
    };
  }
  async function runScan() {
    const others = await DB.all("posts");
    // người dùng: các lỗi trong CFG.blockCodes bị chặn ngay; admin thì không bị chặn
    const res = Mod.scan(collect(), others, role === "user" ? CFG.blockCodes : []);
    $("#scanBox").innerHTML = renderScan(res);
    return res;
  }
  $("#btnScan").addEventListener("click", async () => { if (busy) return toast("Đang xử lý ảnh, đợi một chút.", "info"); await runScan(); $("#scanBox").scrollIntoView({ behavior: "smooth", block: "center" }); });

  /* ---------- gửi bài ---------- */
  $("#pf").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return toast("Đang xử lý ảnh, đợi một chút.", "info");
    const res = await runScan();
    if (res.errors.length) return $("#scanBox").scrollIntoView({ behavior: "smooth", block: "center" });

    const d = collect(); delete d.imgs;
    let status = role === "admin" ? (editing ? editing.status : "approved") : "pending", reason = "";
    if (role === "user" && CFG.autoReject && res.risk === "danger") { status = "rejected"; reason = "Hệ thống tự động từ chối: " + res.flags.filter((f) => f.level === "danger").map((f) => f.msg).join("; "); }

    const base = editing ? { ...editing } : { authorId: session.id, authorName: session.name, role, views: 0, fires: [], featured: false, createdAt: Date.now() };
    const post = { ...base, ...d, id: editing ? editing.id : uid(), status, reason, flags: res.flags, risk: res.risk, reviewedAt: role === "admin" ? Date.now() : null };
    if (role === "admin" && $("#fFeatured")) post.featured = $("#fFeatured").checked;
    await DB.put("posts", post);
    if (!editing) clearDraft();

    notifyChange();

    if (editing) {
      toast(role === "admin" ? "Đã lưu thay đổi." : "Đã lưu! Bài được gửi duyệt lại.");
      return setTimeout(() => (location.href = role === "admin" ? "admin.html" : "user-post.html"), 900);
    }
    $("#pf").reset(); imgs = []; renderImgs(); $("#provNote").textContent = ""; $("#scanBox").innerHTML = "";
    const dflt = role === "user" && (presets.find((x) => x.isDefault) || presets[0]);
    if (dflt) await applyPreset(dflt, true); else fillProvinces($("#fProv"), "new"); // form trống rồi thì nạp lại mặc định
    refreshCounters();
    if (role === "admin") toast("Đã đăng bài.");
    else if (status === "rejected") toast("Bài bị từ chối tự động. Xem lý do ở mục Bài của tôi.", "danger");
    else toast(res.risk === "clean" ? "Đã gửi! Bài đạt kiểm tra tự động, đang chờ quản trị viên duyệt." : "Đã gửi! Bài có cảnh báo nên quản trị viên sẽ xem kỹ hơn.", res.risk === "clean" ? "success" : "warning");
    if (role === "user") loadMine();
  });

  /* ---------- Bài của tôi (chỉ trang người dùng) ---------- */
  const STATUS = { pending: "Chờ duyệt", approved: "Đã đăng", rejected: "Bị từ chối", hidden: "Đã ẩn" };
  const LV = { danger: "🔴", warn: "🟠", info: "🔵" };
  async function loadMine() {
    if (!$("#mine")) return;
    const mine = (await DB.all("posts")).filter((p) => p.authorId === session.id).sort((a, b) => b.createdAt - a.createdAt);
    $("#mineCount").textContent = mine.length ? `${mine.length} bài` : "";
    $("#mine").innerHTML = mine.length ? mine.map((p) => {
      const st = STATUS[p.status] ? p.status : "pending";
      const cover = p.images && p.images[0] ? `<img src="${p.images[0].src}" alt="">` : '<div class="mp-noimg" aria-hidden="true">🖼️</div>';
      const flags = (p.flags || []).length
        ? `<details class="mp-flags"><summary>⚠ ${p.flags.length} cảnh báo tự động</summary><ul>${p.flags.map((f) => `<li>${LV[f.level] || ""} ${esc(f.msg)}${f.detail ? " – " + esc(f.detail) : ""}</li>`).join("")}</ul></details>` : "";
      return `<div class="mp-item">${cover}
        <div class="flex-grow-1">
          <div class="mp-title">${esc(p.title)}</div>
          <div class="my-1"><span class="st st-${st}">${STATUS[st]}</span> <span class="small text-muted">${fmtDate(p.createdAt)}</span></div>
          ${p.reason ? `<div class="mp-reason">Lý do: ${esc(p.reason)}</div>` : ""}
          ${flags}
          <div class="mt-2 d-flex gap-1">
            <a class="btn btn-outline-primary btn-sm" href="user-post.html?edit=${esc(p.id)}">✏️ Sửa</a>
            <button type="button" class="btn btn-outline-secondary btn-sm" data-del="${esc(p.id)}">Xóa</button>
          </div>
        </div></div>`;
    }).join("") : `<div class="text-muted">Bạn chưa đăng bài nào.</div>`;
    $$("#mine [data-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Xóa bài này?")) return;
      await DB.del("posts", b.dataset.del); notifyChange(); loadMine();
    }));
  }
  if (role === "user") { loadMine(); if (bus) bus.onmessage = loadMine; }

  /* ---------- Admin: tải bản HTML (giống taobaiviet.html nhưng tải về, không cần chọn thư mục) ---------- */
  const exp = $("#btnExport");
  if (exp) exp.addEventListener("click", () => {
    const d = collect();
    if (!d.title || !d.content) return toast("Cần có tiêu đề và nội dung.", "warning");
    const html = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(d.title)}</title>
<style>body{font-family:Arial,sans-serif;background:#f5f5f5;line-height:1.7;margin:0;padding:20px}article{max-width:850px;margin:20px auto;padding:30px;background:#fff;border-radius:10px}h1{color:#174e89}img{display:block;width:100%;max-height:450px;object-fit:contain;margin:20px 0}.tomtat{font-weight:bold;color:#555}.noidung{margin-top:20px;overflow-wrap:anywhere}</style></head>
<body><article><h1>${esc(d.title)}</h1>${d.images.map((i) => `<img src="${i.src}" alt="">`).join("")}
<div class="tomtat">${esc(d.summary)}</div><div class="noidung">${esc(d.content).replace(/\n/g, "<br>")}</div></article></body></html>`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    a.download = "baiviet_" + Date.now() + ".html";
    a.click(); URL.revokeObjectURL(a.href);
  });
})();
