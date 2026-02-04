# MytelPay Lucky Spin 2025 - Year-End Review & Awards

Hệ thống quay số may mắn tương tác thời gian thực dành cho sự kiện Year-End Gala của MytelPay.

## 🚀 Công nghệ Backend & Stack
Hệ thống được xây dựng trên nền tảng Serverless hiện đại:
- **Database**: **Firebase Firestore** (Real-time sync giữa Display và Remote).
- **Authentication**: **Firebase Auth** (Anonymous cho VIP và Password cho Admin).
- **AI/GenAI**: **Genkit v1.x** với model **Gemini 2.5 Flash** (Đảm bảo chọn người thắng công bằng & duy nhất).
- **Frontend Framework**: **Next.js 15 (App Router)**.
- **Animation**: **Framer Motion** (Xử lý vật lý vòng quay mượt mà bằng GPU).

## 🛠 Các tính năng đã tối ưu
1.  **Real-time Snappy Response**: Giảm độ trễ tín hiệu từ VIP Remote tới màn hình chính xuống mức tối thiểu (< 500ms).
2.  **Casino Physics**: Vòng quay có gia tốc (easeIn) và giảm tốc (cubic-bezier) tự nhiên, tạo sự hồi hộp.
3.  **Predetermined Landing**: Hệ thống tính toán chính xác vị trí dừng của vòng quay ngay khi có kết quả từ AI, đảm bảo hình ảnh và dữ liệu luôn khớp 100%.
4.  **Mobile Optimized**: Remote dành cho VIP hỗ trợ bàn phím số, phản hồi rung (Haptic) và tự động căn chỉnh giao diện khi nhập liệu.

## 👥 Quản vận hành
- **Màn hình chính (`/display`)**: Hiển thị trên LED sân khấu.
- **Điều khiển VIP (`/remote`)**: Khách mời nhập Official ID để kết nối.
- **Quản trị (`/admin`)**: Quản lý danh sách nhân viên, cơ cấu giải thưởng và whitelist.

---
*PAY IT YOUR WAY - MytelPay 2025*