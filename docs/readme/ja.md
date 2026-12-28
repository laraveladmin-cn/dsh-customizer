# DSH Customizer · dsh-customizer

**DeepSeek Harness のためのビジュアル設定センターを提供するプラグインです。CRM の名称、Logo、アカウント入口、任意のログイン/同期エンドポイントで DSH をブランディングできます。サーバー自動設定、ローカルでの手動設定、プラグインが管理するローカル画像、サーバー側エージェントが直接読める公開連携ドキュメントに対応します。**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · **日本語** · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.1.1 · DSH `^0.4.0-rc.1` · MIT

## プレビュー

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## 解決する課題

組織が DSH を導入するとき、ブランド、ログイン入口、同期エンドポイントは通常 CRM サーバーが一元管理しており、従業員やマシンごとに同じ内容を入力させるべきではありません。DSH Customizer は **プラグイン → DSH Customizer → 設定** に設定センターを追加します。導入管理者はサーバーの bootstrap URL を入力して設定をプレビューできるほか、サーバーがない場合はブランドと UI を手動で設定できます。2 つの取得元は排他的で、統合されることはありません。

## 機能

- **サーバー自動設定**：完全な bootstrap URL を入力すると、プラグインが契約 1.x のレスポンスを取得して検証し、プレビューを表示したうえで、確認後にのみ保存します。失敗時は理由を明示し、手動設定へ黙って切り替えることはありません。
- **手動設定**：ブランド名、ページタイトル、Logo/Favicon、左下のアカウント入口、公式「アカウントと残高」設定の表示切り替え、同期間隔、任意の OAuth/権限同期エンドポイント。ログインと同期のエンドポイントが不完全でも、ブランドと UI の設定は保存できます。
- **プラグインが管理するローカル画像**：PNG/JPEG/WebP の Logo と PNG/ICO/静的 SVG の Favicon に対応します。Host が形式、画像サイズ、ファイルサイズを検証し、内容ハッシュに基づいてプラグインデータディレクトリへ保存します。設定には `asset:<id>` 参照のみを保存し、元のローカルパスは記録しません。
- **公開連携ドキュメント URL**：「サーバー連携ドキュメント」セクションには、公開済みのドキュメント URL が 1 つだけ表示され、**ドキュメント URL をコピー** と **ドキュメントを開く** を備えます。サーバー側エージェントはその URL を読むだけで連携ガイド、完全な契約、OpenAPI にたどり着けます。ページはプロンプト全文やプラグインのインストールディレクトリ内の相対パスをコピーしなくなりました。
- **テーマとモーション**：ページは DSH の `--dsw-alias-*` テーマトークンを使用し、DSH のライト/ダークテーマに追従します。タブには明確な選択状態があり、スライド/フェードのトランジションはシステムの「視覚効果を減らす」設定を尊重します。
- **19 言語の UI**：DSH の現在の UI 言語に従い、`zh`、`zh-Hant`、`en`、`ar`、`de`、`es`、`fr`、`hi`、`id`、`it`、`ja`、`ko`、`nl`、`pl`、`pt`、`ru`、`th`、`tr`、`vi` に対応します。アラビア語は RTL レイアウトです。
- **プロジェクトを支援**：フッターの入口から、バージョン、プロジェクトホーム、npm パッケージ、QQ グループ、寄付用 QR コードを展開して確認できます。
- **安全な保存**：設定は DSH の `configEditor` を通じてのみ保存されます。Host API のルートはループバック限定で、リクエストのオリジンを検証します。

## インストール

公開後は、DSH のプラグインマーケットで `DSH Customizer` または `@laraveladmin/dsh-customizer` を検索してください。このリポジトリの `market/index.json` をカスタムインデックスソースとして追加し、そこから検索してインストールすることもできます。

エージェントにインストールを依頼するには：

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

開発時にローカルのチェックアウトを使う場合は、**プラグイン → プラグインを追加** でこのディレクトリを選択するか、`plugin_manager` の `install_bundle` にディレクトリの絶対パスを指定します。インストール後、**プラグイン → DSH Customizer → 設定** を開いてください。プロファイルの `package.json` や `cordis.patch.yml` を手動で編集しないでください。

## 使い方

1. **サーバー設定** で CRM サーバーから提供された完全な bootstrap URL を貼り付け、**検証して読み込む** をクリックします。プレビューを確認してから **設定を適用** をクリックしてください。
2. サーバーがない場合は **手動設定** に切り替え、ブランド名を入力して保存します。必要に応じて Logo、Favicon、アカウント入口、同期間隔、完全なログイン/同期エンドポイントを入力してください。
3. **サーバー連携ドキュメント** で公開ドキュメントの URL をコピーし、サーバー側エージェントに送ります。ドキュメントから完全な契約と OpenAPI に移動できます。
4. 設定を削除するには、現在有効な設定のセクションで **設定を削除** をクリックし、確認します。削除するとプラグインのキャッシュ、管理対象の画像、プラグインの後続状態がクリアされますが、DSH ネイティブのアカウントには影響しません。

## サーバー連携

公開連携ガイド（`@laraveladmin/dsh-customizer@0.1.1` の公開後に利用可能）：

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md`

このガイドには、バージョン固定された完全な契約と OpenAPI の公開リンクが含まれています。サーバー側の実装は、プラグインのインストールディレクトリ内のローカルパスに依存せず、公開契約と OpenAPI を唯一の情報源としてください。

## 現在の範囲（0.1.x）

このリリースでは、設定センター、サーバー bootstrap の検証/プレビュー、手動設定、管理対象のローカル画像、設定の削除、公開ドキュメント URL、プロジェクト支援の入口、多言語 UI を実装しています。**未実装**：OAuth ログインとトークン保存、権限同期、モデルルーティングと既定モデル、MCP の動的マウント、スキル配信、アカウント UI の表示/非表示の適用。これらの計画された機能を、このリリースで利用可能な機能として扱わないでください。 DSH メイン画面のブランド表示を適用します：サイドバーのロゴと名前、新規セッションのヒーローマークは現在の設定に従い、設定を削除すると DSH 公式ブランドに戻ります。

## 開発

```bash
pnpm install
pnpm run build       # lib/client.js と公開ガイド lib/SERVER_AGENT_GUIDE.md をビルド
pnpm run check:lines # 手書きコードファイルは 800 行以下
pnpm test            # Node 標準のテストランナー
pnpm run verify      # ビルド + 行数チェック + テスト
pnpm run index       # market/index.json を生成
pnpm run docs:check  # 公開後に公開ドキュメント URL の到達性を確認
```

プロジェクトのルールは [AGENTS.md](../../AGENTS.md)、アーキテクチャとマイルストーンは [docs/code-structure.md](../code-structure.md)、リリース手順は [docs/RELEASE.md](../RELEASE.md) を参照してください。サーバーの完全な契約は [docs/server-api-contract.md](../server-api-contract.md) と [docs/server-api-openapi.yaml](../server-api-openapi.yaml)、連携ガイドのソースは [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md) です。

## プロジェクトを支援

DSH Customizer が役に立ったら、作者にコーヒーをごちそうできます。支援は完全に任意で、オープンソースライセンス、機能、更新には影響しません。

- QQ グループ：**391528810**
- [Alipay の QR コード](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [WeChat Pay の QR コード](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- プラグイン内の入口：設定ページ下部の **プロジェクトを支援**

## ライセンス

MIT © 2026 zhangshiping
