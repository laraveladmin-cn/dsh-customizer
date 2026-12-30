# DSH Customizer · dsh-customizer

**Trung tâm cấu hình trực quan cho DeepSeek Harness: tạo thương hiệu DSH với tên, logo, mục tài khoản từ hệ thống tùy chỉnh và các điểm cuối đăng nhập/đồng bộ tuỳ chọn. Hỗ trợ cấu hình do máy chủ quản lý, thiết lập thủ công cục bộ, ảnh cục bộ được quản lý và tài liệu tích hợp công khai mà tác nhân máy chủ có thể đọc trực tiếp.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · **Tiếng Việt**

`@laraveladmin/dsh-customizer` · v0.2.6 · DSH `^0.4.0-rc.1` · MIT

## Xem trước

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Vấn đề được giải quyết

Khi một tổ chức triển khai DSH, thương hiệu, lối vào đăng nhập và các điểm cuối đồng bộ thường được quản lý bởi máy chủ hệ thống tùy chỉnh thay vì để từng nhân viên tự nhập trên từng máy. DSH Customizer bổ sung một trung tâm cấu hình trong **Plugin → DSH Customizer → Cài đặt**. Quản trị viên triển khai có thể nhập URL bootstrap của máy chủ và xem trước cấu hình, hoặc tự cấu hình thương hiệu và giao diện khi không có máy chủ. Hai nguồn loại trừ lẫn nhau và không bao giờ được gộp.

## Tính năng

- **Cấu hình do máy chủ quản lý**: nhập URL bootstrap đầy đủ; plugin tìm nạp và xác minh phản hồi theo hợp đồng 1.x, hiển thị bản xem trước và chỉ lưu sau khi xác nhận. Khi thất bại, lỗi hiển thị lý do và không bao giờ âm thầm chuyển sang thiết lập thủ công.
- **Thiết lập thủ công**: tên thương hiệu, tiêu đề trang, tiêu đề phiên mới, logo/favicon, chế độ giao diện tài khoản (tài khoản DSH gốc hoặc tài khoản hệ thống tùy chỉnh; chọn tài khoản hệ thống tùy chỉnh cần cài đặt đăng nhập/đồng bộ đầy đủ và hợp lệ), chu kỳ đồng bộ và các điểm cuối OAuth/entitlements tuỳ chọn. Có thể để trống cài đặt đăng nhập khi chỉ áp dụng thương hiệu và giao diện.
- **Ảnh cục bộ được quản lý**: logo PNG/JPEG/WebP và favicon PNG/ICO/SVG tĩnh. Host kiểm tra định dạng, kích thước và dung lượng, lưu nội dung vào thư mục dữ liệu của plugin theo hash nội dung, và cấu hình chỉ lưu tham chiếu `asset:<id>` — không bao giờ lưu đường dẫn cục bộ gốc.
- **Chế độ tương thích biểu tượng ứng dụng máy tính (macOS / Windows / Linux AppImage)**: trang cài đặt bổ sung mục **Biểu tượng ứng dụng máy tính**, áp dụng logo thương hiệu đang hoạt động (hình vuông, khuyến nghị ≥512 px; Windows/Linux cần PNG) làm biểu tượng ứng dụng máy tính cục bộ sau khi DSH thoát hoàn toàn. Hỗ trợ hủy thay đổi đang chờ, hoàn tác khi thất bại, **Khôi phục biểu tượng mặc định** và tập lệnh khôi phục ngoại tuyến khi không thể mở trang cài đặt; macOS tạm thời chuyển sang chữ ký ad-hoc, Windows sửa đổi tài nguyên biểu tượng của tệp thực thi đã cài đặt và xóa chứng chỉ Authenticode khỏi bản sao đã vá, còn Linux chỉ thay đổi mục trình khởi chạy và biểu tượng của người dùng hiện tại. Windows/Linux chưa được kiểm chứng đầu cuối trên máy thật, vì vậy hãy kiểm tra trước khi dùng trong môi trường sản xuất; bản cập nhật DSH có thể yêu cầu áp dụng lại. Xem [docs/desktop-icon-compat.md](../desktop-icon-compat.md) và [đề xuất mở rộng upstream](../upstream-desktop-app-icon-rfc.md).
- **URL tài liệu tích hợp công khai**: mục “Tài liệu tích hợp máy chủ” hiển thị một URL tài liệu đã phát hành công khai cùng với **Sao chép URL tài liệu** và **Mở tài liệu**. Tác nhân máy chủ có thể đọc URL đó để truy cập hướng dẫn tích hợp, hợp đồng đầy đủ và OpenAPI; trang không còn sao chép toàn bộ nội dung prompt hay đường dẫn tương đối trong thư mục cài đặt plugin.
- **Giao diện và chuyển động**: trang sử dụng token giao diện `--dsw-alias-*` của DSH và tuân theo giao diện sáng/tối của DSH. Các tab có trạng thái được chọn rõ ràng với hiệu ứng trượt/mờ dần, tôn trọng tuỳ chọn giảm chuyển động của hệ thống.
- **19 ngôn ngữ giao diện**: tuân theo locale đang dùng của DSH: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; tiếng Ả Rập dùng bố cục RTL.
- **Ủng hộ dự án**: mục ở chân trang có thể mở rộng để hiển thị phiên bản, trang chủ dự án, gói npm, nhóm QQ và mã QR ủng hộ.
- **Lưu an toàn**: cấu hình chỉ được lưu qua `configEditor` của DSH. Các tuyến API của Host chỉ lắng nghe loopback và kiểm tra origin của yêu cầu.

## Cài đặt

Sau khi phát hành, hãy tìm `DSH Customizer` hoặc `@laraveladmin/dsh-customizer` trong chợ plugin của DSH. Bạn cũng có thể thêm `market/index.json` của kho lưu trữ này làm nguồn chỉ mục tuỳ chỉnh rồi tìm kiếm tại đó.

Nhờ tác nhân cài đặt trong phiên:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Đối với mã nguồn cục bộ khi phát triển, hãy chọn thư mục này trong **Plugin → Thêm plugin**, hoặc gọi `plugin_manager` với `install_bundle` và truyền đường dẫn tuyệt đối của thư mục này. Sau khi cài đặt, hãy mở **Plugin → DSH Customizer → Cài đặt**. Không bao giờ tự chỉnh sửa `package.json` hoặc `cordis.patch.yml` của hồ sơ.

## Cách sử dụng

1. Trong **Cấu hình máy chủ**, dán URL bootstrap đầy đủ từ máy chủ hệ thống tùy chỉnh của bạn, nhấp **Xác minh và tải cấu hình**, xem lại bản xem trước, rồi nhấp **Áp dụng cấu hình**.
2. Khi không có máy chủ, hãy chuyển sang **Thiết lập thủ công**, nhập tên thương hiệu và lưu. Điền logo, favicon, mục tài khoản, chu kỳ đồng bộ và các điểm cuối đăng nhập/đồng bộ đầy đủ khi cần.
3. Để áp dụng thương hiệu cho biểu tượng ứng dụng máy tính cục bộ, hãy nhấp **Áp dụng làm biểu tượng máy tính** trong mục **Biểu tượng ứng dụng máy tính**, sau đó thoát hoàn toàn DSH và mở lại. Bạn có thể hủy trước khi thoát và khôi phục biểu tượng mặc định bất cứ lúc nào.
4. Trong **Tài liệu tích hợp máy chủ**, sao chép URL tài liệu công khai và gửi cho tác nhân máy chủ của bạn. Tài liệu liên kết tới hợp đồng đầy đủ và OpenAPI.
5. Để xoá cấu hình, hãy dùng **Xoá cấu hình** trong mục cấu hình đang áp dụng và xác nhận. Việc xoá sẽ dọn bộ nhớ đệm của plugin, ảnh được quản lý và trạng thái plugin về sau mà không ảnh hưởng đến tài khoản DSH gốc.

## Tích hợp máy chủ

Hướng dẫn tích hợp công khai (khả dụng sau khi phát hành `@laraveladmin/dsh-customizer@0.2.6`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.6/lib/SERVER_AGENT_GUIDE.md`

Hướng dẫn chứa các liên kết công khai gắn với phiên bản cụ thể tới hợp đồng đầy đủ và OpenAPI. Phần triển khai máy chủ không được dựa vào đường dẫn cục bộ bên trong thư mục cài đặt plugin; hợp đồng công khai và OpenAPI là nguồn sự thật duy nhất.

## Phạm vi hiện tại

Xem `CHANGELOG.md` ở thư mục gốc của kho để biết các tính năng mới nhất đã triển khai, ghi chú tương thích và trạng thái xác minh. Các bề mặt tài khoản nay được chọn bằng một chế độ tài khoản duy nhất thay vì công tắc cài đặt tài khoản riêng.

## Phát triển

```bash
pnpm install
pnpm run build       # tạo lib/client.js và hướng dẫn công khai lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # tệp mã viết tay không được vượt quá 800 dòng
pnpm test            # trình chạy kiểm thử Node
pnpm run verify      # build + kiểm tra số dòng + kiểm thử
pnpm run index       # tạo market/index.json
pnpm run docs:check  # kiểm tra URL tài liệu công khai sau khi phát hành
```

Quy tắc dự án nằm trong [AGENTS.md](../../AGENTS.md), kiến trúc và các cột mốc nằm trong [docs/code-structure.md](../code-structure.md), và các bước phát hành nằm trong [docs/RELEASE.md](../RELEASE.md). Hợp đồng máy chủ đầy đủ nằm trong [docs/server-api-contract.md](../server-api-contract.md) và [docs/server-api-openapi.yaml](../server-api-openapi.yaml); tệp nguồn của hướng dẫn là [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Ủng hộ dự án

Nếu DSH Customizer hữu ích với bạn, bạn có thể mời tác giả một ly cà phê. Việc ủng hộ hoàn toàn tự nguyện và không ảnh hưởng đến giấy phép mã nguồn mở, tính năng hay bản cập nhật.

- Nhóm QQ: **391528810**
- [Mã QR Alipay](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [Mã QR WeChat Pay](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Mục trong plugin: **Ủng hộ dự án** ở cuối trang cấu hình

## License

MIT © 2026 zhangshiping
