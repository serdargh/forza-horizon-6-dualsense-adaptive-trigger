import assert from "node:assert/strict";
import test from "node:test";

import { buildDsxUdpPacket } from "../src/dsxUdpPacket.js";

test("buildDsxUdpPacket renders DSX v3 vibration update JSON for both triggers", () => {
  const packet = buildDsxUdpPacket(
    {
      leftTrigger: "Resistance",
      rightTrigger: "Vibration",
      triggerVibrationStart: 1,
      triggerVibrationAmplitude: 2,
      triggerVibrationFrequency: 55,
      forceLeftTrigger: "(2)(8)",
      forceRightTrigger: null,
    },
    { controllerIndex: 0 },
  );

  assert.deepEqual(JSON.parse(packet.toString("ascii")), {
    instructions: [
      { type: 1, parameters: [0, 1, 13, 2, 8] },
      { type: 1, parameters: [0, 2, 23, 1, 2, 55] },
    ],
  });
});

test("buildDsxUdpPacket renders normal reset commands", () => {
  const packet = buildDsxUdpPacket({
    leftTrigger: "Normal",
    rightTrigger: "Normal",
    vibrateTriggerIntensity: 0,
    forceLeftTrigger: null,
    forceRightTrigger: null,
  });

  assert.deepEqual(JSON.parse(packet.toString("ascii")), {
    instructions: [
      { type: 1, parameters: [0, 1, 0] },
      { type: 1, parameters: [0, 2, 0] },
    ],
  });
});
