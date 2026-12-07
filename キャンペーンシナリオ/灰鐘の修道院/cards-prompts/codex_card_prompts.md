# 灰鐘の修道院 ハンドアウトカード Codex用プロンプト（1ブロック＝1回の貼り付け）

## カード1 灰色の手の手紙（キーアイテム）

見せる場面: 第1話 牙の洞窟・頭目の間（グラッシュの革袋）

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card01_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card01.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card01.json を実行し、完成した cards/card01.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード1",
  "type": "キーアイテム",
  "title": "灰色の手の手紙",
  "body": "丁寧に折り畳まれた羊皮紙。灰色の封蝋には、閉じた目を手のひらに抱く紋章が押されている。\n\n「次の新月までに霧沼の塔を探れ。\n鐘の舌を見つけた者には、約束の金を倍払う。\n　　　　　　　　　　―― S」",
  "footer": "灰鐘の修道院・第1話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A folded, aged parchment letter lying on a rough wooden table beside a guttering candle and a few gold coins. The letter is sealed with a blob of ash-grey wax stamped with an emblem of an open palm with a single closed eye in its center. The handwriting on the visible part is tiny, blurred and illegible. Shallow depth of field, ominous mood.
```

## カード2 燃え残りの記録簿（キーアイテム）

見せる場面: 第2話 見張り塔2階・崩れた書庫

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card02_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card02.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card02.json を実行し、完成した cards/card02.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード2",
  "type": "キーアイテム",
  "title": "燃え残りの記録簿",
  "body": "表紙に聖オルヴァン修道院の太陽の印。焦げた頁に、震える字でこう記されている。\n\n「鐘舌は水の守りのもとに沈む。七つの鐘を上より数え、守りの調べにて開くべし」",
  "footer": "灰鐘の修道院・第2話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A half-burnt leather-bound monastery record book lying open among charred pages and fallen bookshelves, a faded golden sun emblem on its cover. Grey daylight falls through a hole in the ceiling. The writing on the pages is illegible and faded.
```

## カード3 屋上の刻文（キーアイテム）

見せる場面: 第2話 見張り塔3階・屋上の鐘台

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card03_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card03.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card03.json を実行し、完成した cards/card03.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード3",
  "type": "キーアイテム",
  "title": "屋上の刻文",
  "body": "鐘のない鐘台の床石に、七つの鐘を縦に並べた模様と文字が彫られている。\n\n「上から七つ、守りの調べ」",
  "footer": "灰鐘の修道院・第2話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Top of a ruined stone watchtower in a misty marsh: an empty wooden bell frame with no bell against a grey sky, and in the floor a large carved flagstone showing seven small bells stacked in a vertical column. Moss, wind, drifting fog, a distant hill with a dark bell tower silhouette on the horizon.
```

## カード4 七つの鐘の鉄箱（キーアイテム）

見せる場面: 第2話 見張り塔地下・水没した礼拝室

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card04_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card04.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card04.json を実行し、完成した cards/card04.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード4",
  "type": "キーアイテム",
  "title": "七つの鐘の鉄箱",
  "body": "祭壇の下、黒い水に沈む錆びた鉄の箱。蓋には縦に並んだ七つの鐘の浮き彫り。どの鐘も指で押せるようにわずかに浮き上がっている。鍵穴はどこにもない。",
  "footer": "灰鐘の修道院・第2話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A rusted iron chest half submerged in black water beneath a small stone altar in a flooded underground chapel. Its lid bears seven raised bell-shaped buttons in a vertical row. Torchlight reflects on the rippling water, stone pillars in the background.
```

## カード5 銀の鐘舌（キーアイテム）

見せる場面: 第2話 鉄箱が開いたとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card05_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card05.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card05.json を実行し、完成した cards/card05.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード5",
  "type": "キーアイテム",
  "title": "銀の鐘舌",
  "body": "色褪せた紫の布にくるまれた、腕ほどの長さの銀の棒。先端は丸く膨らみ、祈りの文字がびっしりと刻まれている。暗い地下室で、それ自身が光を放つかのように淡く輝いている。\n\n灰鐘を沈黙させるために外された、封印の鍵。",
  "footer": "灰鐘の修道院・第2話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A long silver bell clapper (an arm-length silver rod with a rounded heavy end) resting on faded purple cloth inside an opened iron chest. The silver is covered in tiny engraved decorative patterns and glows faintly with soft holy light in a dark wet stone chamber.
```

## カード6 シュッサの骨の笛（キーアイテム）

見せる場面: 第2話 シュッサに卵を返したとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card06_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card06.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card06.json を実行し、完成した cards/card06.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード6",
  "type": "キーアイテム",
  "title": "シュッサの骨の笛",
  "body": "リザードフォークの狩人から贈られた、小さな骨の笛。\n\n「困ったとき、沼に向かって三度吹け。我らの戦士が来る」\n\n（一度だけ、リザードフォークの戦士2体が助けに来る）",
  "footer": "灰鐘の修道院・第2話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A small primitive flute carved from a pale bone, wrapped with reed cord and a green scale charm, held in a scaly green clawed hand reaching out toward the viewer. Misty marsh reeds in the background, soft morning light.
```

## カード7 封印の扉（キーアイテム）

見せる場面: 第3話 地下墓所への階段の底

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card07_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card07.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card07.json を実行し、完成した cards/card07.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード7",
  "type": "キーアイテム",
  "title": "封印の扉",
  "body": "地下墓所の入口をふさぐ青銅の大扉。太陽を象った聖印の下に、古い文字が刻まれている。\n\n「光を持つ者のみ通るべし」",
  "footer": "灰鐘の修道院・第3話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. At the bottom of a narrow stone staircase, a massive ancient bronze double door with a large engraved holy sun symbol at its center, green patina, flanked by stone pillars. A single torch lights the scene from the viewer's side, deep darkness around.
```

## カード8 修道院長の写本（キーアイテム）

見せる場面: 第3話 地下墓所・崩れた写字室

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card08_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card08.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card08.json を実行し、完成した cards/card08.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード8",
  "type": "キーアイテム",
  "title": "修道院長の写本",
  "body": "修道院長オルヴァンの署名入りの記録。後の頁は乱暴に破り取られている。\n\n「騎士ガルヴィンを封じし灰鐘、上より下へ七度打たば封はいよいよ固く、下より上へ三度打たば封は解ける。この秘事、決して外に漏らすべからず」",
  "footer": "灰鐘の修道院・第3話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. An old illuminated manuscript lying open on a scriptorium writing desk among scattered papers and a fresh candle; several pages have been violently torn out, leaving ragged edges. Fallen ceiling stones in the background, an ash-drawn hand symbol faintly visible on the floor. The script is illegible.
```

## カード9 聖別の油（キーアイテム）

見せる場面: 第3話 オルヴァンの霊から受け取ったとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card09_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card09.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card09.json を実行し、完成した cards/card09.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード9",
  "type": "キーアイテム",
  "title": "聖別の油",
  "body": "蝋で封をされた小瓶。修道院長オルヴァンの祈りが込められている。\n\n（3回分。武器に塗ると1時間、その武器は魔法の武器として扱われ、アンデッドに命中すると追加で1d6光輝ダメージ）",
  "footer": "灰鐘の修道院・第3話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A small glass vial of golden oil sealed with white wax and a tiny silver sun charm, resting on a white stone sarcophagus lid. A soft golden ghostly glow surrounds it in a dark crypt.
```

## カード10 骨の鐘舌（キーアイテム）

見せる場面: 第4話 鐘室でセイラスと対峙したとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card10_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card10.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card10.json を実行し、完成した cards/card10.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード10",
  "type": "キーアイテム",
  "title": "骨の鐘舌",
  "body": "掘り返された僧たちの骨を束ねて作られた、禍々しい鐘舌。セイラスはこれで灰鐘を下から打ち上げ、百年の封印を解こうとしている。",
  "footer": "灰鐘の修道院・第4話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A sinister bell clapper made of human bones bound together with grey cord and wire, gripped in a gaunt hand whose palm bears a tattoo of a closed eye. Sickly green light, a huge bronze bell rim looming in the background.
```

## カード11 セイラスの地図の切れ端（キーアイテム）

見せる場面: 第4話 エピローグ・キャンペーンの終幕

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card11_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card11.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card11.json を実行し、完成した cards/card11.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード11",
  "type": "キーアイテム",
  "title": "セイラスの地図の切れ端",
  "body": "セイラスの懐から見つかった、破れた古地図の一片。見知らぬ山地と川筋の上に、灰で描いた手の印がひとつ。余白に走り書き。\n\n「沈黙の主は一人ではない」",
  "footer": "灰鐘の修道院・第4話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A torn fragment of an old hand-drawn map showing unfamiliar mountains and a winding river, with a smudged grey ash handprint marking one location. Lying on stone in early dawn light. Any writing on the map is illegible.
```

## カード12 ハシバミ村と丘の鐘楼（情景）

見せる場面: 第1話 冒険の始まり

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card12_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card12.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card12.json を実行し、完成した cards/card12.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード12",
  "type": "情景",
  "title": "ハシバミ村と丘の鐘楼",
  "body": "王国の東の果て、ヴェルデン辺境。街道の先に、木の柵と粉ひき小屋を持つ小さな村が見えてくる。村の西、なだらかな丘の頂には、百年鳴らない鐘楼が黒々と空を指している。",
  "footer": "灰鐘の修道院・第1話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Wide landscape at late afternoon: a dirt road winding toward a small frontier farming village with a wooden palisade, thatched roofs and a water mill, surrounded by dark forest. Beyond the village, on a gentle hilltop, the ruins of an abbey with a tall black stone bell tower against a golden-grey sky. A covered wagon on the road in the foreground.
```

## カード13 牙の洞窟（情景）

見せる場面: 第1話 牙の洞窟に着いたとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card13_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card13.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card13.json を実行し、完成した cards/card13.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード13",
  "type": "情景",
  "title": "牙の洞窟",
  "body": "白い石灰岩の崖に、獣の顎のように尖った岩に縁取られた洞穴が口を開けている。入口には骨や毛皮の切れ端。奥から煙と獣脂の匂い、甲高い笑い声。",
  "footer": "灰鐘の修道院・第1話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A cave mouth in a pale limestone cliff in a dark forest, framed by jagged rocks like the teeth of a beast's jaw. Scattered bones and scraps of fur at the entrance, a thin trail of smoke and faint orange firelight from deep inside. Twilight.
```

## カード14 霧沼の見張り塔（情景）

見せる場面: 第2話 見張り塔に近づいたとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card14_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card14.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card14.json を実行し、完成した cards/card14.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード14",
  "type": "情景",
  "title": "霧沼の見張り塔",
  "body": "霧の切れ間に現れた、苔むした円い石の塔。屋根は落ち、壁の上半分は崩れかけている。朽ちた扉の向こうで、焚き火の明かりが揺れている。",
  "footer": "灰鐘の修道院・第2話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A ruined round mossy stone watchtower leaning slightly, standing on a small rise in a misty marsh with reeds and dead trees. Its roof has collapsed; warm campfire light flickers through a half-open rotten door. Thick white fog all around.
```

## カード15 聖オルヴァン修道院の廃墟（情景）

見せる場面: 第3話 修道院の地上に着いたとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card15_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card15.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card15.json を実行し、完成した cards/card15.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード15",
  "type": "情景",
  "title": "聖オルヴァン修道院の廃墟",
  "body": "崩れた外壁の向こうに、屋根の抜けた礼拝堂と、天を指す黒い鐘楼。墓地では六つの墓が、内側から掘り返されて口を開けている。鐘楼の窓の奥で、何かが鈍く光った。",
  "footer": "灰鐘の修道院・第3話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. The ruins of a hilltop abbey at dusk: broken outer walls, a roofless chapel, and a tall black bell tower with a faint light in its top window. In the foreground a graveyard with six open graves dug up from inside, splintered coffin lids. Crows, cold blue-grey palette.
```

## カード16 灰鐘の鐘室（情景）

見せる場面: 第4話 最終決戦の開始時

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card16_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card16.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card16.json を実行し、完成した cards/card16.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード16",
  "type": "情景",
  "title": "灰鐘の鐘室",
  "body": "新月の夜、鐘楼の頂。直径2mの青銅の大鐘「灰鐘」の下には、底の見えない縦穴。床には灰で描かれた巨大な手の紋様が、緑色に光っている。",
  "footer": "灰鐘の修道院・第4話"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Interior of the top chamber of a stone bell tower on a moonless night: a huge ancient bronze bell hangs above a dark square shaft dropping into blackness. On the floor around the shaft, a giant open-hand symbol drawn in grey ash glows sickly green. Open arched windows, starless sky, black candles, bones.
```

## カード17 修道女イルザ（人物）

見せる場面: 第1話 シーン2で初めて会ったとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card17_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card17.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card17.json を実行し、完成した cards/card17.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード17",
  "type": "人物",
  "title": "修道女イルザ",
  "body": "ハシバミ村の礼拝堂を一人で守る若い修道女。真面目で怖がり、けれど決して逃げない。\n\n「オルヴァン様のご加護がありますように」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Portrait of a young human nun in her early twenties, pale earnest face, grey hood and simple grey robes, clutching a polished silver sun holy symbol to her chest. Standing in front of a small village chapel at dusk, candlelight from the doorway. Shy but determined expression.
```

## カード18 狩人シュッサ（人物）

見せる場面: 第2話 霧沼で出会ったとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card18_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card18.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card18.json を実行し、完成した cards/card18.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード18",
  "type": "人物",
  "title": "狩人シュッサ",
  "body": "霧沼に暮らすリザードフォークの狩人。鱗に覆われた長身、骨の穂先の槍。\n\n「温かい血の者たち。お前たちも、塔の盗人の仲間か」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Portrait of a tall lizardfolk hunter with green-brown scales and yellow slit-pupil eyes, holding a spear with a bone spearhead, wearing a necklace of teeth and reed cords, emerging from tall marsh reeds in fog. Wary, dignified expression.
```

## カード19 盗賊の頭目ヴェラ・クロウ（人物）

見せる場面: 第2話 見張り塔1階で対面したとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card19_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card19.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card19.json を実行し、完成した cards/card19.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード19",
  "type": "人物",
  "title": "盗賊の頭目ヴェラ・クロウ",
  "body": "霧沼の盗賊団を率いる女頭目。頬に古い傷。\n\n「金にならない仕事はしない主義でね」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Portrait of a human woman bandit leader in her thirties with an old scar across her cheek, short dark hair, worn leather armor and a dark green cloak, idly twirling a dagger, sitting by a campfire inside a ruined stone tower. Sly half-smile.
```

## カード20 灰色の手の首領セイラス（人物）

見せる場面: 第4話 鐘室で対峙したとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card20_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card20.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card20.json を実行し、完成した cards/card20.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード20",
  "type": "人物",
  "title": "灰色の手の首領セイラス",
  "body": "教団「灰色の手」の首領。異端の研究で破門された元修道士。痩せた体に灰色の法衣、左の手のひらには閉じた目の刺青。\n\n「沈黙は終わる。君たちも、いずれは灰になる」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Portrait of a gaunt human cult leader in a tattered ash-grey robe, hollow cheeks and feverish staring eyes, raising his left hand whose palm bears a tattoo of a closed eye. Sickly green light from below, a giant bronze bell behind him in darkness.
```

## カード21 灰衣の騎士ガルヴィン（人物）

見せる場面: 第4話 結末B・ガルヴィンが目覚めたとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card21_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card21.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card21.json を実行し、完成した cards/card21.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード21",
  "type": "人物",
  "title": "灰衣の騎士ガルヴィン",
  "body": "百年前、死を取り消そうとして死そのものになった騎士。錆びた甲冑に灰色の外套、兜の奥に冷たい青い光。\n\n「我を起こした礼だ」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. An undead knight (a wight) rising from a dark shaft: rusted ornate plate armor, a tattered ash-grey cloak, a longsword in hand, cold pale-blue light glowing from the eye slits of the helmet, frost spreading on the stone floor around him. Menacing, tragic, dark fantasy.
```

## カード22 村長ブラム・オークハート（人物）

見せる場面: 第1話 ゴブリン襲撃の後（村長の頼み）

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card22_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card22.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card22.json を実行し、完成した cards/card22.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード22",
  "type": "人物",
  "title": "村長ブラム・オークハート",
  "body": "ハシバミ村の村長。白髪の大柄な老人で、杖をついている。口は悪いが、村人を誰より案じている。\n\n「村長のブラムじゃ。礼を言う……が、礼だけでは済まん頼みがある」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Portrait of an elderly village elder: a big broad-shouldered old man with white hair and a white beard, weathered face, leaning on a gnarled wooden staff, plain wool tunic and a heavy cloak, standing in front of a small timber-framed village at dusk with smoke rising behind him. Stern but kind eyes. Warm firelight, classic fantasy village atmosphere.
```

## カード23 眠れる猪亭の女将マレン（人物）

見せる場面: 第1話 眠れる猪亭で噂を聞くとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card23_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card23.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card23.json を実行し、完成した cards/card23.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード23",
  "type": "人物",
  "title": "眠れる猪亭の女将マレン",
  "body": "村の宿「眠れる猪亭」の女将。亡き亭主はかつて冒険者だった。気っぷがよく、噂話に通じている。\n\n「噂ならいくらでもあるよ。ただし一杯頼んでからね」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Portrait of a sturdy middle-aged innkeeper woman with rolled-up sleeves, an apron, auburn hair tied back, a confident half-smile, holding a pewter tankard, standing behind a wooden bar in a cozy medieval tavern with a hearth fire, hanging hams and a carved boar's head sign on the wall. Warm amber lighting.
```

## カード24 粉ひきの息子トビー（人物）

見せる場面: 第1話 牙の洞窟・檻から救出したとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card24_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card24.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card24.json を実行し、完成した cards/card24.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード24",
  "type": "人物",
  "title": "粉ひきの息子トビー",
  "body": "ゴブリンにさらわれた粉ひきの息子。怖がりだが目ざとく、見たものをよく覚えている。\n\n「手のひらに、目の絵が描いてあった」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. Portrait of a small peasant boy about eight years old, tousled straw-colored hair, freckles, dirt on his cheeks, a patched linen shirt, gripping the bars of a crude wooden cage in a dark cave lit by a single torch, looking up with tearful but hopeful eyes. Sympathetic, storybook fantasy.
```

## カード25 ゴブリン「片耳」スネク（人物）

見せる場面: 第1話 牙の洞窟・木箱の陰から出てきたとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card25_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card25.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card25.json を実行し、完成した cards/card25.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード25",
  "type": "人物",
  "title": "ゴブリン「片耳」スネク",
  "body": "牙の洞窟の臆病なゴブリン。片耳が千切れた痩せっぽち。命乞いと引き換えに何でも話す。\n\n「こ、殺さないで！ スネク、なんでも話す！」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A scrawny cowardly goblin with one torn ear, green-grey skin, big yellow eyes, ragged leather scraps, crouching behind a broken wooden crate with both hands raised in surrender, cave interior lit by a campfire. Comic yet pathetic, classic fantasy goblin.
```

## カード26 バグベアの頭目グラッシュ（人物）

見せる場面: 第1話 牙の洞窟・頭目の間に入ったとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card26_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card26.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card26.json を実行し、完成した cards/card26.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード26",
  "type": "人物",
  "title": "バグベアの頭目グラッシュ",
  "body": "牙の洞窟を仕切るバグベア。人間の言葉を話し、灰色の手から金を受け取っている。\n\n「灰色の手が払う金は良い金だ」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. A hulking bugbear chieftain with shaggy brown fur, a bearlike face with sharp fangs, small cruel eyes, crude hide armor, a spiked iron morningstar resting on his shoulder, lounging on a throne of furs and bones in a cave chamber beside an underground stream, a pouch of coins at his belt. Menacing, torch-lit, classic fantasy monster.
```

## カード27 修道院長オルヴァンの霊（人物）

見せる場面: 第3話 修道院長の墓所で霊が現れたとき

```text
TRPG（D&D）用のハンドアウトカードを1枚作成してください。

1. 画像生成ツールで、下の【イラストのプロンプト】の画像を生成し、cards/card27_art.png に保存してください。縦横比は 4:3（横長）、画像の中に文字は入れません。
2. 下の【カードの文字データ】を、そのまま cards/card27.json として保存してください（UTF-8）。
3. cards/make_card.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python cards/make_card.py cards/cardNN.json（同じ番号の _art.png を読み、同じ番号の .png を書き出す）
   - カードの大きさ: 1500×2100px（ポーカーサイズ 63×88mm 相当）の縦長
   - 外周: 幅40pxの濃い茶色（#3B2A1A）の縁と、その内側に金色（#B8933A）の細い線
   - 上部: 内枠の中、高さ約1000pxの領域に、イラストを縦横比を保ったまま中央で切り抜いて配置
   - 下部: 羊皮紙色（#EFE3C6）の文字欄。上から順に「number・type」（小さく、濃い赤 #7A1F1F）、「title」（大きく太字）、細い区切り線、「body」（自動で折り返し、改行を保つ。はみ出す場合は文字サイズを段階的に小さくする）、最下部に「footer」（小さく右寄せ、灰色）
   - フォント: 日本語の明朝体（Noto Serif JP。環境になければ Google Fonts から取得し、それも無理なら環境にある日本語フォント）
4. python cards/make_card.py cards/card27.json を実行し、完成した cards/card27.png の解像度と、本文が文字欄からはみ出していないかを報告してください。

【カードの文字データ】
{
  "number": "カード27",
  "type": "人物",
  "title": "修道院長オルヴァンの霊",
  "body": "百年前、灰鐘の修道院を治めた修道院長。堕ちた騎士ガルヴィンを地の底に封じた。今も墓所で鐘を見守っている。\n\n「鐘を、正しく七度。それが封印の歌だ」",
  "footer": "灰鐘の修道院・人物"
}

【イラストのプロンプト】
Fantasy illustration for a tabletop RPG handout card, in the style of a classic 1980s old-school fantasy adventure module painted cover: rich hand-painted oil look, muted earthy palette, dramatic warm-and-cold lighting, fine detail. Landscape composition, aspect ratio 4:3. Absolutely no text, no letters, no runes that look like writing, no borders, no frame, no watermark. The translucent ghost of an old abbot in flowing monastic robes rising in pale silver-blue light above an ancient stone sarcophagus in a vaulted crypt, long beard, serene sorrowful face, a carved bell symbol on his chest, dust motes glowing in the light. Holy, melancholic, ethereal.
```
