Set WshShell = CreateObject("WScript.Shell")

WshShell.Run "cmd /c cd /d ""F:\Environment\clinic-management-system\backend"" && npm run dev", 0, False

WshShell.Run "cmd /c cd /d ""F:\Environment\clinic-management-system\frontend"" && npm run dev", 0, False

WScript.Sleep 4000

WshShell.Run "http://localhost:5173", 1, False