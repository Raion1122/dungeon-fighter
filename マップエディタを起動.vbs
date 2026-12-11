' ============================================================
'  Dungeon Fighters - map editor launcher (no console window)
'  ダブルクリックすると、隠しウィンドウでローカルサーバを起動し、
'  既定のブラウザで「TRPG マップエディタ」を開きます。
'
'  ・「ゲームを起動.vbs」と同じポート(8765)を使います。
'    すでにゲーム側でサーバが動いていれば、新しい起動は静かに失敗し、
'    そのまま既存のサーバに繋がるだけなので、両方開いても問題ありません。
'  ・停止は「サーバを停止.bat」で(ゲームと共通)。
'  ・file:// で直接開くと動きません(http:// である必要があります)。
' ============================================================
Option Explicit
Dim shell, fso, here, port, url, serverCmd
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

here = fso.GetParentFolderName(WScript.ScriptFullName)
port = "8765"
url  = "http://localhost:" & port & "/map-editor.html"

' 隠しウィンドウ(style 0)でローカルサーバを起動します。
' ・「py -m http.server」ではなく tools\serve_local.py を使います。
'   全応答に Cache-Control: no-cache が付くので、古い .js(例: js/npc-crowd.js)が
'   キャッシュから使われてページと食い違う事故を防げます。
' ・⚠ すでに(no-cache 対応前の)古いサーバがこのポートで動いていると、新しい方は
'   ポートを取れず、ブラウザは古いキャッシュするサーバに繋がります。その場合は
'   先に「サーバを停止.bat」で止めてから起動し直してください。
serverCmd = "cmd /c cd /d """ & here & """ && (py tools\serve_local.py " & port & " 2>nul || python tools\serve_local.py " & port & " 2>nul)"
shell.Run serverCmd, 0, False   ' 0 = hidden window, False = do not wait

' Give the server a moment to come up, then open the editor in the browser.
WScript.Sleep 1500
shell.Run url, 1, False
