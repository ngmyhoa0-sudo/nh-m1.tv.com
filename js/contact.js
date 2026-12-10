/* ===== Trang liên hệ & quảng cáo: kiểm tra biểu mẫu + lưu tin nhắn cho admin ===== */
(async function () {
  await ready;
  renderNav("contact");

  const $c = {
    form: $("#cForm"), type: $("#cType"), name: $("#cName"), email: $("#cEmail"),
    phone: $("#cPhone"), msg: $("#cMsg"), count: $("#cCount"), contactErr: $("#cContactErr"),
  };

  $c.msg.addEventListener("input", () => { $c.count.textContent = `(${$c.msg.value.length}/500)`; });

  // Đánh dấu ô đúng/sai (Bootstrap is-invalid)
  const mark = (el, ok) => { el.classList.toggle("is-invalid", !ok); return ok; };

  function validate() {
    const name = $c.name.value.trim(), email = $c.email.value.trim();
    const phone = $c.phone.value.replace(/[\s.\-]/g, ""), msg = $c.msg.value.trim();
    const okName = mark($c.name, name.length >= 2);
    const okEmail = mark($c.email, !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    const okPhone = mark($c.phone, !phone || /^(0|\+84)\d{9}$/.test(phone));
    const hasContact = !!(email || phone);
    $c.contactErr.classList.toggle("d-none", hasContact);
    const okMsg = mark($c.msg, msg.length >= 10 && msg.length <= 500);
    return okName && okEmail && okPhone && hasContact && okMsg;
  }

  $c.form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate()) return toast("Vui lòng kiểm tra lại các ô báo đỏ.", "warning");

    // Chống gửi liên tục: cách nhau tối thiểu 30 giây
    const last = +localStorage.getItem("tw_last_contact") || 0;
    if (Date.now() - last < 30000) return toast("Bạn vừa gửi xong, hãy đợi ít giây rồi gửi lại.", "warning");

    await DB.put("messages", {
      id: uid(), type: $c.type.value, name: $c.name.value.trim(), email: $c.email.value.trim(),
      phone: $c.phone.value.trim(), message: $c.msg.value.trim(), status: "new", createdAt: Date.now(),
    });
    localStorage.setItem("tw_last_contact", String(Date.now()));
    notifyChange();
    $c.form.reset(); $c.count.textContent = "(0/500)";
    $$("#cForm .is-invalid").forEach((x) => x.classList.remove("is-invalid"));
    toast("Đã gửi tin nhắn. Chúng tôi sẽ phản hồi sớm!");
  });

  // Vào bằng liên kết #advertise từ trang chủ thì chọn sẵn "Đặt quảng cáo"
  if (location.hash === "#advertise") $c.type.value = "Đặt quảng cáo";
})();
