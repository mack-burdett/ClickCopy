' Starts ClickCopy with no console window (for Task Scheduler).
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

appDir = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
electron = appDir & "\node_modules\electron\dist\electron.exe"

If Not fso.FileExists(electron) Then
  WScript.Echo "Electron not found. Run npm install in:" & vbCrLf & appDir
  WScript.Quit 1
End If

' 0 = hidden window
sh.Run """" & electron & """ """ & appDir & """", 0, False
