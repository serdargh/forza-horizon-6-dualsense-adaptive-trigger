import assert from "node:assert/strict";
import test from "node:test";

import {
  createSampleForzaDashPacket,
  parseForzaDashPacket,
} from "../src/forzaTelemetry.js";

test("parseForzaDashPacket rejects packets shorter than the dash layout", () => {
  assert.throws(
    () => parseForzaDashPacket(Buffer.alloc(100)),
    /Unsupported Forza dash packet length/,
  );
});

test("parseForzaDashPacket reads the racing state and vehicle controls", () => {
  const packet = createSampleForzaDashPacket({
    isRaceOn: 1,
    engineMaxRpm: 7200,
    engineIdleRpm: 900,
    currentEngineRpm: 4100,
    velocityX: 20,
    velocityY: 0,
    velocityZ: 15,
    accel: 188,
    brake: 201,
    clutch: 5,
    handbrake: 77,
    gear: 4,
    tireSlipRatioFrontLeft: -0.11,
    tireSlipRatioFrontRight: -0.12,
    tireSlipRatioRearLeft: 0.42,
    tireSlipRatioRearRight: 0.38,
    drivetrainType: 1,
  });

  assert.deepEqual(roundTelemetry(parseForzaDashPacket(packet)), {
    isRaceOn: true,
    engineMaxRpm: 7200,
    engineIdleRpm: 900,
    currentEngineRpm: 4100,
    speedMetersPerSecond: 25,
    speedKph: 90,
    accel: 188,
    brake: 201,
    clutch: 5,
    handbrake: 77,
    gear: 4,
    tireSlipRatioFrontLeft: -0.11,
    tireSlipRatioFrontRight: -0.12,
    tireSlipRatioRearLeft: 0.42,
    tireSlipRatioRearRight: 0.38,
    drivetrainType: 1,
  });
});

function roundTelemetry(telemetry) {
  return Object.fromEntries(
    Object.entries(telemetry).map(([key, value]) => [
      key,
      typeof value === "number" ? Math.round(value * 100) / 100 : value,
    ]),
  );
}
