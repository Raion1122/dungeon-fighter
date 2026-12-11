' ============================================================
'  Dungeon Fighters - local launcher (no console window)
'  Double-click this file: starts a hidden local web server
'  and opens the game in your default browser.
'  Voice narration works because it is served over http://
'  (file:// blocks the mp3 fetch and stays silent).
' ============================================================
Option Explicit
Dim shell, fso, here, port, url, serverCmd
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

here = fso.GetParentFolderName(WScript.ScriptFullName)
port = "8765"
' Entry point is the title screen (slot select -> naming), which hands off to tavern.html.
' Retreat switch: append "?title=0" to bypass the title screen and land in the tavern
' directly. tavern.html also still works when opened on its own.
url  = "http://localhost:" & port & "/title.html"

' Start the HTTP server in a HIDDEN window (style 0), from the project folder.
' We use tools\serve_local.py (NOT "py -m http.server") so every response carries
' Cache-Control: no-cache. Otherwise the browser may keep using an old cached .js
' (e.g. js/npc-crowd.js) while the html is new, so the page and its scripts fall
' out of sync (that is what hid the border coachman in the tavern).
' NOTE: if an OLD server (started before this change, without no-cache) is still
' running on this port, this new one cannot take the port and the browser just
' connects to the old caching server. In that case stop it first with the
' stop-server batch file, then start again.
serverCmd = "cmd /c cd /d """ & here & """ && (py tools\serve_local.py " & port & " 2>nul || python tools\serve_local.py " & port & " 2>nul)"
shell.Run serverCmd, 0, False   ' 0 = hidden window, False = do not wait

' Give the server a moment to come up, then open the game in the browser.
WScript.Sleep 1500
shell.Run url, 1, False
