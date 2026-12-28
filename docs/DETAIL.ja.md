# DSH Customizer

CRM のブランディングとデプロイ設定で DeepSeek Harness をカスタマイズします。プラグインの設定ページからサーバー自動設定またはローカルの手動設定を管理し、公開連携ドキュメントの URL をサーバー側エージェントに直接渡せます。

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · **日本語** · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

## 機能

- **設定センター**：1 つのページで **サーバー設定** と **手動設定** を切り替えられ、明確な選択状態、スライドマーカー、コンテンツのフェードトランジションを備えます。
- **サーバー設定**：完全な bootstrap URL を入力して検証とプレビューを行い、その後で適用します。失敗時は安定したローカライズ済みのエラーコードで理由を示します。
- **手動設定**：ブランド名、ページタイトル、Logo/Favicon、アカウント入口、公式「アカウントと残高」設定の表示切り替え、同期間隔、ログイン文言、OAuth/同期エンドポイント。ユーザー名、パスワード、モデル/MCP トークンはここで入力しません。
- **ローカル画像**：Host が PNG/JPEG/WebP の Logo と PNG/ICO/静的 SVG の Favicon を検証し、内容アドレスでプラグインデータディレクトリに保存します。設定にはプラグイン管理の参照または HTTPS URL のみを保持します。
- **公開連携ドキュメント**：公開された「サーバー連携ドキュメント」URL が 1 つだけあり、コピーと開く操作に対応します。ドキュメントは完全な契約と OpenAPI にリンクします。ページはプロンプト本文やローカルの相対パスをコピーしません。
- **テーマ、言語、モーション**：DSH のテーマと言語に追従し、19 言語（アラビア語の RTL を含む）と「視覚効果を減らす」設定に対応します。
- **プロジェクトを支援**：フッターの入口に、バージョン、プロジェクトホーム、npm パッケージ、QQ グループ、寄付用 QR コードが表示されます。

## 2 つの設定取得元

- **サーバー設定**：`serviceUrl` が空でない場合に適用されます。プラグインは bootstrap の契約バージョン、フィールド、URL オリジン、エンドポイントの許可リストを検証し、設定を書き込む前に要約を表示します。
- **手動設定**：`serviceUrl` が空の場合に適用されます。ブランドと UI の設定だけを保存でき、ログインと同期のエンドポイントがすべて揃った場合にのみログインが有効になります。
- 取得元は統合されません。取得元を切り替えると、古いキャッシュ、管理対象の画像、古いセッション状態がクリアされます。保存は DSH の `configEditor` を通じて行われます。

## サーバー開発リソース

「サーバー連携ドキュメント」セクションには、バージョン付きの公開ガイド URL が表示されます。その URL をサーバー側エージェントにコピーしてください。プラグインのインストールディレクトリ内のパスは送らないでください。ガイドは同じリリースバージョンの契約と OpenAPI のドキュメントを指します。

## 言語とテーマ

対応ロケール：`zh`、`zh-Hant`、`en`、`ar`、`de`、`es`、`fr`、`hi`、`id`、`it`、`ja`、`ko`、`nl`、`pl`、`pt`、`ru`、`th`、`tr`、`vi`。一部のロケールは DSH に組み込まれており、残りは DSH の言語パックから提供されます。プラグインはすべての辞書を登録します。独自のテーマや言語セレクターはありません。

## 現在の範囲（0.1.x）

このリリースでは、設定センター、サーバー bootstrap の検証/プレビュー、手動設定、ローカル画像、公開ドキュメント URL、プロジェクト支援の入口、19 言語の UI を実装しています。**未実装**：OAuth + PKCE ログインと認証情報、権限同期、モデルルーティング、MCP のマウント、スキル配信、アカウント UI の表示/非表示の適用。今後のリリースは、これらの機能に同じ設定を利用します。 DSH メイン画面のブランド表示を適用します：サイドバーのロゴと名前、新規セッションのヒーローマークは現在の設定に従い、設定を削除すると DSH 公式ブランドに戻ります。

## データと権限

- 設定は現在の DSH プロファイルに保存され、`configEditor` を通じて書き込まれます。
- ローカル画像と bootstrap キャッシュはプラグインデータディレクトリにあり、認証済みのループバックルートを通じて配信されます。リクエストは Host/Origin によるリクエストフェンスを通過する必要があります。
- このリリースでは、従業員トークンやモデル/MCP の認証情報を要求も保存もしません。

## ライセンス

MIT
