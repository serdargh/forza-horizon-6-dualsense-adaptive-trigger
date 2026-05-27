# FH6 DSX Trigger Bridge

DualSense adaptive trigger feedback for Forza on PC through DSX.

This tool does not edit game files. It listens to Forza telemetry on your PC and sends trigger commands to DSX.

## Quick Setup

1. Open DSX and enable Incoming UDP on `127.0.0.1:6969`.
2. Open Forza, enable Data Out, and set it to `127.0.0.1:5300`.
3. Start DSX and keep it open.
4. Download and extract the zip anywhere you want, double-click `Start-Background-Tray.vbs` before playing.

## Requirements

- DSX v3 running
- DualSense connected in DSX
- Node.js installed
- Forza Data Out telemetry enabled

## DSX Setup

1. Open DSX.
2. Go to the Network tab.
3. Allow/fix Windows Firewall rules if DSX asks for permission.
4. Turn on Incoming UDP.
5. Set Incoming UDP to:
   - IP address: `127.0.0.1`
   - Port: `6969`

Leave DSX open while playing.

## Forza Setup

1. Open Forza settings.
2. Go to HUD and Gameplay.
3. Turn on Data Out.
4. Set Data Out to:
   - IP address: `127.0.0.1`
   - Port: `5300`

## Start The Bridge

Recommended: double-click the tray launcher:

Start-Background-Tray.vbs

This opens `FH6-DSX-Trigger-Bridge-Tray.exe`, starts the bridge in the background, and shows an icon in the Windows tray. Right-click the tray icon to start, stop, open the log, or exit.

If you do not see the icon immediately, check the hidden icons arrow in the Windows tray.

If the tray `.exe` is missing, run this once:

```cmd
tools\Build-Tray-Launcher.cmd
```

Console mode:

Start-Terminal.cmd

Keep the bridge running while playing.

## What You Should Feel

- Right trigger: light vibration when the driven wheels slip under throttle. It has a slight push effect which gives the feedback of start/endpoint of slip.
- Left trigger: light vibration when braking causes tire slip or lock-up. It has a slight push effect which gives the feedback of start/endpoint of slip.
- Smooth throttle and smooth braking should stay normal.
- Menus and inactive race state reset both triggers.

## If It Does Not Work

- Check DSX Incoming UDP is enabled on `127.0.0.1:6969`.
- Check Forza Data Out is enabled on `127.0.0.1:5300`.
- Restart the bridge after changing ports.
- If your Forza telemetry port is different, start with:

```powershell
node src/cli.js --forza-port YOUR_PORT
```

- If your DSX Incoming UDP port is different, start with:

```powershell
node src/cli.js --dsx-port YOUR_DSX_PORT
```

- If you see `port is already in use`, close the old bridge window or use the tray menu to stop the old bridge.
- If the tray launcher exits, open `bridge.log` in this folder.

## Notes

- No DLL injection.
- No game file modification.
- Local UDP only.
- DSX is required.
