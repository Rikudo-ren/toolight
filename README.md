# toolight — かるすぎる部屋

「軽すぎるゲーム」を解釈して作る、多重エンドの脱出謎サイト。

- 超ミニマル（依存ゼロ・システムフォント・効果音はすべて合成）
- 同じ掲示板を**三つの読み方**で解いて三种類の出口へ（表・頭・声）
- 成功の直前に、ゲームが自分の足場（CSS/UI）を外すエンド「はしご外し」
- 5エンド + 真。全エンド後は端片・重ね読み・実測バイトパズル・声の部屋が遊べる
- バイトカウンターは実測（Performance API）。音声を聴くと、本当に重くなる

設計の詳細は [docs/DESIGN.md](docs/DESIGN.md)。

## 開発

```sh
npm run dev    # http://localhost:3000
npm run build  # dist/ へ静的コピー（重さを表示）
npm i --no-save jsdom && node scripts/test.mjs   # 全エンドを通す統合テスト
```

## 音声（irodori-tts / GitHub Actions）

ナレーションは [Irodori-TTS](https://github.com/Aratako/Irodori-TTS) を
[irodori-cpu](https://github.com/nyosegawa/irodori-cpu)（CPU専用ランタイム）で
GitHub Actions 上で合成しています。

```sh
gh workflow run tts.yml              # 全行を再合成
gh workflow run tts.yml -f only=intro,truth
gh run download <run-id> -n voice -D voice/
```

テキストとタグは `tts/lines.json`。声を変えたいときは `voice_caption` /
`seed` を直して再実行してください。音声は初回再生時のみ遅延読み込みされ、
字幕は常にテキストで読めます。
