#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""serve_local.py — ダンジョンファイターズのローカル配信サーバ(キャッシュさせない版)

なぜ要るか:
  ゲームを起動.vbs は長らく `py -m http.server 8765` でそのまま配信していた。
  標準の http.server は Cache-Control を 1 つも付けないので、ブラウザは
  「しばらく変わっていない .js は確かめ直さずにキャッシュから使う」ヒューリスティック
  キャッシュに落ちる。<script src="js/npc-crowd.js"> には版の目印も無い。
  その結果、古い js/npc-crowd.js(HAIGANE_COACH が無い版)が Edge のキャッシュに
  残っていると、tavern.html だけ新しくて「辺境の御者…」の一言は出るのに、御者の姿も
  名札も出ない、という食い違いが起きた(依頼者 2026-12-11)。

直し:
  全応答に Cache-Control: no-cache を付ける。no-cache は「保存してもよいが、使う前に
  必ずサーバへ確かめる」。確かめた結果 js が変わっていれば 200 で新しい中身が返り、
  変わっていなければ 304 で済む。= キャッシュのせいで古い js が黙って使われることは無い。

使い方:
  py tools/serve_local.py            # 既定ポート 8765 で配信
  py tools/serve_local.py 8777       # 別のポートで配信(引数で指定)
  py tools/serve_local.py 8777 127.0.0.1   # ポートとバインド先(省略可)

  ⚠ すでに同じポートで古いサーバが動いていると、こちらは「ポートが使用中」で立てられない。
     その場合は「サーバを停止.bat」で止めてから起動し直すこと。

依存:
  標準ライブラリだけ(http.server / socketserver / functools / os / sys)。追加インストール不要。
"""

import functools
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

# 配信するのはこのスクリプトの 1 つ上の階層(= プロジェクトのルート)。
# tools/ からでもルートからでも同じ場所を配信するよう、cwd に依存させず明示する。
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(SimpleHTTPRequestHandler):
    """全応答に Cache-Control: no-cache を付ける。ほかは標準の配信そのまま。"""

    def end_headers(self):
        # ⭐ ここが本体。no-cache(+ no-store / Pragma / Expires)で、ブラウザが
        #    .js を確かめ直さずにキャッシュから使うのを止める。
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        # 隠しウィンドウで走るので既定のアクセスログは出さない(標準の http.server と同じ静けさ)。
        pass


def main(argv):
    port = 8765
    host = "0.0.0.0"
    if len(argv) >= 1 and argv[0]:
        try:
            port = int(argv[0])
        except ValueError:
            sys.stderr.write("ポート番号が数字ではありません: %r\n" % (argv[0],))
            return 2
    if len(argv) >= 2 and argv[1]:
        host = argv[1]

    handler = functools.partial(NoCacheHandler, directory=ROOT)
    try:
        httpd = ThreadingHTTPServer((host, port), handler)
    except OSError as e:
        # すでに同じポートで何か(古いサーバ等)が動いているとき。
        sys.stderr.write("ポート %d を開けません: %s\n" % (port, e))
        sys.stderr.write("古いサーバが残っている場合は『サーバを停止.bat』で止めてから起動し直してください。\n")
        return 1

    sys.stderr.write("serving %s  on http://localhost:%d/  (Cache-Control: no-cache)\n" % (ROOT, port))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
