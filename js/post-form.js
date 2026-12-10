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
  $("#catBox").innerHTML = Object.entries(CATS).map(([k, c]) =>
    `<div class="form-check"><input class="form-check-input fcat" type="checkbox" id="c_${k}" value="${k}"><label class="form-check-label" for="c_${k}">${c.icon} ${esc(c.label)}</label></div>`).join("");

  const mode = () => $("input[name=addrMode]:checked").value;
  const provNewOf = () => (mode() === "old" ? newOf($("#fProv").value) : $("#fProv").value);

  /* Chọn địa chỉ: Hệ địa chỉ → Tỉnh/thành → Địa phương (gợi ý theo tỉnh) */
  async function onProvChange() {
    const v = $("#fProv").value, n = mode() === "old" && v ? newOf(v) : "";
    $("#provNote").textContent = n && n !== v ? `Hiện nay thuộc: ${n}` : "";
    await fillLocalList($("#localList"), provNewOf());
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

  /* ---------- ảnh ---------- */
  function renderImgs() {
    $("#imgCount").textContent = imgs.length;
    $("#imgGrid").innerHTML = imgs.map((im, i) =>
      `<div class="img-item"><img src="${im.src}" alt=""><button type="button" class="btn btn-danger btn-sm rm" data-i="${i}" aria-label="Xóa ảnh">×</button>${i === 0 ? '<span class="badge bg-primary cv">Ảnh bìa</span>' : ""}</div>`).join("");
    $$("#imgGrid .rm").forEach((b) => b.addEventListener("click", () => { imgs.splice(+b.dataset.i, 1); renderImgs(); }));
  }
  $("#imgInput").addEventListener("change", async (e) => {
    const files = [...e.target.files]; e.target.value = "";
    busy = true;
    for (const f of files) {
      if (imgs.length >= L.imgMax) { toast(`Tối đa ${L.imgMax} ảnh.`, "warning"); break; }
      if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) { toast(`${f.name}: chỉ nhận JPG, PNG, WEBP, GIF.`, "danger"); continue; }
      if (f.size > L.imgMaxMB * 1024 * 1024) { toast(`${f.name}: vượt ${L.imgMaxMB}MB.`, "danger"); continue; }
      try { imgs.push(await processImage(f)); renderImgs(); } catch (err) { toast(err.message, "danger"); }
    }
    busy = false;
  });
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
  const STATUS = { pending: ["warning", "Chờ duyệt"], approved: ["success", "Đã đăng"], rejected: ["danger", "Bị từ chối"], hidden: ["secondary", "Đã ẩn"] };
  async function loadMine() {
    if (!$("#mine")) return;
    const mine = (await DB.all("posts")).filter((p) => p.authorId === session.id).sort((a, b) => b.createdAt - a.createdAt);
    $("#mine").innerHTML = mine.length ? mine.map((p) => `
      <div class="border rounded p-2 mb-2 d-flex gap-2">
        <img src="${p.images[0].src}" width="72" height="72" class="rounded" style="object-fit:cover" alt="">
        <div class="flex-grow-1">
          <div class="fw-semibold">${esc(p.title)}</div>
          <span class="badge text-bg-${STATUS[p.status][0]}">${STATUS[p.status][1]}</span>
          <span class="small text-muted">${fmtDate(p.createdAt)}</span>
          ${p.reason ? `<div class="small text-danger mt-1">Lý do: ${esc(p.reason)}</div>` : ""}
          <div class="mt-1 d-flex gap-1">
            <a class="btn btn-outline-primary btn-sm" href="user-post.html?edit=${esc(p.id)}">✏️ Sửa</a>
            <button class="btn btn-outline-danger btn-sm" data-del="${esc(p.id)}">Xóa</button>
          </div>
        </div></div>`).join("") : `<div class="text-muted">Bạn chưa đăng bài nào.</div>`;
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
