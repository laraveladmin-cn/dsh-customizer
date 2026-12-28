# DSH Customizer

Tùy chỉnh DeepSeek Harness bằng thương hiệu CRM và cấu hình triển khai: quản lý cấu hình máy chủ hoặc thiết lập thủ công cục bộ ngay từ trang cài đặt của plugin, và gửi trực tiếp URL tài liệu tích hợp công khai cho tác nhân máy chủ.

[简体中文](DETAIL.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · **Tiếng Việt** · [繁體中文](DETAIL.zh-Hant.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

## Tính năng

- **Trung tâm cấu hình**: một trang để chuyển đổi giữa **Cấu hình máy chủ** và **Thiết lập thủ công**, với trạng thái được chọn rõ ràng, thanh trượt và hiệu ứng chuyển nội dung mờ dần.
- **Cấu hình máy chủ**: nhập URL bootstrap đầy đủ, xác minh và xem trước, rồi áp dụng. Khi thất bại sẽ dùng mã lỗi ổn định đã bản địa hoá.
- **Thiết lập thủ công**: tên thương hiệu, tiêu đề trang, logo/favicon, mục tài khoản, khả năng hiển thị cài đặt tài khoản chính thức, chu kỳ đồng bộ, nội dung đăng nhập và các điểm cuối OAuth/đồng bộ. Tên đăng nhập, mật khẩu và mã thông báo mô hình/MCP không bao giờ được nhập ở đây.
- **Ảnh cục bộ**: Host xác minh logo PNG/JPEG/WebP và favicon PNG/ICO/SVG tĩnh, lưu trữ theo địa chỉ nội dung trong thư mục dữ liệu của plugin, còn cấu hình chỉ giữ tham chiếu được quản lý hoặc URL HTTPS.
- **Tài liệu tích hợp công khai**: một URL “Tài liệu tích hợp máy chủ” công khai duy nhất với thao tác sao chép và mở. Tài liệu đó liên kết tới hợp đồng đầy đủ và OpenAPI; trang không sao chép toàn bộ nội dung prompt hay đường dẫn tương đối cục bộ.
- **Giao diện, ngôn ngữ và chuyển động**: theo giao diện và ngôn ngữ của DSH, hỗ trợ 19 ngôn ngữ (bao gồm tiếng Ả Rập RTL) và tuỳ chọn giảm chuyển động.
- **Ủng hộ dự án**: mục ở chân trang hiển thị phiên bản, trang chủ dự án, gói npm, nhóm QQ và mã QR ủng hộ.

## Hai nguồn cấu hình

- **Cấu hình máy chủ** áp dụng khi `serviceUrl` không trống. Plugin xác minh phiên bản hợp đồng bootstrap, các trường, origin của URL và danh sách điểm cuối được phép, rồi hiển thị bản tóm tắt trước khi ghi cấu hình.
- **Thiết lập thủ công** áp dụng khi `serviceUrl` trống. Có thể lưu riêng cài đặt thương hiệu và giao diện; đăng nhập chỉ được bật khi có đầy đủ các điểm cuối đăng nhập và đồng bộ.
- Các nguồn không bao giờ được gộp. Chuyển nguồn sẽ xoá bộ nhớ đệm cũ, ảnh được quản lý hoặc trạng thái phiên cũ; việc lưu diễn ra qua `configEditor` của DSH.

## Tài nguyên phát triển máy chủ

Mục “Tài liệu tích hợp máy chủ” hiển thị URL hướng dẫn công khai có gắn phiên bản. Hãy sao chép URL này gửi cho tác nhân máy chủ; đừng gửi đường dẫn bên trong thư mục cài đặt plugin. Hướng dẫn trỏ đến tài liệu hợp đồng và OpenAPI cùng phiên bản phát hành.

## Ngôn ngữ và giao diện

Các locale được hỗ trợ: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Một số locale có sẵn trong DSH và phần còn lại do gói ngôn ngữ DSH cung cấp; plugin đăng ký mọi từ điển. Plugin không có bộ chọn giao diện hay ngôn ngữ riêng.

## Phạm vi hiện tại (0.1.x)

Bản phát hành này triển khai trung tâm cấu hình, xác minh/xem trước bootstrap máy chủ, thiết lập thủ công, ảnh cục bộ, URL tài liệu công khai, mục ủng hộ và giao diện 19 ngôn ngữ. **Chưa được triển khai**: đăng nhập OAuth + PKCE và thông tin xác thực, đồng bộ entitlements, định tuyến mô hình, gắn MCP, phân phối kỹ năng, áp dụng khả năng hiển thị tài khoản trên giao diện. Các bản phát hành sau sẽ sử dụng cùng cấu hình cho những khả năng này. Thương hiệu giao diện chính của DSH đã được áp dụng: logo và tên ở thanh bên cùng biểu tượng màn hình phiên mới tuân theo cấu hình đang hoạt động; khi xóa cấu hình, thương hiệu chính thức của DSH sẽ được khôi phục.

## Dữ liệu và quyền

- Cấu hình nằm trong hồ sơ DSH hiện tại và được ghi qua `configEditor`.
- Ảnh cục bộ và bộ nhớ đệm bootstrap nằm trong thư mục dữ liệu của plugin và được phục vụ qua các tuyến loopback có xác thực, với cơ chế bảo vệ yêu cầu theo Host/Origin.
- Bản phát hành này không yêu cầu hay lưu trữ token của nhân viên hoặc thông tin xác thực mô hình/MCP.

## License

MIT
