/*
 * js/handout-cards.js — 灰鐘の修道院 ハンドアウトカードの器 + 札帖 (window.DFHandout)
 * ------------------------------------------------------------------
 * 実装依頼書 `実装依頼書/2026-12-10_haigane-ch1.md` §3 / §4 項目2。
 * index.html と tavern.html が <script src> で**共有**して読む (js/changelog.js / js/map-walk.js と同じ作法)。
 *
 * ⛔ 今回 (段2 項目2) は**器を読み込むだけ**。ゲームの流れからはまだ呼ばない
 *    (宿・御者・ダンジョンからの呼び口は項目3/4)。= 読み込んでも既存の遊びは 1 バイトも変わらない。
 *    ・load 時に DOM を生やさない / タイマーを張らない / Math.random を引かない (item5 の (6) 恒等)。
 *    ・初めて show()/openBook() が呼ばれたときだけ <style> と overlay を生やす。
 *
 * ★ 器の中身 (罠J/罠K):
 *    - カード = 濃茶の縁 + 金線 + 羊皮紙の文字欄 (HTML/CSS)。絵は切り出し PNG を上半分に敷く。
 *    - 裏面「鐘の紋」= engine 内の SVG (新規 Codex 発注なし = 罠K)。裏→めくり→表。
 *    - 続きセリフ = say が配列の人 (女将マレン = 噂 4) をタップで送る (「噂 N/4」)。
 *    - 札帖 = 27 枠。集めた第1話の 9 枚だけ表、残りは裏面 (= 404 を踏まない)。
 *    - prefers-reduced-motion はめくらず表を出す。2 回目のカードは裏を飛ばす。
 *    - 撤退 ?handout=0 (遷移をまたぐので sessionStorage へ写す)。
 *
 * ★ カタログ 27 件 + 本文は、資料ブランチ origin/claude/haigane-materials の
 *    「灰鐘の修道院_台本.md」の一覧表と cards-prompts/codex_card_prompts.md の JSON を**機械転記**した
 *    もの (⛔ 文は創作しない)。第何話は台本「見せる場面」列から。マレンの噂 4 本は台本「女将マレンの噂話」。
 *
 * ★ 公開 API:
 *    DFHandout.show(id, opts)   — カードを 1 枚出す (裏→めくり→表)。opts.inBook で札帖へ戻す。
 *                                 opts.accept = { label, onClick } で「依頼を受ける」等の追加ボタンを 1 つ出す
 *                                 (★[灰鐘] 村長ブラムの受注用・未指定なら従来どおり「閉じる」のみ)。
 *    DFHandout.openBook()       — 札帖 (27 枠) を開く。
 *    DFHandout.record(id)       — 集めた印だけ付ける (絵を出さずに札帖へ入れる = 罠N 用)。
 *    DFHandout.collected()      — 集めた番号の配列。 DFHandout.chapterReached() — 第何話まで。
 *    DFHandout.get(id)          — カタログ 1 件 (番号 / "カードN" / 文字列中の数字で引ける)。
 *    DFHandout.catalog          — 27 件 (本番の実体。受入はここから引く・写経でない = §8 (0c))。
 *    DFHandout.isEnabled()      — ?handout=0 でないか。
 *
 * ★ 共有モジュール / クラシックスクリプト (ES module ではない)。公開物は末尾で window へ代入。
 */
(function (global) {
  "use strict";

  var LS_COLLECTED = "dragonfighters.handout.collected";  /* 集めたカード番号の配列 (JSON)。save-slots の前置詞総なめに自動で乗る */
  var SS_DISABLED  = "dragonfighters.handoutOff";          /* ?handout=0 を遷移をまたいで効かせる印 (plaza-hours と同じ作法) */
  var Z = 99000;                                           /* overlay の重なり (map-walk の最大 7 より十分上) */

  /* CARATALOG は末尾で window へ載せる */
  var _flipTimer = null, _flipped = {};

  /* ══ 撤退 ?handout=0 (index↔tavern の遷移をまたぐので sessionStorage へ写す) ══ */
  function computeEnabled() {
    try {
      var q = new URLSearchParams(location.search);
      if (q.get("handout") === "0") { try { sessionStorage.setItem(SS_DISABLED, "1"); } catch (e) {} return false; }
      if (q.get("handout") === "1") { try { sessionStorage.removeItem(SS_DISABLED); } catch (e) {} return true; }
      try { if (sessionStorage.getItem(SS_DISABLED) === "1") return false; } catch (e) {}
    } catch (e) {}
    return true;
  }
  var ENABLED = computeEnabled();

  var CATALOG = [
    { n:1, number:"カード1", type:"キーアイテム", title:"灰色の手の手紙", body:"丁寧に折り畳まれた羊皮紙。灰色の封蝋には、閉じた目を手のひらに抱く紋章が押されている。\n\n「次の新月までに霧沼の塔を探れ。\n鐘の舌を見つけた者には、約束の金を倍払う。\n　　　　　　　　　　―― S」", footer:"灰鐘の修道院・第1話", chapter:1, art:"assets/haigane_card_01.png" },
    { n:2, number:"カード2", type:"キーアイテム", title:"燃え残りの記録簿", body:"表紙に聖オルヴァン修道院の太陽の印。焦げた頁に、震える字でこう記されている。\n\n「鐘舌は水の守りのもとに沈む。七つの鐘を上より数え、守りの調べにて開くべし」", footer:"灰鐘の修道院・第2話", chapter:2, art:"assets/haigane_card_02.png" },
    { n:3, number:"カード3", type:"キーアイテム", title:"屋上の刻文", body:"鐘のない鐘台の床石に、七つの鐘を縦に並べた模様と文字が彫られている。\n\n「上から七つ、守りの調べ」", footer:"灰鐘の修道院・第2話", chapter:2, art:"assets/haigane_card_03.png" },
    { n:4, number:"カード4", type:"キーアイテム", title:"七つの鐘の鉄箱", body:"祭壇の下、黒い水に沈む錆びた鉄の箱。蓋には縦に並んだ七つの鐘の浮き彫り。どの鐘も指で押せるようにわずかに浮き上がっている。鍵穴はどこにもない。", footer:"灰鐘の修道院・第2話", chapter:2, art:"assets/haigane_card_04.png" },
    { n:5, number:"カード5", type:"キーアイテム", title:"銀の鐘舌", body:"色褪せた紫の布にくるまれた、腕ほどの長さの銀の棒。先端は丸く膨らみ、祈りの文字がびっしりと刻まれている。暗い地下室で、それ自身が光を放つかのように淡く輝いている。\n\n灰鐘を沈黙させるために外された、封印の鍵。", footer:"灰鐘の修道院・第2話", chapter:2, art:"assets/haigane_card_05.png" },
    { n:6, number:"カード6", type:"キーアイテム", title:"シュッサの骨の笛", body:"リザードフォークの狩人から贈られた、小さな骨の笛。\n\n「困ったとき、沼に向かって三度吹け。我らの戦士が来る」\n\n（一度だけ、リザードフォークの戦士2体が助けに来る）", footer:"灰鐘の修道院・第2話", chapter:2, art:"assets/haigane_card_06.png" },
    { n:7, number:"カード7", type:"キーアイテム", title:"封印の扉", body:"地下墓所の入口をふさぐ青銅の大扉。太陽を象った聖印の下に、古い文字が刻まれている。\n\n「光を持つ者のみ通るべし」", footer:"灰鐘の修道院・第3話", chapter:3, art:null },
    { n:8, number:"カード8", type:"キーアイテム", title:"修道院長の写本", body:"修道院長オルヴァンの署名入りの記録。後の頁は乱暴に破り取られている。\n\n「騎士ガルヴィンを封じし灰鐘、上より下へ七度打たば封はいよいよ固く、下より上へ三度打たば封は解ける。この秘事、決して外に漏らすべからず」", footer:"灰鐘の修道院・第3話", chapter:3, art:null },
    { n:9, number:"カード9", type:"キーアイテム", title:"聖別の油", body:"蝋で封をされた小瓶。修道院長オルヴァンの祈りが込められている。\n\n（3回分。武器に塗ると1時間、その武器は魔法の武器として扱われ、アンデッドに命中すると追加で1d6光輝ダメージ）", footer:"灰鐘の修道院・第3話", chapter:3, art:null },
    { n:10, number:"カード10", type:"キーアイテム", title:"骨の鐘舌", body:"掘り返された僧たちの骨を束ねて作られた、禍々しい鐘舌。セイラスはこれで灰鐘を下から打ち上げ、百年の封印を解こうとしている。", footer:"灰鐘の修道院・第4話", chapter:4, art:null },
    { n:11, number:"カード11", type:"キーアイテム", title:"セイラスの地図の切れ端", body:"セイラスの懐から見つかった、破れた古地図の一片。見知らぬ山地と川筋の上に、灰で描いた手の印がひとつ。余白に走り書き。\n\n「沈黙の主は一人ではない」", footer:"灰鐘の修道院・第4話", chapter:4, art:null },
    { n:12, number:"カード12", type:"情景", title:"ハシバミ村と丘の鐘楼", body:"王国の東の果て、ヴェルデン辺境。街道の先に、木の柵と粉ひき小屋を持つ小さな村が見えてくる。村の西、なだらかな丘の頂には、百年鳴らない鐘楼が黒々と空を指している。", footer:"灰鐘の修道院・第1話", chapter:1, art:"assets/haigane_card_12.png" },
    { n:13, number:"カード13", type:"情景", title:"牙の洞窟", body:"白い石灰岩の崖に、獣の顎のように尖った岩に縁取られた洞穴が口を開けている。入口には骨や毛皮の切れ端。奥から煙と獣脂の匂い、甲高い笑い声。", footer:"灰鐘の修道院・第1話", chapter:1, art:"assets/haigane_card_13.png" },
    { n:14, number:"カード14", type:"情景", title:"霧沼の見張り塔", body:"霧の切れ間に現れた、苔むした円い石の塔。屋根は落ち、壁の上半分は崩れかけている。朽ちた扉の向こうで、焚き火の明かりが揺れている。", footer:"灰鐘の修道院・第2話", chapter:2, art:"assets/haigane_card_14.png" },
    { n:15, number:"カード15", type:"情景", title:"聖オルヴァン修道院の廃墟", body:"崩れた外壁の向こうに、屋根の抜けた礼拝堂と、天を指す黒い鐘楼。墓地では六つの墓が、内側から掘り返されて口を開けている。鐘楼の窓の奥で、何かが鈍く光った。", footer:"灰鐘の修道院・第3話", chapter:3, art:null },
    { n:16, number:"カード16", type:"情景", title:"灰鐘の鐘室", body:"新月の夜、鐘楼の頂。直径2mの青銅の大鐘「灰鐘」の下には、底の見えない縦穴。床には灰で描かれた巨大な手の紋様が、緑色に光っている。", footer:"灰鐘の修道院・第4話", chapter:4, art:null },
    { n:17, number:"カード17", type:"人物", title:"修道女イルザ", body:"ハシバミ村の礼拝堂を一人で守る若い修道女。真面目で怖がり、けれど決して逃げない。\n\n「オルヴァン様のご加護がありますように」", footer:"灰鐘の修道院・人物", chapter:1, art:"assets/haigane_card_17.png" },
    { n:18, number:"カード18", type:"人物", title:"狩人シュッサ", body:"霧沼に暮らすリザードフォークの狩人。鱗に覆われた長身、骨の穂先の槍。\n\n「温かい血の者たち。お前たちも、塔の盗人の仲間か」", footer:"灰鐘の修道院・人物", chapter:2, art:"assets/haigane_card_18.png" },
    { n:19, number:"カード19", type:"人物", title:"盗賊の頭目ヴェラ・クロウ", body:"霧沼の盗賊団を率いる女頭目。頬に古い傷。\n\n「金にならない仕事はしない主義でね」", footer:"灰鐘の修道院・人物", chapter:2, art:"assets/haigane_card_19.png" },
    { n:20, number:"カード20", type:"人物", title:"灰色の手の首領セイラス", body:"教団「灰色の手」の首領。異端の研究で破門された元修道士。痩せた体に灰色の法衣、左の手のひらには閉じた目の刺青。\n\n「沈黙は終わる。君たちも、いずれは灰になる」", footer:"灰鐘の修道院・人物", chapter:4, art:null },
    { n:21, number:"カード21", type:"人物", title:"灰衣の騎士ガルヴィン", body:"百年前、死を取り消そうとして死そのものになった騎士。錆びた甲冑に灰色の外套、兜の奥に冷たい青い光。\n\n「我を起こした礼だ」", footer:"灰鐘の修道院・人物", chapter:4, art:null },
    { n:22, number:"カード22", type:"人物", title:"村長ブラム・オークハート", body:"ハシバミ村の村長。白髪の大柄な老人で、杖をついている。口は悪いが、村人を誰より案じている。\n\n「村長のブラムじゃ。礼を言う……が、礼だけでは済まん頼みがある」", footer:"灰鐘の修道院・人物", chapter:1, art:"assets/haigane_card_22.png" },
    { n:23, number:"カード23", type:"人物", title:"眠れる猪亭の女将マレン", body:"村の宿「眠れる猪亭」の女将。亡き亭主はかつて冒険者だった。気っぷがよく、噂話に通じている。\n\n「噂ならいくらでもあるよ。ただし一杯頼んでからね」", footer:"灰鐘の修道院・人物", chapter:1, art:"assets/haigane_card_23.png", say:["「そういえばね、ここ一月ほど、灰色の法衣を着た痩せた男を何度か見たのよ。挨拶しても返事もしない。修道院の丘のほうへ登っていったわ」","「ゴブリンどもは北の『牙の洞窟』に住み着いたって、木こりのハンスが言ってたわ。前はあんなに大胆じゃなかったのにねえ」","「笑わないで聞いてちょうだい。三日前の夜中、丘のほうで鐘の音がしたの。でもあの修道院の鐘は、私のひいお婆ちゃんの頃から鳴ったことがないのよ」","「東の霧沼には近づかないことね。最近は盗賊が出るって噂よ。行商人がひとり、身ぐるみ剥がされて帰ってきたわ」"], sayLabel:"噂" },
    { n:24, number:"カード24", type:"人物", title:"粉ひきの息子トビー", body:"ゴブリンにさらわれた粉ひきの息子。怖がりだが目ざとく、見たものをよく覚えている。\n\n「手のひらに、目の絵が描いてあった」", footer:"灰鐘の修道院・人物", chapter:1, art:"assets/haigane_card_24.png" },
    { n:25, number:"カード25", type:"人物", title:"ゴブリン「片耳」スネク", body:"牙の洞窟の臆病なゴブリン。片耳が千切れた痩せっぽち。命乞いと引き換えに何でも話す。\n\n「こ、殺さないで！ スネク、なんでも話す！」", footer:"灰鐘の修道院・人物", chapter:1, art:"assets/haigane_card_25.png" },
    { n:26, number:"カード26", type:"人物", title:"バグベアの頭目グラッシュ", body:"牙の洞窟を仕切るバグベア。人間の言葉を話し、灰色の手から金を受け取っている。\n\n「灰色の手が払う金は良い金だ」", footer:"灰鐘の修道院・人物", chapter:1, art:"assets/haigane_card_26.png" },
    { n:27, number:"カード27", type:"人物", title:"修道院長オルヴァンの霊", body:"百年前、灰鐘の修道院を治めた修道院長。堕ちた騎士ガルヴィンを地の底に封じた。今も墓所で鐘を見守っている。\n\n「鐘を、正しく七度。それが封印の歌だ」", footer:"灰鐘の修道院・人物", chapter:3, art:null },
  ];

  var BY_NUM = {};
  CATALOG.forEach(function (c) { BY_NUM[c.n] = c; });

  function resolve(id) {
    if (id == null) return null;
    if (typeof id === "number") return BY_NUM[id] || null;
    if (typeof id === "object" && id.n != null) return BY_NUM[id.n] || null;
    var m = String(id).match(/(\d+)/);
    return m ? (BY_NUM[parseInt(m[1], 10)] || null) : null;
  }

  /* ══ 集めた状態 (localStorage) ══ */
  function loadCollected() {
    try { var a = JSON.parse(localStorage.getItem(LS_COLLECTED) || "[]"); return Array.isArray(a) ? a.map(Number) : []; }
    catch (e) { return []; }
  }
  function saveCollected(arr) { try { localStorage.setItem(LS_COLLECTED, JSON.stringify(arr)); } catch (e) {} }
  function collectedSet() { var s = {}; (ENABLED ? loadCollected() : []).forEach(function (n) { s[n] = 1; }); return s; }

  function record(id) {
    if (!ENABLED) return false;                     /* 撤退時は集めない (札帖は空) */
    var c = resolve(id); if (!c) return false;
    var arr = loadCollected();
    if (arr.indexOf(c.n) < 0) { arr.push(c.n); arr.sort(function (a, b) { return a - b; }); saveCollected(arr); }
    return true;
  }
  function collected() { return ENABLED ? loadCollected() : []; }
  function chapterReached() {
    var mx = 0, set = collectedSet();
    CATALOG.forEach(function (c) { if (set[c.n] && c.chapter > mx) mx = c.chapter; });
    return mx;
  }

  /* ══ 鐘の紋 SVG (engine 内・新規 Codex 発注なし = 罠K) ══
   *   灰鐘 = 鳴らない大鐘。金線で鐘を 1 つ、濃い地に描く。大きさは親に合わせて拡縮。 */
  function bellCrestSVG() {
    return '' +
      '<svg class="dfhoCrestSvg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<defs>' +
          '<radialGradient id="dfhoCg" cx="50%" cy="38%" r="70%">' +
            '<stop offset="0%" stop-color="#3a2a16"/><stop offset="100%" stop-color="#1c1409"/>' +
          '</radialGradient>' +
          '<linearGradient id="dfhoBg" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#e6c268"/><stop offset="55%" stop-color="#b8933a"/><stop offset="100%" stop-color="#7c5c1e"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect x="2" y="2" width="96" height="96" rx="10" fill="url(#dfhoCg)"/>' +
        '<rect x="5.5" y="5.5" width="89" height="89" rx="8" fill="none" stroke="#b8933a" stroke-width="1.4" opacity="0.85"/>' +
        '<rect x="9" y="9" width="82" height="82" rx="6" fill="none" stroke="#8a5e10" stroke-width="0.8" opacity="0.6"/>' +
        '<circle cx="50" cy="26" r="3.4" fill="url(#dfhoBg)" stroke="#5a3f0d" stroke-width="0.6"/>' +
        '<path d="M50 30 C41 30 38 36 37.5 48 C37 56 34 60 31 64 L69 64 C66 60 63 56 62.5 48 C62 36 59 30 50 30 Z" ' +
             'fill="url(#dfhoBg)" stroke="#5a3f0d" stroke-width="1"/>' +
        '<rect x="29" y="64" width="42" height="4.6" rx="2.3" fill="url(#dfhoBg)" stroke="#5a3f0d" stroke-width="0.8"/>' +
        '<circle cx="50" cy="73" r="3.6" fill="url(#dfhoBg)" stroke="#5a3f0d" stroke-width="0.8"/>' +
        '<path d="M44 46 C47 52 53 52 56 46" fill="none" stroke="#5a3f0d" stroke-width="0.8" opacity="0.6"/>' +
      '</svg>';
  }

  /* ══ スタイル (1 回だけ・ページの CSS 変数に依存しない = どちらのページでも同じ見た目) ══ */
  var STYLE_ID = "dfhoStyle";
  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css = [
      '.dfhoBackdrop{position:fixed;inset:0;z-index:' + Z + ';display:flex;align-items:center;justify-content:center;',
        'background:rgba(8,5,2,0.78);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);',
        'padding:18px;box-sizing:border-box;opacity:0;transition:opacity .22s ease;',
        'font-family:"Noto Serif JP","Hiragino Mincho ProN","Yu Mincho",serif;}',
      '.dfhoBackdrop.on{opacity:1;}',
      '.dfhoStage{position:relative;display:flex;flex-direction:column;align-items:center;max-height:100%;}',
      '.dfhoCard{position:relative;width:min(84vw,340px);aspect-ratio:1500/2100;',
        'transform-style:preserve-3d;transition:transform .55s cubic-bezier(.4,.05,.2,1);}',
      '.dfhoCard.flipped{transform:rotateY(180deg);}',
      '.dfhoCard.noanim{transition:none;}',
      '.dfhoFace{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;',
        'border-radius:16px;overflow:hidden;box-shadow:0 20px 44px -14px rgba(0,0,0,.75),0 0 0 2px #b8933a inset;',
        'border:9px solid #3b2a1a;background:#efe3c6;}',
      '.dfhoBack{transform:rotateY(0deg);background:#20160b;display:flex;align-items:center;justify-content:center;padding:8%;}',
      '.dfhoBack .dfhoCrestSvg{width:100%;height:100%;}',
      '.dfhoFront{transform:rotateY(180deg);display:flex;flex-direction:column;}',
      '.dfhoArt{flex:0 0 48%;background:#20160b center/cover no-repeat;border-bottom:2px solid #b8933a;position:relative;}',
      '.dfhoArt .dfhoCrestSvg{position:absolute;inset:12%;width:76%;height:76%;opacity:.5;}',
      '.dfhoText{flex:1 1 auto;padding:10px 13px 11px;background:#efe3c6;color:#2a2012;display:flex;flex-direction:column;overflow:auto;}',
      '.dfhoMeta{font-size:11px;letter-spacing:.06em;color:#7a1f1f;font-weight:700;}',
      '.dfhoTitle{font-size:clamp(15px,4.6vw,20px);font-weight:700;color:#2a1c0c;margin:1px 0 5px;line-height:1.2;}',
      '.dfhoRule{height:1px;background:linear-gradient(90deg,transparent,#b8933a,transparent);margin:0 0 7px;}',
      '.dfhoBody{font-size:clamp(12px,3.4vw,14px);line-height:1.62;white-space:normal;color:#38291a;}',
      '.dfhoFooter{margin-top:auto;padding-top:6px;text-align:right;font-size:10px;color:#8a7c63;}',
      '.dfhoSay{margin-top:7px;padding:8px 10px;border-radius:8px;background:rgba(58,41,18,.08);',
        'border:1px solid #cdb588;font-size:clamp(12px,3.4vw,14px);line-height:1.6;color:#3a2912;}',
      '.dfhoSayCount{display:block;font-size:10px;color:#7a1f1f;font-weight:700;margin-bottom:3px;letter-spacing:.05em;}',
      '.dfhoHint{margin-top:9px;font-size:11px;color:#e6d4a6;opacity:.86;letter-spacing:.05em;height:14px;}',
      '.dfhoBtns{margin-top:9px;display:flex;gap:10px;}',
      '.dfhoBtn{font-family:inherit;cursor:pointer;border:1px solid #b8933a;background:#2b1c0e;color:#f1e2bb;',
        'border-radius:8px;padding:7px 16px;font-size:13px;letter-spacing:.06em;}',
      '.dfhoBtn:hover{background:#3b2a1a;}',
      '.dfhoAcceptBtn{background:#6e4d10;border-color:#e6c268;color:#fff6dd;font-weight:700;}',
      '.dfhoAcceptBtn:hover{background:#8a6316;}',
      '.dfhoClose{position:absolute;top:-14px;right:-6px;width:34px;height:34px;border-radius:50%;cursor:pointer;',
        'border:1px solid #b8933a;background:#2b1c0e;color:#f1e2bb;font-size:19px;line-height:1;z-index:2;}',
      '.dfhoBook{width:min(94vw,560px);max-height:86vh;display:flex;flex-direction:column;',
        'background:#2b1c0e;border:3px solid #b8933a;border-radius:14px;box-shadow:0 22px 48px -14px rgba(0,0,0,.8);overflow:hidden;}',
      '.dfhoBookHead{padding:12px 16px;color:#f1e2bb;border-bottom:1px solid #6e4d10;display:flex;align-items:baseline;gap:12px;}',
      '.dfhoBookTitle{font-size:17px;font-weight:700;letter-spacing:.08em;}',
      '.dfhoBookProg{font-size:12px;color:#e6c268;}',
      '.dfhoGrid{padding:12px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:9px;}',
      '.dfhoSlot{position:relative;aspect-ratio:1500/2100;border-radius:7px;overflow:hidden;border:2px solid #3b2a1a;',
        'box-shadow:0 0 0 1px #b8933a inset;background:#20160b;}',
      '.dfhoSlot.got{cursor:pointer;}',
      '.dfhoSlot .dfhoSlotArt{position:absolute;inset:0;background:#20160b center/cover no-repeat;}',
      '.dfhoSlot .dfhoCrestSvg{position:absolute;inset:14%;width:72%;height:72%;opacity:.72;}',
      '.dfhoSlot .dfhoSlotNo{position:absolute;left:0;right:0;bottom:0;font-size:9px;text-align:center;',
        'color:#f1e2bb;background:rgba(20,13,6,.72);padding:1px 0;letter-spacing:.04em;}',
      '.dfhoSlot:not(.got){filter:saturate(.6) brightness(.86);}',
      '.dfhoBookFoot{padding:10px 16px 13px;display:flex;justify-content:flex-end;border-top:1px solid #6e4d10;}',
      '@media (prefers-reduced-motion: reduce){.dfhoCard{transition:none !important;} .dfhoBackdrop{transition:none !important;}}'
    ].join('');
    var st = document.createElement('style');
    st.id = STYLE_ID; st.textContent = css;
    document.head.appendChild(st);
  }

  /* ══ overlay の土台 (1 枚を使い回す) ══ */
  var _root = null, _onKey = null, _afterClose = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'; }); }
  function bodyHTML(s) { return esc(s).replace(/\n/g, '<br>'); }

  function destroy() {
    if (_flipTimer) { clearTimeout(_flipTimer); _flipTimer = null; }
    if (_onKey) { document.removeEventListener('keydown', _onKey, true); _onKey = null; }
    if (_root && _root.parentNode) _root.parentNode.removeChild(_root);
    _root = null;
    var cb = _afterClose; _afterClose = null;
    if (typeof cb === 'function') cb();
  }
  function mountBackdrop() {
    ensureStyle();
    destroy();
    var bd = document.createElement('div');
    bd.className = 'dfhoBackdrop';
    bd.addEventListener('click', function (ev) { if (ev.target === bd) destroy(); });
    document.body.appendChild(bd);
    _root = bd;
    _onKey = function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); destroy(); } };
    document.addEventListener('keydown', _onKey, true);
    requestAnimationFrame(function () { if (_root === bd) bd.classList.add('on'); });
    return bd;
  }

  /* ══ カードを 1 枚出す ══ */
  function show(id, opts) {
    opts = opts || {};
    if (!ENABLED) return false;                       /* 撤退 = 出さず素通り */
    var c = resolve(id);
    record(id);                                       /* 絵を出すときも札帖へ入れる */
    if (!c) return false;
    if (opts.say && opts.say.length) c = Object.assign({}, c, { say: opts.say });   /* ★[2027-01-02] その時だけのセリフ (タップで 1 つずつ)。カタログは書き換えない */
    var reduceMotion = false;
    try { reduceMotion = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    var skipBack = reduceMotion || !!_flipped[c.n];   /* 2 回目 or reduced-motion → 表から */

    var bd = mountBackdrop();
    if (opts.inBook) _afterClose = openBook;           /* 札帖から開いたら閉じて札帖へ戻す */

    var stage = document.createElement('div'); stage.className = 'dfhoStage';
    var artStyle = c.art ? (' style="background-image:url(\'' + c.art + '\')"') : '';
    var artInner = c.art ? '' : bellCrestSVG();        /* 絵が無いカードは紋を薄く敷く (第2〜4話は裏のみが基本) */
    var hasSay = !!(c.say && c.say.length);
    var accept = (opts && opts.accept && opts.accept.label) ? opts.accept : null;   /* ★[灰鐘] 追加の 1 ボタン */
    var hasAccept = !!accept;
    var acceptHtml = hasAccept ? '<button type="button" class="dfhoBtn dfhoAcceptBtn">' + esc(accept.label) + '</button>' : '';
    /* ★[2027-01-02] opts.more = [{ label, onClick }] — accept に並べる控えめなボタン (村長ブラムの「もう一度遊ぶ」)。無ければ今までどおり */
    var more = (opts.more || []).filter(function (m) { return m && m.label; });
    acceptHtml += more.map(function (m, i) { return '<button type="button" class="dfhoBtn dfhoMoreBtn" data-i="' + i + '">' + esc(m.label) + '</button>'; }).join('');
    stage.innerHTML =
      '<div class="dfhoCard" role="dialog" aria-label="ハンドアウトカード">' +
        '<div class="dfhoFace dfhoBack">' + bellCrestSVG() + '</div>' +
        '<div class="dfhoFace dfhoFront">' +
          '<div class="dfhoArt"' + artStyle + '>' + artInner + '</div>' +
          '<div class="dfhoText">' +
            '<div class="dfhoMeta">' + esc(c.number) + ' ・ ' + esc(c.type) + '</div>' +
            '<div class="dfhoTitle">' + esc(c.title) + '</div>' +
            '<div class="dfhoRule"></div>' +
            '<div class="dfhoBody">' + bodyHTML(c.body) + '</div>' +
            (hasSay ? '<div class="dfhoSay" hidden></div>' : '') +
            '<div class="dfhoFooter">' + esc(c.footer) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dfhoHint"></div>' +
      '<div class="dfhoBtns">' + acceptHtml + '<button type="button" class="dfhoBtn dfhoCloseBtn">閉じる</button></div>' +
      '<button type="button" class="dfhoClose" aria-label="閉じる">×</button>';
    bd.appendChild(stage);

    var card = stage.querySelector('.dfhoCard');
    var hint = stage.querySelector('.dfhoHint');
    var sayEl = stage.querySelector('.dfhoSay');
    stage.querySelector('.dfhoCloseBtn').addEventListener('click', destroy);
    stage.querySelector('.dfhoClose').addEventListener('click', destroy);
    /* ★[灰鐘] opts.accept = { label, onClick } — カードに追加の 1 ボタン (村長ブラムの「依頼を受ける」等)。
       ⛔ 未指定なら acceptHtml は空 = 従来どおり「閉じる」1 つだけ (既存の遊びは不変)。
       押したら札を閉じてから onClick (= 出発準備へ。宿の overlay を閉じて openPrep へ繋ぐのは呼び出し側)。 */
    if (hasAccept) {
      var ab = stage.querySelector('.dfhoAcceptBtn');
      if (ab) ab.addEventListener('click', function () {
        var fn = accept.onClick; _afterClose = null; destroy();
        try { if (typeof fn === 'function') fn(); } catch (e) {}
      });
    }

    Array.prototype.forEach.call(stage.querySelectorAll('.dfhoMoreBtn'), function (mb) {
      mb.addEventListener('click', function () {
        var fn = more[+mb.getAttribute('data-i')].onClick; _afterClose = null; destroy();
        try { if (typeof fn === 'function') fn(); } catch (e) {}
      });
    });

    var state = { front: false, sayIdx: 0 };
    var sayTotal = hasSay ? c.say.length : 0;

    function setHint() {
      if (!state.front) { hint.textContent = skipBack ? '' : 'めくる…'; return; }
      hint.textContent = (hasSay && state.sayIdx < sayTotal) ? '▶ タップで次へ' : '';
    }
    function goFront() { state.front = true; card.classList.add('flipped'); setHint(); }
    function advanceSay() {
      if (!hasSay || state.sayIdx >= sayTotal) return;
      state.sayIdx++;
      sayEl.hidden = false;
      var label = ((c.sayLabel || '') + ' ' + state.sayIdx + '/' + sayTotal).trim();
      sayEl.innerHTML = '<span class="dfhoSayCount">' + esc(label) + '</span>' + bodyHTML(c.say[state.sayIdx - 1]);
      setHint();
    }
    card.addEventListener('click', function () {
      if (!state.front) { goFront(); return; }
      advanceSay();
    });

    if (skipBack) {
      card.classList.add('noanim');
      goFront();
      requestAnimationFrame(function () { card.classList.remove('noanim'); });
    } else {
      setHint();
      _flipTimer = setTimeout(function () { if (_root === bd && !state.front) goFront(); }, 900);
    }
    _flipped[c.n] = true;
    return true;
  }

  /* ══ 札帖 (27 枠) ══ */
  function openBook() {
    var bd = mountBackdrop();
    var set = collectedSet();
    var reached = chapterReached();
    var prog = reached > 0 ? ('第' + reached + '話まで集めた') : 'まだ集めていない';

    var slots = CATALOG.map(function (c) {
      var got = ENABLED && !!set[c.n] && !!c.art;      /* 表にできるのは「集めた」かつ「絵がある」= 第1話の 9 枚 */
      var inner = got
        ? '<div class="dfhoSlotArt" style="background-image:url(\'' + c.art + '\')"></div>'
        : bellCrestSVG();
      return '<div class="dfhoSlot' + (got ? ' got' : '') + '" data-n="' + c.n + '">' +
               inner + '<div class="dfhoSlotNo">No.' + c.n + '</div></div>';
    }).join('');

    var book = document.createElement('div'); book.className = 'dfhoBook';
    book.innerHTML =
      '<div class="dfhoBookHead"><span class="dfhoBookTitle">札帖</span>' +
        '<span class="dfhoBookProg">' + esc(prog) + ' ・ ' + collected().length + '/27</span></div>' +
      '<div class="dfhoGrid">' + slots + '</div>' +
      '<div class="dfhoBookFoot"><button type="button" class="dfhoBtn dfhoCloseBtn">閉じる</button></div>';
    bd.appendChild(book);
    book.querySelector('.dfhoCloseBtn').addEventListener('click', destroy);
    book.querySelectorAll('.dfhoSlot.got').forEach(function (sl) {
      sl.addEventListener('click', function () {
        var n = parseInt(sl.getAttribute('data-n'), 10);
        show(n, { inBook: true });                    /* 閉じたら札帖へ戻る */
      });
    });
    return true;
  }

  global.DFHandout = {
    show: show,
    openBook: openBook,
    record: record,
    collected: collected,
    chapterReached: chapterReached,
    get: resolve,
    catalog: CATALOG,
    isEnabled: function () { return ENABLED; },
    close: destroy,
    _resetSeen: function () { _flipped = {}; }   /* 受入の都合で裏めくりを戻す (本番は使わない) */
  };
})(window);
