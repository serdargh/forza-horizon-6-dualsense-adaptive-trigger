#!/usr/bin/env node
import dgram from "node:dgram";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { buildDsxUdpPacket } from "./dsxUdpPacket.js";
import { DsxTextWriter } from "./dsxTextWriter.js";
import { parseForzaDashPacket } from "./forzaTelemetry.js";
import { loadForzaRumbleProfile } from "./forzaRumbleProfile.js";
import {
  mapTelemetryToTriggerState,
  renderDsxTextState,
} from "./triggerEffects.js";

const DEFAULTS = Object.freeze({
  host: "127.0.0.1",
  forzaPort: 5300,
  dsxHost: "127.0.0.1",
  dsxPort: 6969,
  textOutput: null,
  rumbleProfile: null,
  minIntervalMs: 33,
});

function parseArgs(argv) {
  const options = { ...DEFAULTS };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      index += 1;
      if (index >= argv.length) {
        throw new Error(`${arg} needs a value.`);
      }
      return argv[index];
    };

    switch (arg) {
      case "--help":
      case "-h":
        options.help = true;
        break;
      case "--host":
        options.host = next();
        break;
      case "--forza-port":
        options.forzaPort = Number.parseInt(next(), 10);
        break;
      case "--dsx-host":
        options.dsxHost = next();
        break;
      case "--dsx-port":
        options.dsxPort = Number.parseInt(next(), 10);
        break;
      case "--text-output":
        options.textOutput = next();
        break;
      case "--rumble-profile":
        options.rumbleProfile = next();
        break;
      case "--no-rumble-profile":
        options.rumbleProfile = null;
        break;
      case "--min-interval-ms":
        options.minIntervalMs = Number.parseInt(next(), 10);
        break;
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!Number.isInteger(options.forzaPort) || options.forzaPort < 1) {
    throw new Error("--forza-port must be a positive integer.");
  }

  if (!Number.isInteger(options.dsxPort) || options.dsxPort < 1) {
    throw new Error("--dsx-port must be a positive integer.");
  }

  if (!Number.isInteger(options.minIntervalMs) || options.minIntervalMs < 0) {
    throw new Error("--min-interval-ms must be zero or a positive integer.");
  }

  return options;
}

function helpText() {
  return [
    "Forza DSX Bridge",
    "",
    "Usage:",
    "  node src/cli.js [options]",
    "",
    "Options:",
    "  --host <ip>              UDP bind address. Default: 127.0.0.1",
    "  --forza-port <port>      Forza Data Out port. Default: 5300",
    "  --dsx-host <ip>          DSX incoming UDP host. Default: 127.0.0.1",
    "  --dsx-port <port>        DSX incoming UDP port. Default: 6969",
    "  --text-output <path>     Also write DSX trigger text for fallback/debug.",
    "  --rumble-profile <path>  Forza ControllerRumble.xml path.",
    "  --no-rumble-profile      Use built-in fallback slip mapping.",
    "  --min-interval-ms <ms>   Minimum write interval. Default: 33",
    "  --help                  Show this help.",
    "",
    "In Forza: enable Data Out, set IP to 127.0.0.1, port to 5300, packet format to Dash/Car Dash.",
    "In DSX: keep Network > Incoming UDP enabled on 127.0.0.1:6969.",
  ].join("\n");
}

async function sendState(dsxSocket, writer, state, options) {
  const packet = buildDsxUdpPacket(state);
  dsxSocket.send(packet, options.dsxPort, options.dsxHost);

  if (writer) {
    await writer.writeIfChanged(renderDsxTextState(state));
  }
}

async function sendReset(dsxSocket, writer, options) {
  await sendState(
    dsxSocket,
    writer,
    mapTelemetryToTriggerState({ isRaceOn: false, accel: 0, brake: 0 }),
    options,
  );
}

export async function runBridge(options) {
  const outputPath = options.textOutput ? resolve(options.textOutput) : null;
  const writer = outputPath ? new DsxTextWriter(outputPath) : null;
  const socket = dgram.createSocket("udp4");
  const dsxSocket = dgram.createSocket("udp4");
  let forzaRumbleProfile = null;
  let lastWriteTime = 0;
  let packetCount = 0;

  if (options.rumbleProfile) {
    try {
      forzaRumbleProfile = loadForzaRumbleProfile(
        await readFile(options.rumbleProfile, "utf8"),
      );
      console.log(`Loaded Forza rumble profile from ${options.rumbleProfile}`);
    } catch (error) {
      console.warn(`Could not load Forza rumble profile: ${error.message}`);
      console.warn("Using built-in fallback slip mapping.");
    }
  }

  await sendReset(dsxSocket, writer, options);

  socket.on("message", async (packet) => {
    const now = Date.now();
    if (now - lastWriteTime < options.minIntervalMs) {
      return;
    }

    try {
      const telemetry = parseForzaDashPacket(packet);
      const state = mapTelemetryToTriggerState(telemetry, { forzaRumbleProfile });
      await sendState(dsxSocket, writer, state, options);
      lastWriteTime = now;
      packetCount += 1;
      if (packetCount % 120 === 0) {
        console.log(
          `packets=${packetCount} speed=${telemetry.speedKph}kph accel=${telemetry.accel} brake=${telemetry.brake}`,
        );
      }
    } catch (error) {
      console.warn(`Ignored packet: ${error.message}`);
    }
  });

  await new Promise((resolveBind, rejectBind) => {
    socket.once("error", rejectBind);
    socket.bind(options.forzaPort, options.host, resolveBind);
  }).catch((error) => {
    if (error.code === "EADDRINUSE") {
      throw new Error(
        `Forza UDP port ${options.host}:${options.forzaPort} is already in use. Close the other bridge instance or choose another --forza-port.`,
      );
    }
    throw error;
  });

  console.log(`Listening for Forza UDP on ${options.host}:${options.forzaPort}`);
  console.log(`Sending DSX UDP to ${options.dsxHost}:${options.dsxPort}`);
  if (outputPath) {
    console.log(`Also writing DSX trigger text to ${outputPath}`);
  }

  const stop = async () => {
    socket.close();
    await sendReset(dsxSocket, writer, options);
    dsxSocket.close();
    process.exit(0);
  };

  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
      console.log(helpText());
    } else {
      await runBridge(options);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
