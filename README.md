# toolight — かるすぎる部屋

「軽すぎるゲーム」を丁寧に解釈して作った、多重エンドの脱出謎サイト。

- **依存ゼロ・画面に画像0枚・効果音ファイル0個**（96.5 KB / gzip 28.5 KB。音は WebAudio で合成）
- リンクのプレビューだけは1枚の絵（`og.png`、この部屋の立面図を同じ数字から描いたもの）
- 一枚の掲示板を**三つの読み方**で解く（表・頭・声）。クリア後、同じ謎を別の食べ方で
- **七つの終わりと、ひとつの真**。TRUE のあとに、はしごを外される（END 6「あとがま」）
- 全エンドのあとに、**手紙・再読・設計ノート・台帳への署名**のある「自由の間」
- 重さは実測。音声を聴くと、本当に重くなる（バイトが増える）

## 遊びかた

扉に鍵を入れるだけ。鍵は全部、部屋のどこかに書いてあります。
詰まったら「はしご」を開いてください（8段）。灯を消すと、字がひとつ増えます。

> ネタバレを含む設計の記録は [docs/DESIGN.md](docs/DESIGN.md)。

## 開発

```sh
npm run dev    # http://localhost:3000
npm run build  # dist/ へ静的コピー（重さを表示）
npm i --no-save jsdom && node scripts/test.mjs   # 全エンドを通す統合テスト（20群）
```

デプロイは Vercel（`npm run build` → `dist/`）。`vercel.json` に出力先を書いてあります。

## 音声（Irodori-TTS / GitHub Actions）

ナレーションは [Irodori-TTS](https://github.com/Aratako/Irodori-TTS) を
[irodori-cpu](https://github.com/nyosegawa/irodori-cpu)（CPU専用ランタイム）で
GitHub Actions 上で合成しています。12本・約2.1 MB、すべて同じ声。

```sh
gh workflow run tts.yml              # 全行を再合成
gh workflow run tts.yml -f only=intro,truth
gh run download <run-id> -n voice -D voice/
```

台本は `tts/lines.json`。声を変えたいときは `voice_caption` / `seed` を直して再実行するだけです。
`voice/manifest.json` に行ごとのハッシュを残しているので、変わった行だけ合成されます。
音声は初回再生時のみ遅延読み込みされ、字幕は常にテキストで読めます。
