# DSH Customizer · dsh-customizer

**Trung tâm cấu hình trực quan cho DeepSeek Harness: tạo thương hiệu DSH với tên, logo, mục tài khoản từ CRM và các điểm cuối đăng nhập/đồng bộ tuỳ chọn. Hỗ trợ cấu hình do máy chủ quản lý, thiết lập thủ công cục bộ, ảnh cục bộ được quản lý và tài liệu tích hợp công khai mà tác nhân máy chủ có thể đọc trực tiếp.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · **Tiếng Việt**

`@laraveladmin/dsh-customizer` · v0.1.1 · DSH `^0.4.0-rc.1` · MIT

## Xem trước

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Vấn đề được giải quyết

Khi một tổ chức triển khai DSH, thương hiệu, lối vào đăng nhập và các điểm cuối đồng bộ thường được quản lý bởi máy chủ CRM thay vì để từng nhân viên tự nhập trên từng máy. DSH Customizer bổ sung một trung tâm cấu hình trong **Plugin → DSH Customizer → Cài đặt**. Quản trị viên triển khai có thể nhập URL bootstrap của máy chủ và xem trước cấu hình, hoặc tự cấu hình thương hiệu và giao diện khi không có máy chủ. Hai nguồn loại trừ lẫn nhau và không bao giờ được gộp.

## Tính năng

- **Cấu hình do máy chủ quản lý**: nhập URL bootstrap đầy đủ; plugin tìm nạp và xác minh phản hồi theo hợp đồng 1.x, hiển thị bản xem trước và chỉ lưu sau khi xác nhận. Khi thất bại, lỗi hiển thị lý do và không bao giờ âm thầm chuyển sang thiết lập thủ công.
- **Thiết lập thủ công**: tên thương hiệu, tiêu đề trang, logo/favicon, mục tài khoản ở góc dưới bên trái, khả năng hiển thị cài đặt tài khoản chính thức, chu kỳ đồng bộ và các điểm cuối OAuth/entitlements tuỳ chọn. Vẫn có thể lưu cài đặt thương hiệu và giao diện khi các điểm cuối đăng nhập và đồng bộ chưa đầy đủ.
- **Ảnh cục bộ được quản lý**: logo PNG/JPEG/WebP và favicon PNG/ICO/SVG tĩnh. Host kiểm tra định dạng, kích thước và dung lượng, lưu nội dung vào thư mục dữ liệu của plugin theo hash nội dung, và cấu hình chỉ lưu tham chiếu `asset:<id>` — không bao giờ lưu đường dẫn cục bộ gốc.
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

1. Trong **Cấu hình máy chủ**, dán URL bootstrap đầy đủ từ máy chủ CRM của bạn, nhấp **Xác minh và tải cấu hình**, xem lại bản xem trước, rồi nhấp **Áp dụng cấu hình**.
2. Khi không có máy chủ, hãy chuyển sang **Thiết lập thủ công**, nhập tên thương hiệu và lưu. Điền logo, favicon, mục tài khoản, chu kỳ đồng bộ và các điểm cuối đăng nhập/đồng bộ đầy đủ khi cần.
3. Trong **Tài liệu tích hợp máy chủ**, sao chép URL tài liệu công khai và gửi cho tác nhân máy chủ của bạn. Tài liệu liên kết tới hợp đồng đầy đủ và OpenAPI.
4. Để xoá cấu hình, hãy dùng **Xoá cấu hình** trong mục cấu hình đang áp dụng và xác nhận. Việc xoá sẽ dọn bộ nhớ đệm của plugin, ảnh được quản lý và trạng thái plugin về sau mà không ảnh hưởng đến tài khoản DSH gốc.

## Tích hợp máy chủ

Hướng dẫn tích hợp công khai (khả dụng sau khi phát hành `@laraveladmin/dsh-customizer@0.1.1`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md`

Hướng dẫn chứa các liên kết công khai gắn với phiên bản cụ thể tới hợp đồng đầy đủ và OpenAPI. Phần triển khai máy chủ không được dựa vào đường dẫn cục bộ bên trong thư mục cài đặt plugin; hợp đồng công khai và OpenAPI là nguồn sự thật duy nhất.

## Phạm vi hiện tại (0.1.x)

Bản phát hành này triển khai trung tâm cấu hình, xác minh/xem trước bootstrap máy chủ, thiết lập thủ công, quản lý ảnh cục bộ, xoá cấu hình, URL tài liệu công khai, mục ủng hộ và giao diện đa ngôn ngữ đầy đủ. **Chưa được triển khai**: đăng nhập OAuth và lưu trữ token, đồng bộ entitlements, định tuyến mô hình và mô hình mặc định, gắn MCP động, phân phối kỹ năng, áp dụng khả năng hiển thị tài khoản trên giao diện. Đừng coi những khả năng sắp tới này là đã có trong bản phát hành này. Thương hiệu giao diện chính của DSH đã được áp dụng: logo và tên ở thanh bên cùng biểu tượng màn hình phiên mới tuân theo cấu hình đang hoạt động; khi xóa cấu hình, thương hiệu chính thức của DSH sẽ được khôi phục.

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
