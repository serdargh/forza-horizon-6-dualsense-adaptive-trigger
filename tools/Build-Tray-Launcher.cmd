@echo off
setlocal

set "ROOT=%~dp0.."
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"

if not exist "%CSC%" (
  echo csc.exe bulunamadi. .NET Framework 4.x gerekli.
  exit /b 1
)

"%CSC%" /nologo /target:winexe /out:"%ROOT%\FH6-DSX-Trigger-Bridge-Tray.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Management.dll "%ROOT%\tools\tray-wrapper.cs"
exit /b %ERRORLEVEL%
