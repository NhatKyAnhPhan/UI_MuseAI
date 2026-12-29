# Muse Studio

**Muse Studio** là ứng dụng desktop hỗ trợ làm việc với dự án phần mềm bằng AI. Ứng dụng kết hợp khung chat, công cụ xem và quản lý workspace, terminal cùng bảng theo dõi hoạt động trong một giao diện.

## Ảnh giao diện

### Chat và theo dõi hoạt động

![Giao diện chat, phiên làm việc và bảng JSONL của Muse Studio](docs/screenshots/chat.png)

### Workspace, trình xem mã nguồn và terminal

![Giao diện workspace với cây tệp, trình soạn thảo và terminal](docs/screenshots/workspace.png)

### Cài đặt và cấu hình OpenCode

![Hộp thoại cài đặt ngôn ngữ, giao diện và OpenCode](docs/screenshots/settings.png)

## Tính năng

- **Hai AI engine:** chuyển đổi giữa Meta Muse CLI và OpenCode CLI; chọn chế độ chạy và model theo engine.
- **Kết nối model tùy chỉnh:** cấu hình API endpoint và model ID cho chế độ Custom API / Local của OpenCode.
- **Làm việc theo workspace:** mở thư mục dự án, duyệt tệp, xem mã nguồn và mở nhiều tab.
- **Theo dõi thay đổi:** xem danh sách tệp được chỉnh sửa và diff ngay trong ứng dụng.
- **Terminal tích hợp:** chạy lệnh trong thư mục dự án, quản lý nhiều terminal và dừng tiến trình khi cần.
- **Xem trước nội dung:** hỗ trợ Markdown, PDF, hình ảnh, DOCX, PPTX, bảng tính, âm thanh và video.
- **Minh bạch quá trình chạy:** theo dõi sự kiện JSONL, các bước thực thi, yêu cầu phê duyệt/lựa chọn tương tác và thông tin usage do CLI báo cáo.
- **Tiện ích dự án:** kiểm tra trạng thái Git, xem usage/chi phí khả dụng và xóa cache build cục bộ.
- **Tùy chỉnh giao diện:** hỗ trợ tiếng Anh, tiếng Việt và một số tùy chọn hiển thị.

## Công nghệ

- React 19, TypeScript, Vite và Tailwind CSS
- Tauri 2
- Backend desktop viết bằng Rust

## Yêu cầu

Để chạy ứng dụng desktop từ mã nguồn, cần có:

- Windows 10/11
- Node.js và npm
- Rust toolchain cho target MSVC
- Microsoft C++ Build Tools và WebView2 Runtime (cần cho ứng dụng Tauri trên Windows)

Để dùng AI, cài đặt CLI tương ứng và đảm bảo lệnh CLI có thể được tìm thấy trong `PATH`:

- Meta Muse CLI (`muse`)
- OpenCode CLI (`opencode`) — tùy chọn nếu chỉ dùng Meta Muse

Đường dẫn CLI có thể được thay đổi trong **Settings**. Việc dùng provider/model hoặc endpoint tùy chỉnh còn phụ thuộc cấu hình và quyền truy cập của nhà cung cấp model.

## Bắt đầu

### Chạy ứng dụng desktop ở chế độ phát triển

```powershell
npm install
npm run desktop
```

### Kiểm tra frontend và TypeScript

```powershell
npm run build
npm run lint
```

### Tạo bộ cài Windows

```powershell
npm run dist:win
```

Artifact Tauri được tạo trong `src-tauri/target/release/bundle/` (định dạng cụ thể phụ thuộc cấu hình và môi trường build).

## Sử dụng nhanh

1. Mở Muse Studio và chọn **New Session**.
2. Chọn thư mục dự án làm workspace.
3. Chọn Meta Muse hoặc OpenCode trên thanh công cụ.
4. Với OpenCode, đăng nhập provider hoặc cấu hình model/API trong **Settings**; có thể chọn model từ thanh công cụ.
5. Gửi yêu cầu trong tab **Chat**. Chuyển sang **Workspace** để duyệt tệp, xem diff, mở preview hoặc chạy lệnh trong terminal.
6. Kiểm tra yêu cầu quyền hoặc câu hỏi tương tác của OpenCode trong giao diện trước khi phản hồi.

> **Lưu ý:** số liệu usage và chi phí chỉ hiển thị khi CLI/provider báo cáo dữ liệu tương ứng; một số thông tin có thể không khả dụng.

## Cấu trúc dự án

```text
src/                 Giao diện React/TypeScript
  components/        Chat, cài đặt, explorer, preview và terminal
  services/          Cầu nối giao diện với Tauri
src-tauri/           Ứng dụng desktop và backend Rust
  src/               Runtime, OpenCode server, workspace và terminal
```

## Đóng góp

1. Tạo nhánh riêng cho thay đổi.
2. Cài dependencies bằng `npm install`.
3. Chạy `npm run lint` và `npm run build` trước khi gửi pull request.
4. Mô tả thay đổi, cách kiểm thử và ảnh giao diện nếu có cập nhật UI.

## Giấy phép

Chưa có tệp giấy phép ở repository. Vui lòng liên hệ chủ dự án để xác nhận điều khoản sử dụng và phân phối.
