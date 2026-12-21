# Cross-Vault Links — 別のObsidian VaultのノートをWikiLinkで開く

【[English](README.md) | 日本語】

Cross-Vault Linksは、`[[img:photo.jpg]]` のように接頭辞を付けたWikiLinkをクリックすると、その名前のファイルを別の[Obsidian](https://obsidian.md) Vaultで開くプラグインです。どの接頭辞がどのVaultを指すかは、自分で決められます。

Obsidianの通常のWikiLinkは、1つのVaultの中でしか使えません。別のVaultにあるノートの名前を通常のWikiLinkとして書いてクリックすると、今のVaultに空のノートができてしまいます。このプラグインを使うと、画像、仕事、資料などでVaultを分けたまま、短いリンクでVaultの間を行き来できます。

![全体の図。main-vaultで通常のリンクlake-morning.jpgをクリックすると、ファイルが別のVaultにあるため、空のノートができてしまう。接頭辞を付けたimg:lake-morning.jpgをクリックすると、image-vaultのファイルが開く。使い方は、プラグインを入れる、接頭辞とVault名を決める、接頭辞を付けてリンクを書く、の3段階。](images/overview-ja.png)

## 使用例

`main-vault` でノートを書き、写真は `image-vault` に置いているとします。接頭辞 `img` に `image-vault` を割り当てると、リンクは次のように動きます。

| `main-vault` に書くリンク | クリックしたときの動作 |
| --- | --- |
| `[[img:photo.jpg]]` | `image-vault` で `photo.jpg` を開く |
| `[[img:photo.jpg\|夕焼け]]` | `image-vault` で `photo.jpg` を開く。リンクの表示は「夕焼け」になる |
| `[[img:Camera settings#Night]]` | `image-vault` の `Camera settings` を、見出し `Night` の位置で開く |
| `[[photo.jpg]]` | Obsidianの通常のWikiLinkとして動く |

プロパティに書いたリンクも使えます。

```yaml
photos:
  - "[[img:photo.jpg]]"
```

別のVaultへのリンクには、小さな ↗ が付きます。リンクにマウスポインターを重ねると、行き先のVault名が表示されます。

![main-vaultのノート。プロパティと本文にある、別のVaultへのリンクに小さな矢印が付いている。](images/main-vault-ja.png)

このノートで `img:lake-morning.jpg` をクリックすると、`image-vault` でその画像が開きます。

![リンクをクリックした後、image-vaultにlake-morning.jpgが表示されている。](images/image-vault.png)

## インストール

Cross-Vault Linksを使うには、Obsidian 1.6.0以降が必要です。このプラグインは**リンクを書く側**のVaultにインストールしてください。開かれる側のVaultには、そのVaultからもリンクを張る場合にだけインストールが必要です。

このプラグインは、Obsidianのコミュニティプラグインの一覧にはまだ載っていません。次のどちらかの方法でインストールしてください。

### 手動でインストールする

1. [最新のリリース](https://github.com/tuckn/obsidian-cross-vault-links/releases/latest)から、`main.js`、`manifest.json`、`styles.css` をダウンロードします。
2. ダウンロードした3つのファイルを `<vault>/.obsidian/plugins/cross-vault-links/` に置きます。
3. Obsidianを再読み込みし、**設定 → コミュニティプラグイン**で**Cross-Vault Links**を有効にします。

### BRATでインストールする

[BRAT](https://github.com/TfTHacker/obsidian42-brat)は、コミュニティプラグインの一覧に載っていないプラグインをGitHubからインストールし、更新もできる、別の作者によるプラグインです。BRATをすでに使っている場合や、Cross-Vault Linksの更新を自動で受け取りたい場合に便利です。

1. **設定 → コミュニティプラグイン**から**BRAT**をインストールし、有効にします。
2. BRATの設定で**Beta プラグインを追加**を選び、`tuckn/obsidian-cross-vault-links` を入力します。
3. **設定 → コミュニティプラグイン**で**Cross-Vault Links**が有効になっていることを確かめます。

## 使い始める

1. 使っている端末のObsidianで、リンクを書く側と開かれる側の両方のVaultを一度開いておきます。Vaultの切り替え画面に両方のVaultが表示されていれば準備完了です。
2. リンクを書く側のVaultで**設定 → Cross-Vault Links**を開き、**Add prefix**を選びます。
3. `img` のような短い接頭辞と、Vaultの切り替え画面に表示される行き先のVault名（通常はフォルダ名）を入力します。パスは入力しません。
4. ノートに `[[img:photo.jpg]]` のようなリンクを書き、そのリンクをクリックします。

行き先のVaultからも元のVaultへ戻れるようにするには、行き先のVaultにもCross-Vault Linksをインストールし、逆向きの接頭辞を追加します。

| 設定するVault | 接頭辞 | Vault名 | リンクの例 |
| --- | --- | --- | --- |
| `main-vault` | `img` | `image-vault` | `[[img:photo.jpg]]` |
| `image-vault` | `notes` | `main-vault` | `[[notes:Project plan]]` |

## リンクの動作

- **別のVaultを開くのは、設定した接頭辞が付いたリンクだけです。** ほかのリンクは、Obsidianの通常の動作のままです。今のVaultにも `photo.jpg` がある場合でも、`[[img:photo.jpg]]` は `image-vault` のファイルを開きます。例外として、`img:photo.jpg` のように接頭辞まで含む名前のファイルが今のVaultにある場合は、今のVaultのそのファイルを開きます。
- **ファイルは名前で探します。** このプラグインが相手のVaultに渡すのは、ファイル名と、見出し（`#見出し`）またはブロック参照（`#^ブロック`）だけです。`[[img:archive/photo.jpg]]` のフォルダ名 `archive` は渡しません。相手のVaultの中では、ファイル名が重複しないようにしてください。
- **相手のVaultにファイルがない場合でも、ノートは作られません。** 相手のVaultが、ファイルがないことを知らせます。
- **接頭辞の大文字と小文字は区別しません。** `IMG` と `img` は同じ接頭辞として扱われます。接頭辞には空白と `: # ^ | [ ] / \` は使えず、設定に入力しても自動で取り除かれます。設定に同じ接頭辞が2つある場合は、Vault名が入っている行のうち、上の行が使われます。
- **↗ は、リンクに設定済みの接頭辞が付いていることを示します。** このプラグインは、相手のVaultにファイルがあるかどうかは確かめていません。↗ は、リーディングビュー、ライブプレビュー、プロパティのリンクに付きます。

このプラグイン自体は通信をしません。リンクを開くときは、Obsidian標準の `obsidian://open` をこの端末のObsidianに渡します。プラグインの設定は、各Vaultの `.obsidian/plugins/cross-vault-links/data.json` に保存されます。

## リンクが開かないとき

1. リーディングビューで、リンクに ↗ が付いているかを確かめます。付いていなければ、リンクの接頭辞が設定と合っているかを確かめます。設定を変えた直後は、ノートを開き直してください。
2. 設定したVault名が、Vaultの切り替え画面の表示と同じかを確かめます。
3. 使っている端末で、相手のVaultを一度開いたことがあるかを確かめます。
4. 相手のVaultに、リンクに書いた名前のファイルがあるかを確かめます。

それでもリンクが開かない場合は、Obsidianのバージョン、OS、リンクの書き方を添えて、[Issue](https://github.com/tuckn/obsidian-cross-vault-links/issues)で知らせてください。

## 制限

- `![[img:photo.jpg]]` のような埋め込みでは、別のVaultの内容を表示できません。
- バックリンク、グラフビュー、リンクの入力補完は、別のVaultを対象にしません。別のVaultでファイル名を変えても、そのファイルへのリンクは更新されません。
- ソースモードでは ↗ が付きません。ライブプレビューの ↗ は実験的な機能で、テーマやObsidianの更新によって表示が変わることがあります。
- リンクの別名の中に、さらにWikiLinkを書く形には対応していません。
- Obsidianには、リンクの開き方を変える公式の手段がないため、このプラグインはObsidian内部の `workspace.openLinkText` を包んで動作を変えています。Obsidianの更新で動かなくなる可能性があります。プラグインを無効にすると、Obsidianの元の動作に戻ります。
- 動作を確かめたのはWindowsとAndroidです。macOS、Linux、iOSでは確かめていません。

## 開発

`main.js` がそのままソースコードで、ビルドは不要です。テストはNode.js 20以降で実行します。

```shell
node --test
```

テストは、Obsidianと、Obsidian内蔵のCodeMirrorモジュールを模擬したもので動きます。リンクの開き方や見た目を変えた場合は、Obsidianでも動作を確かめてください。`test-vaults/` に、架空のノートと、プログラムで描いたイラストを入れた確認用のVault `main-vault` と `image-vault` があります。両方のフォルダをObsidianでVaultとして開き、手元の `main.js`、`manifest.json`、`styles.css` を、それぞれの `.obsidian/plugins/cross-vault-links/` に入れて、[使い始める](#使い始める)の表のとおりに接頭辞を追加します。`.obsidian` フォルダはGitの管理対象外です。準備ができたら、次の点を確かめます。

- 別名のないリンクと別名付きのリンクが、リーディングビューとライブプレビューの両方で開くこと。
- 編集中も ↗ が正しい位置に付き、マウスポインターを重ねるとVault名が表示されること。
- 相手のVaultにファイルがないときに、ノートが作られないこと。
- ソースモード、インラインコード、接頭辞のないリンクが、通常どおり動くこと。

リリースするときは、`manifest.json`、`versions.json`、`package.json` を同じバージョンにし、[CHANGELOG.md](CHANGELOG.md)を更新して、そのバージョンのタグをpushします。タグをpushすると、GitHub Actionsがテストを実行し、プラグインの3ファイル（`main.js`、`manifest.json`、`styles.css`）を添付したリリースの下書きを作ります。

## 変更履歴とライセンス

バージョンごとの変更は[CHANGELOG.md](CHANGELOG.md)（英語）にあります。ライセンスは[MIT](LICENSE)です。
