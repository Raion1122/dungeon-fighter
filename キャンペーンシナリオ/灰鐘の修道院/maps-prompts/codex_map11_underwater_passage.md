# 追加マップ案 MAP11 シュッサの水中の抜け道（任意）

抜け道の中で戦闘や罠を起こしたい場合だけ使う追加マップです。泳いで抜けるだけなら、このマップは要りません。

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map11_base.png に保存してください。縦横比は 2:1 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map11_base.png maps/map11_grid.png 24 12 を実行してください。
4. 完成した maps/map11_grid.png の解像度とマス数（横24×縦12）を報告してください。

【画像プロンプト】
Top-down orthographic battle map for a classic fantasy tabletop RPG, hand-painted style, murky green-brown water palette. 24 by 12 squares in proportion (aspect ratio 2:1), 1 square = 5 feet; do not draw a grid. A hidden underwater passage seen from above through dark, semi-transparent water. West end: a reedy marsh pool with lily pads and a muddy bank where swimmers dive in. From the pool, an old submerged stone culvert tunnel about 2 squares wide runs east, partly collapsed, with fallen blocks, tangled roots and drifting weeds narrowing it to 1 square in two places. Halfway along, the tunnel opens into a small round flooded chamber with a pocket of air under a cracked stone dome, a rusted iron grate hanging loose on one wall. East end: the tunnel rises through a broken wall into the corner of a flooded cellar chapel with stone flagstones under waist-deep water. No people, no creatures, no text except small circled numbers: 1 at the marsh pool, 2 in the air-pocket chamber, 3 at the broken wall into the cellar.
```
