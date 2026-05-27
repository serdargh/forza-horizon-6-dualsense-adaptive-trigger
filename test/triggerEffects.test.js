import assert from "node:assert/strict";
import test from "node:test";

import {
  mapTelemetryToTriggerState,
  renderDsxTextState,
} from "../src/triggerEffects.js";

test("mapTelemetryToTriggerState resets both triggers when racing is inactive", () => {
  assert.deepEqual(
    mapTelemetryToTriggerState({ isRaceOn: false, accel: 255, brake: 255 }),
    {
      leftTrigger: "Normal",
      rightTrigger: "Normal",
      vibrateTriggerIntensity: 0,
      forceLeftTrigger: null,
      forceRightTrigger: null,
    },
  );
});

test("mapTelemetryToTriggerState stays normal during smooth throttle and braking", () => {
  const state = mapTelemetryToTriggerState({
    isRaceOn: true,
    accel: 180,
    brake: 220,
    speedKph: 144,
    currentEngineRpm: 5100,
    engineMaxRpm: 7200,
  });

  assert.equal(state.leftTrigger, "Normal");
  assert.equal(state.rightTrigger, "Normal");
  assert.equal(state.vibrateTriggerIntensity, 0);
});

test("mapTelemetryToTriggerState ignores normal straight-line tire slip noise", () => {
  const state = mapTelemetryToTriggerState({
    isRaceOn: true,
    accel: 255,
    brake: 0,
    speedKph: 180,
    tireSlipRatioFrontLeft: 0.21,
    tireSlipRatioFrontRight: 0.19,
    tireSlipRatioRearLeft: 0.28,
    tireSlipRatioRearRight: 0.31,
    drivetrainType: 1,
  });

  assert.equal(state.leftTrigger, "Normal");
  assert.equal(state.rightTrigger, "Normal");
  assert.equal(state.vibrateTriggerIntensity, 0);
});

test("mapTelemetryToTriggerState vibrates right trigger only when driven wheels slip under throttle", () => {
  const state = mapTelemetryToTriggerState({
    isRaceOn: true,
    accel: 230,
    brake: 0,
    speedKph: 70,
    normalizedDrivingLine: 0,
    tireSlipRatioFrontLeft: 0.08,
    tireSlipRatioFrontRight: 0.07,
    tireSlipRatioRearLeft: 5.2,
    tireSlipRatioRearRight: 4.8,
  });

  assert.equal(state.leftTrigger, "Normal");
  assert.equal(state.rightTrigger, "Vibration");
  assert.equal(state.triggerVibrationStart, 1);
  assert.equal(state.triggerVibrationAmplitude, 2);
  assert.equal(state.triggerVibrationFrequency, 55);
});

test("mapTelemetryToTriggerState vibrates left trigger only when braking locks or slides tires", () => {
  const state = mapTelemetryToTriggerState({
    isRaceOn: true,
    accel: 0,
    brake: 225,
    speedKph: 115,
    tireSlipRatioFrontLeft: -5.1,
    tireSlipRatioFrontRight: -4.9,
    tireSlipRatioRearLeft: 0.12,
    tireSlipRatioRearRight: 0.1,
  });

  assert.equal(state.leftTrigger, "Vibration");
  assert.equal(state.rightTrigger, "Normal");
  assert.equal(state.triggerVibrationAmplitude, 2);
});

test("renderDsxTextState outputs compact DSX trigger text", () => {
  const text = renderDsxTextState({
    leftTrigger: "Resistance",
    rightTrigger: "VibrateTrigger",
    vibrateTriggerIntensity: 22,
    forceLeftTrigger: "(1)(7)",
    forceRightTrigger: null,
  });

  assert.equal(
    text,
    [
      "LeftTrigger=Resistance",
      "RightTrigger=VibrateTrigger",
      "VibrateTriggerIntensity=22",
      "ForceLeftTrigger=(1)(7)",
      "",
    ].join("\n"),
  );
});
