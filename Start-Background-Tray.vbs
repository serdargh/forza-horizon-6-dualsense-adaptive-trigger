Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
rootPath = fso.GetParentFolderName(WScript.ScriptFullName)
exePath = rootPath & "\FH6-DSX-Trigger-Bridge-Tray.exe"

If Not fso.FileExists(exePath) Then
    MsgBox "FH6-DSX-Trigger-Bridge-Tray.exe bulunamadi. Once tools\Build-Tray-Launcher.cmd dosyasini calistirin.", vbExclamation, "FH6 DSX Trigger Bridge"
    WScript.Quit 1
End If

command = """" & exePath & """"
shell.Run command, 0, False
