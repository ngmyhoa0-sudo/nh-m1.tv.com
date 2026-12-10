/* =====================================================================
   moderation.js — bộ quét tự động: chữ, hashtag, ảnh, từ khóa, link, nội dung trùng
   Cần core.js (CFG, norm) nạp trước.
   Kết quả: { errors, flags, risk }
     errors = lỗi cứng (vi phạm số lượng) -> KHÔNG cho gửi
     flags  = cảnh báo cho kiểm duyệt viên (danger / warn / info)
     risk   = 'clean' | 'warn' | 'danger'
   ===================================================================== */

/* Danh sách từ khóa — sửa/bổ sung thoải mái.
   exact: so khớp đúng dấu (tránh nhầm "lớn" với "lồn"...).
   loose: so khớp sau khi bỏ dấu (bắt người viết không dấu). */
const BANNED = {
  tuc_tiu: { label: "Tục tĩu",
    exact: ["địt", "đụ", "đéo", "cặc", "lồn", "buồi", "đcm", "đmm", "đjt", "con đĩ", "óc chó", "mẹ mày"],
    loose: ["dit me", "dit con", "du ma", "du me", "cho de", "vcl", "vkl", "dmm", "dcm", "cmm"] },
  xuc_pham: { label: "Xúc phạm",
    exact: ["ngu", "đồ ngu", "khốn nạn", "mất dạy", "súc vật", "đồ điên", "thằng điên", "con điên", "đần độn", "óc heo", "rác rưởi"],
    loose: ["khon nan", "mat day", "suc vat"] },
  ky_thi: { label: "Kỳ thị",
    exact: ["đồ mọi", "mọi rợ", "bọn mọi", "tàu khựa", "bê đê", "đồ đồng bóng", "bọn bắc kỳ", "bọn nam kỳ", "đồ tàn tật"],
    loose: ["tau khua", "do moi"] },
  phan_dong: { label: "Phản động",
    exact: ["phản động", "lật đổ", "chống phá", "đảo chính", "kêu gọi biểu tình", "biểu tình", "chia rẽ dân tộc"],
    loose: ["phan dong", "lat do", "chong pha"] },
  bao_dong: { label: "Bạo động",
    exact: ["bạo động", "bạo loạn", "khủng bố", "đánh bom", "đặt bom", "giết chết", "chém giết", "kích động bạo lực", "đập phá", "hành hung"],
    loose: ["bao dong", "bao loan", "khung bo", "danh bom", "dat bom"] },
  co_bac: { label: "Cờ bạc / cho vay nóng",
    exact: ["cá độ", "cờ bạc", "tài xỉu", "vay vốn", "tín dụng đen", "vay nóng", "nhà cái", "đánh bạc", "lô đề", "xóc đĩa", "game bài đổi thưởng", "bong88", "w88", "fb88"],
    loose: ["ca do", "co bac", "tai xiu", "vay von", "tin dung den", "vay nong", "nha cai", "danh bac", "xoc dia", "game bai doi thuong"] },
  nguoi_lon: { label: "Nội dung người lớn",
    exact: ["khiêu dâm", "phim sex", "ảnh nóng", "clip nóng", "gái gọi", "mại dâm", "bán dâm", "mua dâm", "thủ dâm", "dịch vụ tình dục", "sex", "porn", "18+", "xxx"],
    loose: ["khieu dam", "phim sex", "gai goi", "mai dam", "ban dam", "mua dam", "kich duc", "dich vu tinh duc", "call girl"] },
};

/* Tên miền được coi là an toàn; còn lại = "link lạ" */
const LINK_OK = ["google.com", "goo.gl", "maps.app.goo.gl", "youtube.com", "youtu.be", "facebook.com", "fb.com", "instagram.com",
  "tiktok.com", "tripadvisor.com", "tripadvisor.com.vn", "wikipedia.org", "booking.com", "agoda.com", "traveloka.com", "vnexpress.net", "dulich.gov.vn"];
const LINK_SHORT = ["bit.ly", "tinyurl.com", "t.co", "cutt.ly", "rebrand.ly", "is.gd", "ow.ly", "shorturl.at", "s.id"];
const LINK_RISKY_TLD = ["xyz", "top", "click", "link", "online", "site", "tk", "ml", "ga", "cf", "gq", "cc", "shop", "biz"];

const Mod = {
  /* ---- Hashtag ---- */
  extractTags(text) {
    return [...new Set(((text || "").match(/(?<![&\p{L}\p{N}_])#[\p{L}\p{N}_]+/gu) || []).map((t) => t.toLowerCase()))];
  },
  parseTagInput(str) {
    return (str || "").split(/[\s,;]+/).filter(Boolean).map((t) => (t.startsWith("#") ? t : "#" + t).toLowerCase());
  },

  /* ---- Từ khóa cấm ---- */
  scanKeywords(text) {
    const low = (text || "").toLowerCase(), nrm = norm(text).replace(/[^a-z0-9+\s]/g, " ");
    const b = (w, src, flag) => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, flag).test(src);
    const out = [];
    for (const [key, g] of Object.entries(BANNED)) {
      const hit = new Set();
      g.exact.forEach((w) => { if (b(w, low, "u")) hit.add(w); });
      g.loose.forEach((w) => { if (b(w, nrm, "u")) hit.add(w); });
      if (hit.size) out.push({ key, label: g.label, words: [...hit] });
    }
    return out;
  },

  /* ---- Link lạ ---- */
  scanLinks(text) {
    const clean = (text || "").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ");
    const re = /(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|vn|xyz|top|click|link|online|site|shop|info|biz|cc|tk|ml|ga|cf|gq|me|io|ly)\b(?:\/[^\s<>"']*)?/gi;
    const found = [];
    for (const raw of clean.match(re) || []) {
      const host = raw.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0].toLowerCase();
      const tld = host.split(".").pop();
      let level = "warn", why = "link không nằm trong danh sách tin cậy";
      if (LINK_OK.some((d) => host === d || host.endsWith("." + d))) continue;
      if (LINK_SHORT.includes(host)) { level = "danger"; why = "link rút gọn, không biết đích đến"; }
      else if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) { level = "danger"; why = "link dùng địa chỉ IP"; }
      else if (LINK_RISKY_TLD.includes(tld)) { level = "danger"; why = `đuôi .${tld} hay dùng cho spam`; }
      found.push({ url: raw, host, level, why });
    }
    return found;
  },

  /* ---- Số điện thoại / email (thông tin cá nhân) ---- */
  scanContacts(text) {
    const t = text || "";
    const digits = t.replace(/(?<=\d)[\s.\-](?=\d)/g, "");
    return {
      phone: /(?<!\d)(?:\+?84|0)\d{9}(?!\d)/.test(digits),
      email: /[\w.+-]+@[\w-]+(\.[\w-]+)+/.test(t),
    };
  },

  /* ---- Độ giống nhau giữa hai đoạn văn (Jaccard trên cụm 3 từ) ---- */
  shingles(s) {
    const w = norm(s).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
    const k = w.length >= 8 ? 3 : 1, set = new Set();
    for (let i = 0; i + k <= w.length; i++) set.add(w.slice(i, i + k).join(" "));
    return set;
  },
  similarity(a, b) {
    const A = this.shingles(a), B = this.shingles(b);
    if (!A.size || !B.size) return 0;
    let inter = 0; A.forEach((x) => { if (B.has(x)) inter++; });
    return inter / (A.size + B.size - inter);
  },

  /* ---- Quét toàn bộ ----
     p: { title, summary, content, tags[], cats[], provNew, imgs[{hash,w,h,name}], id? }
     others: các bài đã có (để so trùng) */
  scan(p, others = [], block = []) {
    // block: danh sách mã cảnh báo bị chặn cứng (chuyển thành lỗi, không cho gửi)
    const L = CFG.limits, errors = [], flags = [];
    const t = (p.title || "").trim(), s = (p.summary || "").trim(), c = (p.content || "").trim();
    const imgs = p.imgs || [], tags = p.tags || [];

    /* A. Lỗi cứng: số lượng chữ / ảnh / hashtag */
    if (t.length < L.titleMin) errors.push(`Tiêu đề cần tối thiểu ${L.titleMin} ký tự (hiện ${t.length}).`);
    if (t.length > L.titleMax) errors.push(`Tiêu đề tối đa ${L.titleMax} ký tự (hiện ${t.length}).`);
    if (!s) errors.push("Chưa nhập phần tóm tắt.");
    if (s.length > L.summaryMax) errors.push(`Tóm tắt tối đa ${L.summaryMax} ký tự (hiện ${s.length}).`);
    if (c.length < L.contentMin) errors.push(`Nội dung cần tối thiểu ${L.contentMin} ký tự (hiện ${c.length}).`);
    if (c.length > L.contentMax) errors.push(`Nội dung tối đa ${L.contentMax} ký tự (hiện ${c.length}).`);
    if (imgs.length < L.imgMin) errors.push(`Cần tối thiểu ${L.imgMin} ảnh.`);
    if (imgs.length > L.imgMax) errors.push(`Tối đa ${L.imgMax} ảnh (hiện ${imgs.length}).`);
    if (!p.provNew) errors.push("Chưa chọn tỉnh/thành phố.");
    if (!(p.cats || []).length) errors.push("Chọn ít nhất 1 danh mục.");
    if (tags.length > L.tagsMax) errors.push(`Tối đa ${L.tagsMax} hashtag (hiện ${tags.length}).`);
    tags.forEach((g) => {
      if (!/^#[\p{L}\p{N}_]+$/u.test(g)) errors.push(`Hashtag "${g}" không hợp lệ (chỉ gồm chữ, số, gạch dưới, không có khoảng trắng).`);
      else if (g.length - 1 > L.tagLen) errors.push(`Hashtag "${g}" dài quá ${L.tagLen} ký tự.`);
    });

    /* B. Cảnh báo cho kiểm duyệt viên */
    const all = [t, s, c, tags.join(" ")].join("\n");

    this.scanKeywords(all).forEach((k) =>
      flags.push({ code: "keyword", level: "danger", msg: `Từ khóa nhạy cảm – ${k.label}`, detail: k.words.map((w) => `"${w}"`).join(", ") }));

    let best = { sim: 0, post: null };
    others.filter((o) => o.id !== p.id && (o.status === "approved" || o.status === "pending")).forEach((o) => {
      // so cả toàn bài lẫn riêng phần nội dung (người chép bài thường chỉ đổi tiêu đề)
      const sim = Math.max(
        this.similarity(all, [o.title, o.summary, o.content, (o.tags || []).join(" ")].join("\n")),
        this.similarity(c, o.content || ""));
      if (sim > best.sim) best = { sim, post: o };
    });
    if (best.post && best.sim > CFG.dupThreshold)
      flags.push({ code: "duplicate", level: "danger", msg: `Nội dung trùng ${Math.round(best.sim * 100)}% với bài khác`, detail: `"${best.post.title}"` });
    else if (best.post && best.sim >= 0.6)
      flags.push({ code: "similar", level: "warn", msg: `Nội dung khá giống bài khác (${Math.round(best.sim * 100)}%)`, detail: `"${best.post.title}"` });

    this.scanLinks(all).forEach((l) =>
      flags.push({ code: "link", level: l.level, msg: "Link lạ trong bài", detail: `${l.url} — ${l.why}` }));

    const ct = this.scanContacts(all);
    if (ct.phone) flags.push({ code: "phone", level: "warn", msg: "Có số điện thoại trong bài", detail: "Có thể là quảng cáo hoặc lộ thông tin cá nhân" });
    if (ct.email) flags.push({ code: "email", level: "warn", msg: "Có địa chỉ email trong bài", detail: "" });

    /* Ảnh: nhỏ, trùng nhau, trùng bài khác */
    const small = imgs.filter((i) => i.w && (i.w < L.imgMinPx || i.h < L.imgMinPx));
    if (small.length) flags.push({ code: "img_small", level: "warn", msg: `${small.length} ảnh nhỏ hơn ${L.imgMinPx}px (dễ bị mờ)`, detail: small.map((i) => i.name).filter(Boolean).join(", ") });
    const ham = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
    let selfDup = 0;
    for (let i = 0; i < imgs.length; i++) for (let j = i + 1; j < imgs.length; j++)
      if (imgs[i].hash && imgs[j].hash && ham(imgs[i].hash, imgs[j].hash) <= 4) selfDup++;
    if (selfDup) flags.push({ code: "img_selfdup", level: "warn", msg: `${selfDup} cặp ảnh trong bài gần giống nhau`, detail: "" });
    let ext = null;
    others.filter((o) => o.id !== p.id && o.status !== "rejected").forEach((o) => (o.images || []).forEach((oi) => {
      if (!ext && oi.hash && imgs.some((i) => i.hash && ham(i.hash, oi.hash) <= 4)) ext = o;
    }));
    if (ext) flags.push({ code: "img_dup", level: "warn", msg: "Có ảnh trùng với bài khác", detail: `"${ext.title}"` });

    /* Văn phong spam */
    const letters = all.replace(/[^\p{L}]/gu, "");
    const upper = letters.replace(/[^\p{Lu}]/gu, "");
    const spam = [];
    if (letters.length > 30 && upper.length / letters.length > 0.6) spam.push("viết hoa gần hết");
    if (/(.)\1{4,}/u.test(all.replace(/[.\-_=*~]/g, ""))) spam.push("lặp ký tự (vd: ngonnnnnn)");
    if ((all.match(/[!?]/g) || []).length > 8) spam.push("quá nhiều dấu ! ?");
    if (spam.length) flags.push({ code: "spam", level: "warn", msg: "Văn phong giống tin rác", detail: spam.join(", ") });

    flags.filter((f) => block.includes(f.code)).forEach((f) =>
      errors.push(`${f.msg}${f.detail ? " – " + f.detail : ""}. Vui lòng sửa lại trước khi gửi.`));
    const kept = flags.filter((f) => !block.includes(f.code));
    const risk = kept.some((f) => f.level === "danger") ? "danger" : kept.some((f) => f.level === "warn") ? "warn" : "clean";
    return { errors, flags: kept, risk };
  },
};

/** Vẽ kết quả quét ra HTML (dùng chung cho trang đăng bài và trang duyệt) */
function renderScan(res) {
  const lv = { danger: ["danger", "🔴"], warn: ["warning", "🟠"], info: ["secondary", "🔵"] };
  let h = "";
  if (res.errors.length)
    h += `<div class="alert alert-danger py-2 mb-2"><strong>Chưa thể gửi – cần sửa:</strong><ul class="mb-0">${res.errors.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>`;
  if (res.flags.length)
    h += `<div class="mb-2">${res.flags.map((f) => `<div class="alert alert-${lv[f.level][0]} py-2 mb-1">${lv[f.level][1]} <strong>${esc(f.msg)}</strong>${f.detail ? `<div class="small">${esc(f.detail)}</div>` : ""}</div>`).join("")}</div>`;
  if (!res.errors.length && !res.flags.length)
    h += `<div class="alert alert-success py-2 mb-0">✅ Đạt kiểm tra tự động: không phát hiện vấn đề.</div>`;
  return h;
}
