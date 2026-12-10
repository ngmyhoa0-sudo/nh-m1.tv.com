/* ===== Trang quản trị: duyệt / từ chối / ẩn / sửa / xóa bài, xử lý báo cáo, đọc tin liên hệ ===== */
(async function () {
  await ready;
  if (!Auth.require("admin")) return;
  renderNav("admin");

  let tab = "pending", posts = [], reports = [], messages = [];
  const PRESETS = ["Vi phạm từ khóa nhạy cảm", "Nội dung trùng lặp", "Link lạ / quảng cáo", "Ảnh không phù hợp hoặc chất lượng thấp", "Thông tin sai lệch", "Khác"];
  $("#rejPreset").innerHTML = PRESETS.map((r) => `<option>${esc(r)}</option>`).join("");
  const viewModal = new bootstrap.Modal($("#viewModal")), rejModal = new bootstrap.Modal($("#rejModal"));
  let rejId = null;

  const RISK = { clean: ["success", "✅ Đạt kiểm tra"], warn: ["warning", "🟠 Có cảnh báo"], danger: ["danger", "🔴 Rủi ro cao"] };
  const reportCount = (id) => reports.filter((r) => r.targetId === id && r.status === "new").length;

  async function load() {
    [posts, reports, messages] = await Promise.all([DB.all("posts"), DB.all("reports"), DB.all("messages")]);
    render();
  }

  /* Bảng chung: head = mảng tiêu đề cột, rows = mảng chuỗi <tr> */
  const table = (head, rows) => rows.length
    ? `<div class="table-responsive"><table class="table table-hover align-middle bg-white border">
        <thead class="table-light"><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>
        <tbody>${rows.join("")}</tbody></table></div>`
    : `<div class="text-center text-muted py-5">Không có mục nào.</div>`;

  function render() {
    const by = (s) => posts.filter((p) => (s === "rejected" ? p.status === "rejected" || p.status === "hidden" : p.status === s));
    ["pending", "approved", "rejected"].forEach((s) => ($("#n_" + s).textContent = by(s).length));
    $("#n_reports").textContent = reports.filter((r) => r.status === "new").length;
    $("#n_contacts").textContent = messages.filter((m) => m.status === "new").length;
    $$("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.t === tab));
    $("#list").innerHTML = tab === "reports" ? renderReports() : tab === "contacts" ? renderContacts() : renderPosts(by(tab));
  }

  /* ----- bảng bài viết ----- */
  function renderPosts(items) {
    // bài rủi ro cao lên đầu để kiểm duyệt viên xem trước
    const w = { danger: 0, warn: 1, clean: 2 };
    if (tab === "pending") items.sort((a, b) => w[a.risk || "clean"] - w[b.risk || "clean"] || a.createdAt - b.createdAt);
    else items.sort((a, b) => b.createdAt - a.createdAt);
    return table(["Ảnh", "Bài viết", "Người đăng", "Kiểm tra tự động", "Thao tác"], items.map((p) => {
      const rk = RISK[p.risk || "clean"], rc = reportCount(p.id);
      return `<tr>
        <td style="width:90px"><img src="${p.images[0].src}" width="80" height="60" class="rounded" style="object-fit:cover" alt=""></td>
        <td><div class="fw-semibold">${esc(p.title)}</div>
          <div class="small text-muted">📍 ${esc(p.provNew)} · 🖼 ${p.images.length} · ${fmtDate(p.createdAt)}</div>
          ${p.reason ? `<div class="small text-danger">Lý do: ${esc(p.reason)}</div>` : ""}
          ${p.featured ? `<span class="badge hot">🔥 Ghim</span>` : ""}${p.status === "hidden" ? ` <span class="badge bg-secondary">Đã ẩn</span>` : ""}</td>
        <td class="small">${esc(p.authorName)}<br><span class="text-muted">${p.role === "admin" ? "Quản trị viên" : "Người dùng"}</span></td>
        <td><span class="badge text-bg-${rk[0]}">${rk[1]}</span>
          ${(p.flags || []).length ? `<div class="small text-muted">${p.flags.length} cảnh báo</div>` : ""}
          ${rc ? `<div><span class="badge text-bg-warning">🚩 ${rc} báo cáo${rc >= CFG.reportAlert ? " ⚠" : ""}</span></div>` : ""}</td>
        <td><div class="d-flex flex-wrap gap-1">${actions(p)}</div></td></tr>`;
    }));
  }

  function actions(p) {
    const i = esc(p.id), b = (cls, act, t) => `<button class="btn btn-${cls} btn-sm" data-act="${act}" data-id="${i}">${t}</button>`;
    const view = b("outline-primary", "view", "Xem"), edit = `<a class="btn btn-outline-secondary btn-sm" href="admin-post.html?edit=${i}">Sửa</a>`;
    if (p.status === "pending") return view + edit + b("success", "approve", "✔ Duyệt") + b("outline-danger", "reject", "✖ Từ chối");
    if (p.status === "approved") return view + edit + b("outline-warning", "feature", p.featured ? "Bỏ ghim 🔥" : "Ghim 🔥") + b("outline-secondary", "hide", "Ẩn") + b("outline-danger", "delete", "Xóa");
    return view + edit + b("success", "approve", "Duyệt lại") + b("outline-danger", "delete", "Xóa");
  }

  /* ----- bảng báo cáo ----- */
  function renderReports() {
    const list = [...reports].sort((a, b) => (a.status === "new" ? 0 : 1) - (b.status === "new" ? 0 : 1) || b.createdAt - a.createdAt);
    const ST = { new: ["danger", "Mới"], handled: ["secondary", "Đã xử lý"], dismissed: ["secondary", "Đã bỏ qua"] };
    return table(["Loại", "Đối tượng", "Lý do", "Người báo cáo", "Trạng thái", "Thao tác"], list.map((r) => {
      const p = r.type === "post" ? posts.find((x) => x.id === r.targetId) : null;
      const i = esc(r.id), n = reports.filter((x) => x.targetId === r.targetId && x.status === "new").length;
      return `<tr class="${r.status === "new" ? "" : "text-muted"}">
        <td><span class="badge ${r.type === "page" ? "bg-dark" : "bg-primary"}">${r.type === "page" ? "TRANG" : "BÀI VIẾT"}</span></td>
        <td>${esc(r.targetTitle)}${r.type === "post" && !p ? ' <span class="small">(đã xóa)</span>' : ""}
          ${r.type === "post" && r.status === "new" && n > 1 ? `<div class="small text-danger">Có ${n} báo cáo mới</div>` : ""}</td>
        <td><strong>${esc(r.reason)}</strong>${r.note ? `<div class="small fst-italic">"${esc(r.note)}"</div>` : ""}</td>
        <td class="small">${esc(r.reporterName)}<br>${fmtDate(r.createdAt)}</td>
        <td><span class="badge text-bg-${ST[r.status][0]}">${ST[r.status][1]}</span></td>
        <td><div class="d-flex flex-wrap gap-1">
          ${p ? `<button class="btn btn-outline-primary btn-sm" data-act="view" data-id="${esc(p.id)}">Xem bài</button>` : ""}
          ${p && r.status === "new" ? `<button class="btn btn-danger btn-sm" data-act="rhide" data-id="${i}">Ẩn bài</button>` : ""}
          ${r.status === "new" ? `<button class="btn btn-outline-secondary btn-sm" data-act="rdismiss" data-id="${i}">Bỏ qua</button>` : ""}
          ${r.type === "page" && r.status === "new" ? `<button class="btn btn-success btn-sm" data-act="rdone" data-id="${i}">Đã xử lý</button>` : ""}
          <button class="btn btn-outline-danger btn-sm" data-act="rdel" data-id="${i}">Xóa</button></div></td></tr>`;
    }));
  }

  /* ----- bảng tin nhắn liên hệ ----- */
  function renderContacts() {
    const list = [...messages].sort((a, b) => (a.status === "new" ? 0 : 1) - (b.status === "new" ? 0 : 1) || b.createdAt - a.createdAt);
    return table(["Loại", "Người gửi", "Liên hệ", "Nội dung", "Thao tác"], list.map((m) => {
      const i = esc(m.id);
      return `<tr class="${m.status === "new" ? "" : "text-muted"}">
        <td><span class="badge ${m.type === "Đặt quảng cáo" ? "bg-warning text-dark" : "bg-info text-dark"}">${esc(m.type)}</span>${m.status === "new" ? ' <span class="badge bg-danger">Mới</span>' : ""}</td>
        <td>${esc(m.name)}<div class="small">${fmtDate(m.createdAt)}</div></td>
        <td class="small">${m.email ? `✉️ ${esc(m.email)}<br>` : ""}${m.phone ? `📞 ${esc(m.phone)}` : ""}</td>
        <td style="min-width:220px">${esc(m.message).replace(/\n/g, "<br>")}</td>
        <td><div class="d-flex flex-wrap gap-1">
          ${m.status === "new" ? `<button class="btn btn-success btn-sm" data-act="mread" data-id="${i}">Đã đọc</button>` : ""}
          <button class="btn btn-outline-danger btn-sm" data-act="mdel" data-id="${i}">Xóa</button></div></td></tr>`;
    }));
  }

  /* ----- xem chi tiết ----- */
  function view(p) {
    $("#vTitle").textContent = p.title;
    $("#vBody").innerHTML = `
      <div class="row g-2 mb-3">${p.images.map((im) => `<div class="col-6 col-md-4"><a href="${im.src}" target="_blank" rel="noopener"><img src="${im.src}" class="img-fluid rounded" alt=""></a></div>`).join("")}</div>
      <p class="mb-1">📍 ${esc([p.local, p.provNew].filter(Boolean).join(", "))}${p.provOld ? ` <span class="text-muted small">(nhập theo địa chỉ cũ: ${esc(p.provOld)})</span>` : ""}</p>
      <p class="mb-1">${(p.cats || []).map((c) => (CATS[c] ? `<span class="badge bg-primary me-1">${CATS[c].icon} ${esc(CATS[c].label)}</span>` : "")).join("")} 💰 ${money(p.price)}</p>
      <p class="mb-1">${(p.tags || []).map((t) => `<span class="me-2 text-primary">${esc(t)}</span>`).join("")}</p>
      <p class="fw-semibold text-secondary">${esc(p.summary)}</p>
      <div class="mb-3">${esc(p.content).replace(/\n/g, "<br>")}</div>
      <h6>Kết quả kiểm tra tự động</h6>${renderScan({ errors: [], flags: p.flags || [] })}
      <div class="small text-muted">Đăng bởi ${esc(p.authorName)} (${p.role === "admin" ? "quản trị viên" : "người dùng"}) · ${fmtDate(p.createdAt)}</div>`;
    $("#vFoot").innerHTML = `<a class="btn btn-outline-secondary me-auto" href="index.html#post=${esc(p.id)}" target="_blank">Mở ngoài trang chủ</a>` + actions(p).replace(/btn-sm/g, "") + `<button class="btn btn-light" data-bs-dismiss="modal">Đóng</button>`;
    viewModal.show();
  }

  /* ----- thao tác ----- */
  async function setStatus(id, status, reason = "") {
    const p = posts.find((x) => x.id === id);
    Object.assign(p, { status, reason, reviewedAt: Date.now() });
    await DB.put("posts", p); notifyChange(); await load();
  }

  async function onAct(e) {
    const btn = e.target.closest("[data-act]"); if (!btn) return;
    const { act, id } = btn.dataset, p = posts.find((x) => x.id === id), r = reports.find((x) => x.id === id), m = messages.find((x) => x.id === id);
    if (act === "view") return view(p);
    viewModal.hide();
    if (act === "approve") {
      if (p.risk === "danger" && !confirm("Bài này bị đánh dấu RỦI RO CAO. Vẫn duyệt?")) return;
      await setStatus(id, "approved"); toast("Đã duyệt bài.");
    } else if (act === "reject") { rejId = id; $("#rejNote").value = ""; rejModal.show(); }
    else if (act === "hide") { await setStatus(id, "hidden", "Quản trị viên đã ẩn bài"); toast("Đã ẩn bài khỏi trang chủ.", "secondary"); }
    else if (act === "feature") { p.featured = !p.featured; await DB.put("posts", p); notifyChange(); await load(); }
    else if (act === "delete") { if (confirm("Xóa vĩnh viễn bài này?")) { await DB.del("posts", id); notifyChange(); await load(); toast("Đã xóa.", "secondary"); } }
    else if (act === "rhide") {
      const post = posts.find((x) => x.id === r.targetId);
      if (post) { Object.assign(post, { status: "hidden", reason: "Bị ẩn do báo cáo: " + r.reason, reviewedAt: Date.now() }); await DB.put("posts", post); }
      for (const x of reports.filter((x) => x.targetId === r.targetId && x.status === "new")) { x.status = "handled"; await DB.put("reports", x); }
      notifyChange(); await load(); toast("Đã ẩn bài và đánh dấu xử lý các báo cáo.");
    }
    else if (act === "rdismiss") { r.status = "dismissed"; await DB.put("reports", r); await load(); }
    else if (act === "rdone") { r.status = "handled"; await DB.put("reports", r); await load(); }
    else if (act === "rdel") { await DB.del("reports", id); await load(); }
    else if (act === "mread") { m.status = "read"; await DB.put("messages", m); await load(); }
    else if (act === "mdel") { if (confirm("Xóa tin nhắn này?")) { await DB.del("messages", id); await load(); } }
  }
  $("#list").addEventListener("click", onAct);
  $("#vFoot").addEventListener("click", onAct);

  $("#rejForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const note = $("#rejNote").value.trim();
    await setStatus(rejId, "rejected", $("#rejPreset").value + (note ? " – " + note : ""));
    rejModal.hide(); toast("Đã từ chối bài.", "secondary");
  });

  $$("#tabs button").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.t; render(); }));
  $("#btnReset").addEventListener("click", async () => {
    if (!confirm("Xóa TOÀN BỘ bài viết, báo cáo và nạp lại dữ liệu mẫu? (Tài khoản và tin liên hệ giữ nguyên)")) return;
    await DB.clear("posts"); await DB.clear("reports"); localStorage.removeItem("tw_seeded"); await seed(); notifyChange(); await load();
  });

  await load();
  if (bus) bus.onmessage = load;
})();
