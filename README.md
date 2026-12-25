# babjxoxo — Personal Website

Website cá nhân phong cách monochrome editorial của **ha khanh chang** (`@kur0mij.w`), được xây dựng bằng React, TypeScript, Tailwind CSS, Express và Firebase (Firestore, Authentication, Storage).

## 1. Cấu trúc thư mục
- `src/pages/`: Home, About Me, Journal, Albums (Lightbox + Vault bảo mật), Interests (8 danh mục), Memories Timeline, Contact, Admin Studio.
- `src/components/`: AnnouncementBar, Persistent MusicPlayer (SoundCloud / YouTube / Spotify / Audio), SearchModal, CustomCursor, ResilientImage, ErrorBoundary, Toast.
- `src/components/admin/`: AdminStatsTab (Recharts + Backup JSON + Seed dữ liệu), AdminMediaUpload (Firebase Storage).
- `src/lib/firebase.ts` & `src/lib/store.ts`: Kết nối Firestore, Auth, Storage, xử lý lỗi chuẩn và thao tác dữ liệu.
- `server.ts`: Express server chạy middleware Vite, rate-limit chống spam cho bình luận/tin nhắn, resolve link ngắn `on.soundcloud.com` an toàn, và tạo khóa `scrypt` cho album có mật khẩu.
- `firestore.rules` & `firebase-blueprint.json`: Quy tắc bảo mật và lược đồ dữ liệu.

## 2. Thiết lập Database & Biến môi trường
1. `firebase-applet-config.json` đã được tự động tạo sau khi kết nối Firebase trong AI Studio.
2. Sao chép `.env.example` sang `.env` nếu chạy local:
   - `SESSION_SECRET`: chuỗi ngẫu nhiên dùng ký session phía server (nếu bỏ trống, server tự tạo khóa tạm trong bộ nhớ).
   - `GEMINI_API_KEY`: không bắt buộc cho các tính năng cá nhân cơ bản.
3. Trong bảng **Firebase Console**:
   - **Authentication**: Google Sign-In đã sẵn sàng cho email quản trị `kieumioi0199@gmail.com`. Nếu muốn dùng thêm đăng nhập Email/Mật khẩu, hãy bật provider *Email/Password* trong Firebase Console.
   - **Storage**: Đảm bảo Storage đã kích hoạt và kiểm tra rules cho thư mục tải ảnh lên từ Admin.
4. Truy cập nút **Admin** trên website, đăng nhập bằng tài khoản quản trị và nhấn **"Khởi tạo dữ liệu mẫu"** trong mục *Thống kê* để đồng bộ dữ liệu ban đầu lên Firestore.

## 3. Triển khai (Deploy)
- Build production: `npm run build`
- Chạy production: `npm start`
- Bạn có thể nhấn nút Publish/Deploy trong AI Studio hoặc triển khai lên Cloud Run / Vercel / Railway với đầy đủ biến môi trường cần thiết.

## 4. Lưu ý bảo mật
- Mọi nội dung riêng tư (`isPublic: false`), tin nhắn khách truy cập (`/messages`) và thao tác quản trị đều bị chặn trực tiếp trong `firestore.rules`.
- Vui lòng rà soát lại `firestore.rules` trước khi chia sẻ website rộng rãi.
