import { evaluateCurve } from "./forzaRumbleProfile.js";

const DEFAULT_OPTIONS = Object.freeze({
  maxSlipVibrationAmplitude: 2,
  triggerVibrationStart: 1,
  triggerVibrationFrequency: 55,
  throttleDeadzone: 25,
  brakeDeadzone: 25,
  slipStart: 1,
  slipFull: 8,
  minSlipSpeedKph: 8,
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalState() {
  return {
    leftTrigger: "Normal",
    rightTrigger: "Normal",
    vibrateTriggerIntensity: 0,
    forceLeftTrigger: null,
    forceRightTrigger: null,
  };
}

function slipIntensity(slip, config) {
  const amount = Math.abs(Number(slip ?? 0));
  if (amount < config.slipStart) {
    return 0;
  }

  const normalized = clamp(
    (amount - config.slipStart) / (config.slipFull - config.slipStart),
    0,
    1,
  );
  return clamp(Math.ceil(normalized * config.maxSlipVibrationAmplitude), 1, config.maxSlipVibrationAmplitude);
}

function maxCurveY(curve) {
  return Math.max(0, ...curve.map((point) => Number(point.y) || 0));
}

function average(values) {
  const finite = values.map(Number).filter(Number.isFinite);
  if (finite.length === 0) {
    return 0;
  }
  return finite.reduce((sum, value) => sum + value, 0) / finite.length;
}

function drivenSlip(telemetry) {
  const front = average([
    telemetry.tireSlipRatioFrontLeft,
    telemetry.tireSlipRatioFrontRight,
  ]);
  const rear = average([
    telemetry.tireSlipRatioRearLeft,
    telemetry.tireSlipRatioRearRight,
  ]);

  if (telemetry.drivetrainType === 0) {
    return front;
  }

  if (telemetry.drivetrainType === 1) {
    return rear;
  }

  return Math.abs(rear) >= Math.abs(front) ? rear : front;
}

function brakingSlip(telemetry) {
  const slips = [
    telemetry.tireSlipRatioFrontLeft,
    telemetry.tireSlipRatioFrontRight,
    telemetry.tireSlipRatioRearLeft,
    telemetry.tireSlipRatioRearRight,
  ].map(Number).filter(Number.isFinite);

  if (slips.length === 0) {
    return 0;
  }

  return Math.min(0, ...slips);
}

function forzaProfileIntensity(profile, path, value, maxAmplitude) {
  const curve = path.reduce((node, key) => node?.[key], profile);
  const maxY = maxCurveY(curve ?? []);
  if (maxY <= 0) {
    return 0;
  }

  const normalized = evaluateCurve(curve, value) / maxY;
  const amplitude = Math.ceil(normalized * maxAmplitude);
  return amplitude > 0 ? clamp(Math.max(2, amplitude), 0, maxAmplitude) : 0;
}

export function mapTelemetryToTriggerState(telemetry, options = {}) {
  const config = { ...DEFAULT_OPTIONS, ...options };
  if (!telemetry?.isRaceOn) {
    return normalState();
  }

  const brake = clamp(Number(telemetry.brake ?? 0), 0, 255);
  const accel = clamp(Number(telemetry.accel ?? 0), 0, 255);
  const speed = Number(telemetry.speedKph ?? 0);
  const canFeelSlip = speed >= config.minSlipSpeedKph;
  const throttleSlip =
    canFeelSlip && accel > config.throttleDeadzone && brake <= config.brakeDeadzone
      ? Math.max(0, drivenSlip(telemetry))
      : 0;
  const brakeSlip =
    canFeelSlip && brake > config.brakeDeadzone
      ? brakingSlip(telemetry)
      : 0;
  const throttleIntensity = slipIntensity(throttleSlip, config);
  const brakeIntensity = slipIntensity(brakeSlip, config);
  const profile = options.forzaRumbleProfile;
  const profileThrottleIntensity = profile
    ? forzaProfileIntensity(
        profile,
        telemetry.drivetrainType === 0
          ? ["slipRatioFront", "right", "tarmac"]
          : ["slipRatioRear", "right", "tarmac"],
        Math.max(0, drivenSlip(telemetry)),
        config.maxSlipVibrationAmplitude,
      )
    : throttleIntensity;
  const profileBrakeIntensity = profile
    ? Math.max(
        forzaProfileIntensity(
        profile,
        ["slipRatioFront", "left", "tarmac"],
          Math.min(0, average([
            telemetry.tireSlipRatioFrontLeft,
            telemetry.tireSlipRatioFrontRight,
          ])),
          config.maxSlipVibrationAmplitude,
        ),
        forzaProfileIntensity(
        profile,
        ["slipRatioRear", "left", "tarmac"],
          Math.min(0, average([
            telemetry.tireSlipRatioRearLeft,
            telemetry.tireSlipRatioRearRight,
          ])),
          config.maxSlipVibrationAmplitude,
        ),
      )
    : brakeIntensity;
  const finalThrottleIntensity =
    throttleIntensity > 0 && profileThrottleIntensity > 0 ? profileThrottleIntensity : 0;
  const finalBrakeIntensity =
    brakeIntensity > 0 && profileBrakeIntensity > 0 ? profileBrakeIntensity : 0;

  return {
    leftTrigger: finalBrakeIntensity > 0 ? "Vibration" : "Normal",
    rightTrigger: finalThrottleIntensity > 0 ? "Vibration" : "Normal",
    vibrateTriggerIntensity: Math.max(finalBrakeIntensity, finalThrottleIntensity),
    triggerVibrationStart: config.triggerVibrationStart,
    triggerVibrationAmplitude: Math.max(finalBrakeIntensity, finalThrottleIntensity),
    triggerVibrationFrequency: config.triggerVibrationFrequency,
    forceLeftTrigger: null,
    forceRightTrigger: null,
  };
}

export function renderDsxTextState(state) {
  const lines = [
    `LeftTrigger=${state.leftTrigger}`,
    `RightTrigger=${state.rightTrigger}`,
  ];

  if (state.rightTrigger === "VibrateTrigger") {
    lines.push(`VibrateTriggerIntensity=${state.vibrateTriggerIntensity}`);
  }

  if (state.forceLeftTrigger) {
    lines.push(`ForceLeftTrigger=${state.forceLeftTrigger}`);
  }

  if (state.forceRightTrigger) {
    lines.push(`ForceRightTrigger=${state.forceRightTrigger}`);
  }

  return `${lines.join("\n")}\n`;
}
