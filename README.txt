WEBSITE DU LỊCH VIỆT NAM – CHIA SẺ ĐIỂM ĐẾN
Bài tập lớn: Thiết kế website bằng HTML, CSS và JavaScript
=====================================================================

1. CÁCH CHẠY WEBSITE
---------------------
Cách 1 (khuyên dùng): dùng VS Code
  - Giải nén toàn bộ thư mục, mở thư mục "travel-web" bằng VS Code.
  - Cài tiện ích "Live Server", chuột phải vào index.html -> "Open with Live Server".

Cách 2: mở trực tiếp index.html bằng Google Chrome hoặc Microsoft Edge.
  (Firefox có thể không chia sẻ dữ liệu giữa các trang khi mở bằng file://,
   vì vậy nên dùng Cách 1 hoặc Chrome/Edge.)

Website KHÔNG cần mạng, KHÔNG cần PHP, Node.js hay cơ sở dữ liệu.
Bootstrap đã nằm sẵn trong thư mục "vendor". Mọi đường dẫn đều là đường dẫn tương đối.

2. TÀI KHOẢN
-------------
  Quản trị viên : tên đăng nhập  admin   | mật khẩu  admin123
  Người dùng    : bấm "Đăng nhập / Đăng ký" ở trang đăng nhập để tự tạo tài khoản.
  Khách         : không cần đăng nhập, xem bài, lọc, báo cáo, gửi liên hệ.

3. CẤU TRÚC THƯ MỤC
--------------------
  index.html       Trang chủ: danh sách bài, bộ lọc, tìm kiếm, xem chi tiết, báo cáo
  login.html       Đăng nhập / Đăng ký
  user-post.html   Người dùng đăng bài, sửa bài, xem trạng thái "Bài của tôi"
  admin.html       Trang quản trị: duyệt bài, xử lý báo cáo, đọc tin liên hệ
  admin-post.html  Quản trị viên tạo / sửa bài (đăng ngay, không cần duyệt)
  contact.html     Liên hệ, bảng giá quảng cáo, câu hỏi thường gặp
  css/style.css    Giao diện riêng của website (tông be - vàng đồng, Flexbox, Grid, hiệu ứng, giao diện tối)
  css/fonts.css    Khai báo phông chữ (Be Vietnam Pro, Playfair Display) chạy offline
  js/core.js       Cấu hình, dữ liệu 34 tỉnh mới / 63 tỉnh cũ, lưu trữ, đăng nhập, tiện ích
  js/moderation.js Bộ quét tự động: từ khóa cấm, link lạ, nội dung trùng, ảnh, hashtag
  js/home.js       Chức năng trang chủ (lọc, tìm kiếm, chi tiết, báo cáo)
  js/login.js      Kiểm tra đăng nhập / đăng ký
  js/post-form.js  Form tạo / sửa bài (dùng cho cả người dùng và quản trị viên)
  js/admin.js      Chức năng trang quản trị
  js/contact.js    Kiểm tra biểu mẫu liên hệ
  vendor/          Thư viện Bootstrap 5.3.3 (MIT) và thư mục fonts/ chứa phông chữ (SIL OFL) – dùng offline

4. CÁC CHỨC NĂNG JAVASCRIPT CHÍNH
----------------------------------
  - Kiểm tra dữ liệu biểu mẫu (đăng nhập, đăng ký, đăng bài, liên hệ).
  - Tìm kiếm bài viết (không phân biệt dấu) và bộ lọc nhiều cấp:
      Hệ địa chỉ (mới/cũ) -> Tỉnh/thành -> Địa phương -> Danh mục -> Giá tiền.
  - Quét nội dung tự động trước khi gửi bài: giới hạn ảnh và chữ, từ khóa cấm,
    nội dung trùng > 80%, link lạ, ảnh trùng, hashtag.
  - Báo cáo bài viết / báo cáo trang gửi đến quản trị viên.
  - Sổ "Thiết lập đăng bài" của người dùng (giống Địa chỉ của tôi trên Shopee): tạo thiết lập đầu tiên,
    thêm / sửa / xóa, đặt thiết lập mặc định, tự điền vào bài mới; sửa bài sau khi đăng.
  - Trình chiếu ảnh tự động trong cửa sổ chi tiết bài viết.
  - Hiển thị / ẩn nội dung (bộ lọc, câu hỏi thường gặp), thông báo (toast).
  - Chuyển đổi giao diện sáng / tối (nút 🌓), lưu bằng LocalStorage.
  - Lưu dữ liệu bằng LocalStorage (phiên đăng nhập, giao diện) và IndexedDB (bài viết, ảnh).

5. LƯU Ý
---------
  - Dữ liệu được lưu ngay trong trình duyệt của máy đang dùng (mô phỏng máy chủ bằng JavaScript),
    nên mỗi máy / mỗi trình duyệt có dữ liệu riêng.
  - Các bài có chữ "(bài mẫu)" là dữ liệu mẫu. Vào trang quản trị bấm "Đặt lại dữ liệu mẫu"
    để nạp lại.
  - Mật khẩu chỉ được kiểm tra trong trình duyệt, phù hợp để minh họa, không dùng cho hệ thống thật.

6. NGUỒN THAM KHẢO
-------------------
  - Bootstrap 5.3.3 – https://getbootstrap.com (MIT License)
  - Phông Be Vietnam Pro, Playfair Display – gói @fontsource (SIL Open Font License)
  - Tài liệu HTML, CSS, JavaScript – https://developer.mozilla.org
  - (Nhóm bổ sung thêm nguồn và mô tả phạm vi sử dụng công cụ AI, nếu có.)
