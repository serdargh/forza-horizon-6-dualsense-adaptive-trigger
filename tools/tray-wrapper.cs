using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Management;
using System.Text;
using System.Windows.Forms;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new TrayBridgeContext());
    }
}

internal sealed class TrayBridgeContext : ApplicationContext
{
    private readonly string root;
    private readonly string nodeScript;
    private readonly string logPath;
    private readonly NotifyIcon trayIcon;
    private readonly ToolStripMenuItem statusItem;
    private readonly Timer healthTimer;
    private Process bridgeProcess;

    public TrayBridgeContext()
    {
        root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        nodeScript = Path.Combine(root, "src", "cli.js");
        logPath = Path.Combine(root, "bridge.log");

        var menu = new ContextMenuStrip();
        statusItem = new ToolStripMenuItem("Status: starting");
        statusItem.Enabled = false;
        menu.Items.Add(statusItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(new ToolStripMenuItem("Start bridge", null, delegate { StartBridge(); }));
        menu.Items.Add(new ToolStripMenuItem("Stop bridge", null, delegate { StopBridge(); }));
        menu.Items.Add(new ToolStripMenuItem("Open log", null, delegate { OpenLog(); }));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(new ToolStripMenuItem("Exit", null, delegate { ExitThread(); }));

        trayIcon = new NotifyIcon();
        trayIcon.Text = "FH6 DSX Trigger Bridge";
        trayIcon.Icon = SystemIcons.Application;
        trayIcon.ContextMenuStrip = menu;
        trayIcon.Visible = true;

        healthTimer = new Timer();
        healthTimer.Interval = 1000;
        healthTimer.Tick += delegate { RefreshBridgeStatus(); };
        healthTimer.Start();

        Log("Tray launcher started.");
        StartBridge();
    }

    private void StartBridge()
    {
        try
        {
            if (bridgeProcess != null && !bridgeProcess.HasExited)
            {
                SetStatus("Status: running", "FH6 DSX Trigger Bridge - running");
                return;
            }

            if (!File.Exists(nodeScript))
            {
                throw new FileNotFoundException("Bridge script was not found.", nodeScript);
            }

            StopExistingBridgeProcesses();

            var startInfo = new ProcessStartInfo();
            startInfo.FileName = "node.exe";
            startInfo.Arguments = Quote(nodeScript);
            startInfo.WorkingDirectory = root;
            startInfo.UseShellExecute = false;
            startInfo.CreateNoWindow = true;
            startInfo.RedirectStandardOutput = true;
            startInfo.RedirectStandardError = true;

            var process = new Process();
            process.StartInfo = startInfo;
            process.EnableRaisingEvents = true;
            process.OutputDataReceived += delegate(object sender, DataReceivedEventArgs args)
            {
                if (!string.IsNullOrEmpty(args.Data))
                {
                    Log(args.Data);
                }
            };
            process.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs args)
            {
                if (!string.IsNullOrEmpty(args.Data))
                {
                    Log(args.Data);
                }
            };
            process.Exited += delegate
            {
                try
                {
                    Log("Bridge process exited with code " + process.ExitCode + ".");
                }
                catch
                {
                    Log("Bridge process exited.");
                }
            };

            process.Start();
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            bridgeProcess = process;

            SetStatus("Status: running", "FH6 DSX Trigger Bridge - running");
            Log("Bridge process started. PID " + process.Id + ".");
        }
        catch (Exception ex)
        {
            SetStatus("Status: error", "FH6 DSX Trigger Bridge - error");
            Log("Start failed: " + ex);
            trayIcon.ShowBalloonTip(5000, "FH6 DSX Trigger Bridge", "Bridge could not start. Open bridge.log for details.", ToolTipIcon.Error);
        }
    }

    private void StopBridge()
    {
        if (bridgeProcess != null)
        {
            try
            {
                if (!bridgeProcess.HasExited)
                {
                    bridgeProcess.Kill();
                    bridgeProcess.WaitForExit(2000);
                    Log("Bridge process stopped.");
                }
            }
            catch (Exception ex)
            {
                Log("Could not stop bridge process: " + ex.Message);
            }
            finally
            {
                bridgeProcess.Dispose();
                bridgeProcess = null;
            }
        }

        SetStatus("Status: stopped", "FH6 DSX Trigger Bridge - stopped");
    }

    private void StopExistingBridgeProcesses()
    {
        try
        {
            using (var searcher = new ManagementObjectSearcher("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'node.exe'"))
            {
                foreach (ManagementObject process in searcher.Get())
                {
                    var commandLine = Convert.ToString(process["CommandLine"]);
                    if (commandLine == null || commandLine.IndexOf(nodeScript, StringComparison.OrdinalIgnoreCase) < 0)
                    {
                        continue;
                    }

                    var processId = Convert.ToInt32(process["ProcessId"]);
                    try
                    {
                        Process.GetProcessById(processId).Kill();
                        Log("Stopped existing bridge process PID " + processId + ".");
                    }
                    catch (Exception ex)
                    {
                        Log("Could not stop existing bridge process PID " + processId + ": " + ex.Message);
                    }
                }
            }
        }
        catch (Exception ex)
        {
            Log("Could not scan existing bridge processes: " + ex.Message);
        }
    }

    private void RefreshBridgeStatus()
    {
        if (bridgeProcess == null)
        {
            return;
        }

        if (bridgeProcess.HasExited)
        {
            bridgeProcess.Dispose();
            bridgeProcess = null;
            SetStatus("Status: stopped", "FH6 DSX Trigger Bridge - stopped");
        }
    }

    private void OpenLog()
    {
        try
        {
            if (!File.Exists(logPath))
            {
                File.WriteAllText(logPath, string.Empty, Encoding.UTF8);
            }

            Process.Start("notepad.exe", Quote(logPath));
        }
        catch (Exception ex)
        {
            Log("Could not open log: " + ex.Message);
        }
    }

    private void SetStatus(string statusText, string trayText)
    {
        statusItem.Text = statusText;
        trayIcon.Text = trayText.Length > 63 ? trayText.Substring(0, 63) : trayText;
    }

    private void Log(string message)
    {
        try
        {
            File.AppendAllText(logPath, "[" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "] " + message + Environment.NewLine, Encoding.UTF8);
        }
        catch
        {
        }
    }

    private static string Quote(string value)
    {
        return "\"" + value.Replace("\"", "\\\"") + "\"";
    }

    protected override void ExitThreadCore()
    {
        healthTimer.Stop();
        StopBridge();
        trayIcon.Visible = false;
        trayIcon.Dispose();
        healthTimer.Dispose();
        base.ExitThreadCore();
    }
}
