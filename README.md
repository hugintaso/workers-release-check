# Cloudflare Workersのリリース検証

予定したWorkerの版が有効になっていることと、配信ファイルが想定どおりであることを別々に照合する、オフラインの検証ツールです。版だけが合っていても、配信ファイルが異なれば成功にしません。

- 入力：予定した版・切り戻し候補・ファイルのSHA-256、確認時点の有効版、および確認のために取得したファイル。
- 出力：各項目の照合結果と、判断に使う前の版。終了コードは一致が0、不一致が1、入力・操作エラーが2です。
- 範囲：単一バージョンを照合するオフラインの読み取り専用サンプルです。段階配備、Cloudflareへの通信、実配備、自動切り戻しは行いません。

Node.js 20以上。架空データで試すには次を実行してください。

```sh
node verify-release.mjs examples/expected.json examples/observed/deployment.json examples/observed/assets
node --test verify-release.test.mjs
```

配備の照合に使う場合、有効版は配備先から、配信ファイルは利用者に配信されるURLから別々に取得し、ローカルに保存してから照合します。このサンプル自体は観測記録の取得元や第三者の配備を検証しません。

## 版不一致の検証例

配信ファイルは一致しますが、有効版が予定と異なるため、ツールはMISMATCHを報告して終了コード1で終了します。

```sh
node verify-release.mjs examples/expected.json examples/observed/deployment-mismatch.json examples/observed/assets
```
