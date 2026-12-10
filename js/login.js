/* ===== Đăng nhập / đăng ký ===== */
(async function () {
  await ready;
  renderNav("");
  const params = new URLSearchParams(location.search);
  if (params.get("denied")) $("#denied").classList.remove("d-none");

  /* Chỉ cho quay lại các trang nội bộ trong danh sách này */
  const PAGES = ["index.html", "user-post.html", "admin.html", "admin-post.html"];
  function go(user) {
    const next = params.get("next");
    if (next && PAGES.includes(next) && (!next.startsWith("admin") || user.role === "admin") && (next !== "user-post.html" || user.role === "user")) location.href = next;
    else location.href = user.role === "admin" ? "admin.html" : "index.html";
  }

  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#lErr").textContent = "";
    try { go(await Auth.login($("#lUser").value, $("#lPass").value)); }
    catch (err) { $("#lErr").textContent = err.message; }
  });

  $("#regForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#rErr"); err.textContent = "";
    const name = $("#rName").value.trim(), user = $("#rUser").value.trim().toLowerCase(), p1 = $("#rPass").value;
    if (!name) return (err.textContent = "Nhập tên hiển thị.");
    if (!/^[a-z0-9_]{3,20}$/.test(user)) return (err.textContent = "Tên đăng nhập 3–20 ký tự: chữ thường không dấu, số, gạch dưới.");
    if (p1.length < 6) return (err.textContent = "Mật khẩu tối thiểu 6 ký tự.");
    if (p1 !== $("#rPass2").value) return (err.textContent = "Hai mật khẩu không khớp.");
    try { go(await Auth.register({ username: user, name, password: p1 })); }
    catch (ex) { err.textContent = ex.message; }
  });
})();
