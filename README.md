# MytelPay Lucky Spin 2025 - Year-End Review & Awards

Dự án này là hệ thống quay số may mắn tương tác dành cho sự kiện Year-End Gala của MytelPay. Hệ thống được thiết kế để hoạt động thời gian thực (real-time) giữa màn hình hiển thị chính và thiết bị điều khiển của khách mời VIP.

## 🚀 Các phân hệ chính

Hệ thống bao gồm 3 cổng truy cập chính:

1.  **Cổng Portal (`/`)**: Trang đích để lựa chọn vai trò (Màn hình chính hoặc Điều khiển VIP).
2.  **Màn hình hiển thị chính (`/display`)**: 
    - Dành cho máy tính kết nối với màn hình LED/Projector trên sân khấu.
    - Hiển thị vòng quay (Slot Machine) hiệu ứng cao.
    - Tự động đồng bộ trạng thái quay từ VIP.
    - Bảng vinh danh (Hall of Fame) cập nhật người thắng cuộc ngay lập tức.
3.  **Điều khiển VIP (`/remote`)**:
    - Dành cho khách mời VIP sử dụng trên điện thoại cá nhân.
    - Nút bấm quay số (SPIN) phản hồi rung (Haptic feedback).
    - Hiển thị trực tiếp thông tin người thắng cuộc ngay trên điện thoại sau khi kết quả được xác định.

## 🛠 Công nghệ sử dụng

- **Frontend**: Next.js 15 (App Router), React, Tailwind CSS, Framer Motion (cho các hiệu ứng chuyển động).
- **Backend**: Firebase (Firestore để đồng bộ dữ liệu real-time, Anonymous Auth để định danh).
- **AI/GenAI**: Genkit (sử dụng model Gemini 2.5 Flash để chọn người thắng cuộc ngẫu nhiên và đảm bảo tính công bằng/duy nhất).

## 📋 Cách vận hành

1.  **Chạy dự án**: Sử dụng lệnh `npm run dev`.
2.  **Thiết lập dữ liệu**: Lần đầu tiên truy cập `/display`, hệ thống sẽ tự động khởi tạo (seed) danh sách nhân viên mẫu và trạng thái game.
3.  **Bắt đầu quay**:
    - VIP truy cập vào `/remote?vipName=Tên_Khách_Mời`.
    - Nhấn nút **SPIN**. Màn hình chính sẽ bắt đầu quay.
    - Sau 5 giây, AI sẽ chọn người thắng và vòng quay sẽ dừng lại đúng vị trí.
4.  **Reset dữ liệu**: Sử dụng nút **Reset Session** trên màn hình `/display` để xóa lịch sử và bắt đầu vòng quay mới.

## 👥 Chia sẻ dự án
Dự án này được xây dựng trong **Firebase Studio**. Bạn có thể nhấn nút **Share** ở góc trên bên phải để mời các thành viên khác trong team cùng cộng tác.

---
*PAY IT YOUR WAY - MytelPay*