# 灰鐘の修道院 戦術マップ Codex用プロンプト（1ブロック＝1回の貼り付け）

## MAP1

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map01_base.png に保存してください。縦横比は 3:2 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map01_base.png maps/map01_grid.png 30 20 を実行してください。
4. 完成した maps/map01_grid.png の解像度とマス数（横30×縦20）を報告してください。

【画像プロンプト】
Top-down orthographic battle map for a classic fantasy tabletop RPG, hand-painted style, muted earthy colors, dusk lighting with orange firelight. The image is 30 by 20 squares in proportion (aspect ratio 3:2), 1 square = 5 feet; do not draw a grid. A small farming village corner: a dirt road runs west to east across the middle. On the west edge, a wooden palisade with an open gate. North of the road, a large wooden barn (about 6x8 squares) with its roof on fire, smoke drifting, large doors open. A small thatched farmhouse (5x5) south of the road, a stone well (1x1), haystacks, two carts, an empty fenced animal pen, scattered barrels. A mill pond along the south edge. A dark forest tree line along the north edge with a gap where a trail leaves the village. No people, no creatures, no text except small circled numbers: 1 on the barn, 2 on the gate, 3 on the well, 4 on the forest trail gap.
```

## MAP2

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map02_base.png に保存してください。縦横比は 4:3 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map02_base.png maps/map02_grid.png 20 15 を実行してください。
4. 完成した maps/map02_grid.png の解像度とマス数（横20×縦15）を報告してください。

【画像プロンプト】
Top-down orthographic battle map for a classic fantasy tabletop RPG, hand-painted style, muted greens and browns, night with moonlight. 20 by 15 squares in proportion (aspect ratio 4:3), 1 square = 5 feet; do not draw a grid. A narrow dirt trail runs diagonally from the southwest corner to the northeast corner through a dense old forest. A small clearing (about 5x5 squares) in the middle of the trail. Thick tree trunks, a fallen log across part of the trail, large mossy boulders, patches of thick undergrowth and brambles, a shallow stream crossing the trail near the northeast with stepping stones. No people, no creatures, no text except small circled numbers: 1 at the southwest trail start, 2 in the clearing.
```

## MAP3

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map03_base.png に保存してください。縦横比は 4:3 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map03_base.png maps/map03_grid.png 40 30 を実行してください。
4. 完成した maps/map03_grid.png の解像度とマス数（横40×縦30）を報告してください。

【画像プロンプト】
Top-down orthographic dungeon battle map for a classic old-school fantasy tabletop RPG, hand-painted style, grey limestone cave with dark shadows. 40 by 30 squares in proportion (aspect ratio 4:3), 1 square = 5 feet; do not draw a grid. Natural cave tunnels about 2 squares wide connect six chambers. Chamber 1: cave entrance at the south edge with rock outcrops for lookouts. Chamber 2: west of the entrance, a small chamber closed by a crude wooden fence (animal pen) with straw and bones. Chamber 3: a narrow collapsed passage north of the entrance with rubble and a thin tripwire across the floor. Chamber 4: a large central den (about 12x10 squares) with a campfire in the middle, sleeping furs, wooden crates, sacks. Chamber 5: east of the den, a small cell with a wooden cage. Chamber 6: the chief's hall in the north, a fur rug and a crude throne of bones and wood, a wooden chest, and an underground stream that flows out of the map at the east edge. Connections: 1 to 2, 1 to 3, 3 to 4, 4 to 5, 4 to 6. No people, no creatures, no text except small circled numbers 1 to 6 in each chamber.
```

## MAP4

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map04_base.png に保存してください。縦横比は 5:4 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map04_base.png maps/map04_grid.png 25 20 を実行してください。
4. 完成した maps/map04_grid.png の解像度とマス数（横25×縦20）を報告してください。

【画像プロンプト】
Top-down orthographic battle map for a classic fantasy tabletop RPG, hand-painted style, grey-green palette with light mist. 25 by 20 squares in proportion (aspect ratio 5:4), 1 square = 5 feet; do not draw a grid. A marsh: shallow murky water, dense reed beds, small islands of firm mud ground, dead leafless trees, and a few deep bog pools drawn noticeably darker. A narrow wooden plank boardwalk crosses from the west edge to the east edge, broken in two places. No people, no creatures, no text except small circled numbers: 1 at the west end of the boardwalk, 2 at the east end, 3 on the largest deep bog pool.
```

## MAP5

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map05_base.png に保存してください。縦横比は 3:2 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map05_base.png maps/map05_grid.png 30 20 を実行してください。
4. 完成した maps/map05_grid.png の解像度とマス数（横30×縦20）を報告してください。

【画像プロンプト】
Top-down orthographic battle map for a classic fantasy tabletop RPG, hand-painted style, grey-green palette with light mist at the edges. 30 by 20 squares in proportion (aspect ratio 3:2), 1 square = 5 feet; do not draw a grid. A clearing of firm ground surrounded by marsh water and reeds. On the east side stands a ruined round stone watchtower about 9 squares across, shown as a cutaway with no roof so the ground floor interior is visible: a bandit camp with a campfire, bedrolls, crates and barrels, a stone staircase along the inner wall going up, and a wooden trapdoor in the floor leading down. The tower door faces west, rotten and half open. In the clearing west of the tower: a few boulders, dead trees and a broken cart for cover; the west edge fades into thick mist. No people, no creatures, no text except small circled numbers: 1 on the tower door, 2 on the stairs up, 3 on the trapdoor, 4 at the misty west edge.
```

## MAP6

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map06_base.png に保存してください。縦横比は 17:6 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map06_base.png maps/map06_grid.png 34 12 を実行してください。
4. 完成した maps/map06_grid.png の解像度とマス数（横34×縦12）を報告してください。

【画像プロンプト】
Top-down orthographic battle map sheet for a classic fantasy tabletop RPG, hand-painted style, muted stone colors. Three separate round tower floor plans side by side on a plain dark background, each about 10 by 10 squares, with a 2-square gap between them; the whole image is 34 by 12 squares in proportion, 1 square = 5 feet; do not draw a grid. Left panel, second floor: a ruined library with collapsed bookshelves, scattered burnt books, a hole in the ceiling with a nest, a wooden crate, stairs up and down along the wall. Middle panel, rooftop: an empty wooden bell frame with no bell, a low crenellated stone parapet, a large carved floor stone in the center, the stair opening. Right panel, flooded cellar chapel: dark waist-deep water covering most of the floor, four stone pillars, a stone altar on the far side with an iron chest beneath it, a ladder from the trapdoor above. No people, no creatures, no text except small circled numbers: 1 on the left panel crate, 2 on the carved floor stone, 3 on the altar.
```

## MAP7

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map07_base.png に保存してください。縦横比は 4:3 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map07_base.png maps/map07_grid.png 40 30 を実行してください。
4. 完成した maps/map07_grid.png の解像度とマス数（横40×縦30）を報告してください。

【画像プロンプト】
Top-down orthographic battle map for a classic fantasy tabletop RPG, hand-painted style, cold blue-grey night palette. 40 by 30 squares in proportion (aspect ratio 4:3), 1 square = 5 feet; do not draw a grid. The ruins of a hilltop abbey. A broken outer stone wall with a collapsed gate at the south edge. In the center, a roofless chapel (about 14x10 squares) with broken pews, a stone altar at the north end and a stairway going down behind the altar. To the east, a graveyard with weathered headstones and six freshly dug-up open graves. In the northwest corner, the square base of a tall bell tower (6x6 squares) with a heavy iron-barred door. A ruined cloister walkway with broken columns along the west, overgrown grass and weeds in the courtyard. No people, no creatures, no text except small circled numbers: 1 on the gate, 2 on the altar stairs, 3 in the graveyard, 4 on the bell tower door.
```

## MAP8

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map08_base.png に保存してください。縦横比は 4:3 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map08_base.png maps/map08_grid.png 40 30 を実行してください。
4. 完成した maps/map08_grid.png の解像度とマス数（横40×縦30）を報告してください。

【画像プロンプト】
Top-down orthographic dungeon battle map for a classic old-school fantasy tabletop RPG, hand-painted style, dark stone catacombs lit by faint torchlight. 40 by 30 squares in proportion (aspect ratio 4:3), 1 square = 5 feet; do not draw a grid. Worked stone corridors 2 squares wide link six rooms. Room 1: a stair landing in the south with a large bronze door bearing a holy sun symbol. Room 2: an ossuary (about 8x8) with walls full of niches stacked with skulls and bones. Room 3: a prayer hall with rows of kneeling benches and a floor of inscribed tiles. Room 4: a long, very dark gallery (2 squares wide, about 16 squares long) with deep shadows. Room 5: a collapsed scriptorium with writing desks, scattered papers, fallen ceiling stones, and a narrow hidden stair in the back wall. Room 6: the abbot's tomb in the north, a stone sarcophagus on a raised dais, candle stands. No people, no creatures, no text except small circled numbers 1 to 6 in each room.
```

## MAP9

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map09_base.png に保存してください。縦横比は 13:6 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map09_base.png maps/map09_grid.png 26 12 を実行してください。
4. 完成した maps/map09_grid.png の解像度とマス数（横26×縦12）を報告してください。

【画像プロンプト】
Top-down orthographic battle map sheet for a classic fantasy tabletop RPG, hand-painted style, dark stone and old wood. Two separate square tower floor plans side by side on a plain dark background, each 12 by 12 squares, with a 2-square gap; the whole image is 26 by 12 squares in proportion, 1 square = 5 feet; do not draw a grid. Left panel, ground floor guard room: a heavy door barred from inside, a long table with benches, a weapon rack, a trapdoor in one corner leading down, and a rotten wooden spiral staircase in the opposite corner with a few broken steps. Right panel, second floor: a crypt-like guardian hall, seven black candles in wall sconces around the room, two stone coffins, and the spiral staircase continuing up. No people, no creatures, no text except small circled numbers: 1 on the barred door, 2 on the trapdoor, 3 on the spiral stairs, 4 on the right panel stairs up.
```

## MAP10

```text
TRPG（D&D）用の戦術マップ画像を1枚作成してください。

1. 画像生成ツールで、下の【画像プロンプト】の画像を生成し、maps/map10_base.png に保存してください。縦横比は 1:1 です。
2. maps/add_grid.py がまだなければ、Python（Pillow）で作成してください。
   - 使い方: python maps/add_grid.py 入力画像 出力画像 横マス数 縦マス数
   - 処理: 画像を指定マス数の縦横比に合わせて中央で切り抜き、1マス100pxになるようリサイズする。その上に黒・太さ2px・不透明度50%の正方形グリッド線を、外周も含めて描く。
3. python maps/add_grid.py maps/map10_base.png maps/map10_grid.png 16 16 を実行してください。
4. 完成した maps/map10_grid.png の解像度とマス数（横16×縦16）を報告してください。

【画像プロンプト】
Top-down orthographic battle map for a climactic fight in a classic fantasy tabletop RPG, hand-painted style, night palette with cold moonlight and a faint sickly green glow. 16 by 16 squares in proportion (square image), 1 square = 5 feet; do not draw a grid. The top chamber of a stone bell tower: open arched windows on all four sides, heavy wooden beams. In the exact center, a huge bronze bell (about 2x2 squares) hangs over a 2x2 square open vertical shaft that drops into darkness. Around the shaft, a large ritual circle shaped like an open hand drawn in grey ash. A section of the east wall and parapet has collapsed, open to the drop. A floor hatch with a ladder near the south wall. Scattered bones and candles. No people, no creatures, no text except small circled numbers: 1 on the hatch, 2 on the bell, 3 on the ash circle, 4 on the broken east wall.
```

