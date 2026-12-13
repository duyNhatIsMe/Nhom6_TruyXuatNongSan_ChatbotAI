# HƯỚNG DẪN SỬ DỤNG HỆ THỐNG

> **Dự án:** Website truy xuất nguồn gốc nông sản bằng mã QR tích hợp chatbot AI  
> **Nhóm thực hiện:** Nhóm 6 (D4T) — Mã đề tài: QL29-W — HUTECH  
> **Đối tượng áp dụng:** Người tiêu dùng / Khách truy cập, Nhà sản xuất / Hợp tác xã, Quản trị viên hệ thống  

---

## 1. Tài khoản dùng thử (Demo Accounts)

Hệ thống đi kèm bộ dữ liệu mẫu sẵn có (4 nông trại/HTX, 8 nông sản Việt Nam, ≥ 32 lô hàng và ≥ 160 bản ghi nhật ký sản xuất). Bạn có thể chọn nhanh nút điền tài khoản mẫu ngay trên màn hình Đăng nhập hoặc dùng thông tin sau:

| Vai trò | Tài khoản đăng nhập | Mật khẩu | Đơn vị / Họ tên | Phạm vi quyền |
| :--- | :--- | :--- | :--- | :--- |
| **Quản trị viên (`ADMIN`)** | `admin` | `123` | Kha Hữu Toàn | Toàn quyền quản trị người dùng, dữ liệu, sửa nhật ký đã chốt, thống kê, bật/tắt Chatbot |
| **Nhà sản xuất 1 (`PRODUCER`)** | `producer1` | `123` | Nguyễn Văn Minh — HTX Nông Sản Xanh Đồng Tháp | Quản lý nông trại, sản phẩm, lô hàng, nhật ký & in QR thuộc HTX Đồng Tháp |
| **Nhà sản xuất 2 (`PRODUCER`)** | `producer2` | `123` | Trần Thị Lan — Nông Trại Cao Nguyên Đà Lạt | Quản lý nông trại, sản phẩm, lô hàng, nhật ký & in QR thuộc Nông Trại Đà Lạt |
| **Người tiêu dùng (`CONSUMER`)** | `user` | `123` | Lê Hoàng Nam | Xem lịch sử báo cáo nghi vấn đã gửi, cập nhật hồ sơ cá nhân |

> **Lưu ý:** Người tiêu dùng quét mã QR, tra cứu nông sản, hỏi Chatbot AI và gửi báo cáo nghi vấn **hoàn toàn không cần đăng nhập**.

---

## 2. Luồng nghiệp vụ tổng quan

```mermaid
flowchart LR
    P["Nhà sản xuất / HTX"] -->|"1. Khai báo nông trại, sản phẩm, lô"| S["Hệ thống D4T"]
    P -->|"2. Ghi & chốt nhật ký 6 giai đoạn"| S
    S -->|"3. Sinh mã QR & tải tem PNG/PDF"| Q["Tem mã QR trên bao bì"]
    Q -->|"4. Quét QR bằng điện thoại"| C["Người tiêu dùng"]
    C -->|"5. Xem hành trình VI/EN & hỏi Chatbot AI"| S
    C -->|"6. Gửi báo cáo nghi vấn (nếu có)"| S
    A["Quản trị viên"] -->|"Giám sát, sửa nhật ký đã chốt, bật/tắt AI, xuất Excel"| S
```

---

## 3. Hướng dẫn cho Người tiêu dùng / Khách truy cập (`CONSUMER` & Khách)

### 3.1. Truy xuất nguồn gốc bằng mã QR (`YC05`)
1. Dùng camera điện thoại (iOS/Android) hoặc ứng dụng Zalo quét mã QR in trên bao bì sản phẩm.
2. Trình duyệt mở thẳng trang **`/trace/<mã-lô>`** (không yêu cầu đăng nhập, tối ưu hiển thị trên màn hình điện thoại).
3. Trên trang truy xuất, bạn có thể xem đầy đủ:
   - **Thông tin tổng quan lô hàng:** Ảnh sản phẩm thật, tên giống, mã truy xuất, số lô, ngày thu hoạch, hạn sử dụng, sản lượng, trạng thái lô và số lượt quét.
   - **Hồ sơ Nông trại / HTX:** Ảnh nông trại, địa chỉ, tỉnh thành, diện tích canh tác, chứng nhận do nhà sản xuất khai báo (VietGAP, GlobalGAP, OCOP...) và số điện thoại liên hệ.
   - **Dòng thời gian hành trình 6 giai đoạn:** *Gieo trồng → Chăm sóc → Thu hoạch → Sơ chế → Vận chuyển → Phân phối*. Bấm vào ảnh từng giai đoạn để phóng to (Lightbox).
   - **Huy hiệu "Đã chốt" & "Lịch sử chỉnh sửa":** Các bản ghi đã chốt có biểu tượng ổ khóa đảm bảo tính toàn vẹn. Nếu Quản trị viên từng hiệu đính bản ghi đã chốt, nút **Xem lịch sử chỉnh sửa** sẽ hiển thị minh bạch thời gian, người sửa, lý do và nội dung trước/sau.
   - **Hướng dẫn bảo quản & sử dụng:** Thông tin bảo quản nhiệt độ, cách chế biến/sử dụng đúng cách.

### 3.2. Chuyển đổi ngôn ngữ Việt / Anh (`YC10`)
- Tại góc trên trang truy xuất `/trace/:traceCode`, bấm nút **`VI / EN`** để chuyển đổi ngay nhãn giao diện và tiêu đề giai đoạn giữa tiếng Việt và tiếng Anh.

### 3.3. Tra cứu nông sản & mã lô trực tuyến (`YC06`)
1. Vào **Trang chủ (`/`)** hoặc mục **Tra cứu (`/search`)**.
2. Nhập **mã lô** (ví dụ `D4T-XHL-8F3K9M2P`), **tên nông sản** (ví dụ `Xoài Cát Hòa Lộc`, `Sầu riêng Ri6`), hoặc **tên nông trại/HTX**.
3. Kết hợp bộ lọc theo **Tỉnh/Thành phố** hoặc **Danh mục nông sản**.
4. Bấm vào thẻ lô hàng trong kết quả để mở trang truy xuất chi tiết.

### 3.4. Hỏi đáp với Trợ lý Chatbot AI (`YC08`)
1. Bấm biểu tượng **Chatbot AI** ở góc dưới bên phải màn hình (có mặt trên toàn website và trang truy xuất).
2. Khi bạn đang mở trang `/trace/<mã-lô>`, khung chat tự động gắn thẻ ngữ cảnh **Đang hỏi về lô `D4T-...`**.
3. Chọn các **nút gợi ý nhanh** (*Nguồn gốc lô này?*, *Cách bảo quản?*, *Thu hoạch khi nào?*, *Hướng dẫn quét QR?*) hoặc gõ câu hỏi tự do bằng tiếng Việt.
4. Trợ lý trả lời dựa trên dữ liệu đã công bố trong hệ thống, kèm **nguồn trích dẫn** và **thời gian phản hồi**.
   - Với các câu hỏi về tư vấn y tế/chữa bệnh hoặc yêu cầu xác nhận độ an toàn thực phẩm ngoài dữ liệu đã khai báo, Chatbot sẽ từ chối theo quy định quản trị AI và gợi ý liên hệ trực tiếp nhà sản xuất.

### 3.5. Gửi báo cáo nghi vấn lô hàng (`YC09`)
1. Trên trang truy xuất `/trace/<mã-lô>`, bấm nút **Báo cáo nghi vấn lô hàng**.
2. Nhập tên người phản ánh, thông tin liên hệ, chọn lý do nghi vấn (thông tin không khớp bao bì, sản phẩm hư hỏng, nghi ngờ làm giả tem...) và mô tả chi tiết.
3. Bấm **Gửi báo cáo**. Nếu đã đăng nhập tài khoản Người tiêu dùng, bạn có thể vào mục **Hồ sơ & Báo cáo của tôi** để theo dõi trạng thái xử lý (*Mới → Đang xử lý → Đã xử lý*).

---

## 4. Hướng dẫn cho Nhà sản xuất / Hợp tác xã (`PRODUCER`)

### 4.1. Đăng nhập & Khôi phục mật khẩu (`YC01`)
1. Vào trang **Đăng nhập (`/login`)**, nhập email và mật khẩu tài khoản Nhà sản xuất.
2. Nếu quên mật khẩu, bấm **Quên mật khẩu**, nhập email để nhận mã khôi phục, sau đó đặt lại mật khẩu mới.

### 4.2. Quản lý Nông trại & Sản phẩm (`YC02`)
1. **Nông trại của tôi:** Bấm **Thêm nông trại**, điền tên HTX/nông trại, địa chỉ, tỉnh, diện tích (ha), chứng nhận, số điện thoại, mô tả và tải ảnh chụp thật (JPEG/PNG/WebP ≤ 5MB). Có thể sửa hoặc xóa nông trại của mình bất kỳ lúc nào.
2. **Sản phẩm:** Bấm **Thêm sản phẩm**, chọn nông trại sở hữu, điền tên sản phẩm, giống, danh mục, mô tả, **hướng dẫn bảo quản**, **hướng dẫn sử dụng** và tải ảnh thật. Thông tin bảo quản/sử dụng sẽ đồng thời được Chatbot AI dùng để trả lời người mua.

> **Bảo vệ sở hữu dữ liệu:** Nhà sản xuất chỉ thấy và thao tác được trên nông trại, sản phẩm, lô hàng của **chính đơn vị mình**. Hệ thống chặn hoàn toàn việc sửa/xóa dữ liệu của đơn vị khác (`403 Forbidden`).

### 4.3. Quản lý Lô hàng & Nhật ký sản xuất (`YC03`)
1. Vào mục **Lô hàng & Nhật ký**, bấm **Tạo lô hàng mới**.
2. Chọn sản phẩm, nhập mã lô nội bộ, ngày thu hoạch, hạn sử dụng, sản lượng, đơn vị tính, trạng thái. Khi lưu, hệ thống tự sinh **mã truy xuất ngẫu nhiên khó đoán** (dạng `D4T-XXXX-XXXXXXXX`).
3. Bấm vào một lô để mở danh sách **Nhật ký sản xuất**:
   - Bấm **Thêm nhật ký**, chọn 1 trong 6 giai đoạn (*Gieo trồng, Chăm sóc, Thu hoạch, Sơ chế, Vận chuyển, Phân phối*), nhập tiêu đề, thời gian, địa điểm, nội dung và ảnh minh chứng thực tế.
   - Nhật ký ở trạng thái **chưa chốt** có thể chỉnh sửa hoặc xóa.
   - Khi thông tin giai đoạn đã chính xác, bấm **Chốt nhật ký**. **Lưu ý:** Sau khi chốt, Nhà sản xuất không thể sửa hay xóa bản ghi đó nữa — chỉ Quản trị viên mới có quyền điều chỉnh kèm lý do và lưu vết công khai.

### 4.4. Sinh và In tem mã QR (`YC04`)
1. Trong danh sách Lô hàng, bấm nút **Mã QR** của lô cần in tem.
2. Hộp thoại **Xem trước tem mã QR** hiển thị rõ: ảnh QR sắc nét, tên sản phẩm, tên nông trại/HTX, mã truy xuất và ngày thu hoạch.
3. Chọn thao tác phù hợp:
   - **Tải ảnh PNG:** Lưu file ảnh QR độ phân giải cao để chèn vào thiết kế bao bì.
   - **Tải tem PDF:** Tải file tem nhãn PDF chuẩn sẵn sàng in hàng loạt.
   - **In tem ngay:** Mở hộp thoại in của trình duyệt với định dạng gọn đẹp (`@media print`).

### 4.5. Thống kê cá nhân & Xử lý báo cáo nghi vấn (`YC07`, `YC09`)
- **Bảng điều khiển:** Xem tổng số nông trại, sản phẩm, lô hàng, biểu đồ lượt quét QR theo ngày/tuần/tháng, top sản phẩm được quét nhiều và bấm **Xuất Excel (.xlsx)** để lưu báo cáo.
- **Báo cáo nghi vấn:** Xem các phản hồi từ người tiêu dùng về lô hàng của mình, cập nhật trạng thái xử lý và ghi chú phản hồi.

---

## 5. Hướng dẫn cho Quản trị viên (`ADMIN`)

### 5.1. Tổng quan hệ thống & Xuất báo cáo Excel (`YC07`)
1. Đăng nhập tài khoản Admin → vào **Tổng quan hệ thống**.
2. Chuyển bộ lọc **Ngày / Tuần / Tháng** để xem xu hướng lượt quét QR toàn hệ thống, biểu đồ phân bố trạng thái lô và bảng xếp hạng sản phẩm quét nhiều nhất.
3. Bấm **Xuất báo cáo Excel (.xlsx)** để tải tệp báo cáo gồm nhiều sheet (*Tổng quan, Lượt quét, Top sản phẩm, Danh sách lô hàng*).

### 5.2. Quản lý Người dùng & Phân quyền (`YC01`)
- Vào mục **Người dùng**: thêm tài khoản mới, phân vai trò (`ADMIN`, `PRODUCER`, `CONSUMER`), **Khóa / Mở khóa** tài khoản vi phạm hoặc xóa tài khoản không còn sử dụng.

### 5.3. Kiểm soát dữ liệu & Sửa nhật ký đã chốt (`YC03`)
- Admin có thể xem và quản lý toàn bộ nông trại, sản phẩm, lô hàng của mọi đơn vị.
- Khi cần hiệu đính một **nhật ký đã chốt** (ví dụ nhà sản xuất khai báo nhầm ngày hoặc sai chính tả):
  1. Mở chi tiết lô hàng → bấm **Sửa** trên bản ghi đã chốt.
  2. Chỉnh nội dung cần sửa và **bắt buộc điền ô "Lý do chỉnh sửa"**.
  3. Lưu thay đổi → hệ thống tự động ghi nhận vào bảng `log_edit_history` (dữ liệu trước, dữ liệu sau, người sửa, thời gian, lý do) và cho phép người tiêu dùng tra cứu công khai để đảm bảo minh bạch.

### 5.4. Quản trị Chatbot AI (`YC08` — Lớp Quản trị)
Vào mục **Quản trị Chatbot AI** gồm 3 chức năng:
1. **Công tắc Bật / Tắt khẩn cấp:** Gạt nút để **tắt Chatbot ngay lập tức** nếu phát hiện sự cố nội dung hoặc cần bảo trì. Ngay khi tắt, khung chat công khai lập tức hiển thị thông báo tạm ngưng.
2. **Log hội thoại:** Theo dõi toàn bộ lịch sử hỏi đáp (mã lô ngữ cảnh, câu hỏi, câu trả lời, nguồn dữ liệu, thời gian phản hồi tính bằng mili-giây, trạng thái trong/ngoài phạm vi).
3. **Kho tri thức (`chatbot_knowledge`):** Thêm, sửa, xóa hoặc tạm ẩn các bài hướng dẫn bảo quản nông sản, quy trình canh tác, câu hỏi thường gặp để làm giàu câu trả lời của Chatbot mà không cần sửa mã nguồn.

### 5.5. Xử lý báo cáo nghi vấn & Tài liệu API (`YC09`, `PF04`)
- **Báo cáo nghi vấn:** Lọc theo trạng thái (*Mới, Đang xử lý, Đã xử lý, Từ chối*), cập nhật kết quả xác minh và ghi chú xử lý.
- **Tài liệu Swagger API:** Nhấn liên kết **API Docs** (hoặc truy cập `/api-docs`) để xem đặc tả OpenAPI và kiểm thử trực tiếp toàn bộ endpoint.
