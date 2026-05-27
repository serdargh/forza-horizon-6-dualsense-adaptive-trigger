const INSTRUCTION_TYPE = Object.freeze({
  triggerUpdate: 1,
});

const TRIGGER = Object.freeze({
  left: 1,
  right: 2,
});

const TRIGGER_MODE = Object.freeze({
  Normal: 0,
  VibrateTrigger: 8,
  Resistance: 13,
  Vibration: 23,
});

function parseForcePair(forceText) {
  const values = [...String(forceText ?? "").matchAll(/\((\d+)\)/g)].map((match) =>
    Number.parseInt(match[1], 10),
  );
  if (values.length < 2) {
    return [0, 0];
  }
  return values.slice(0, 2);
}

function triggerInstruction(controllerIndex, side, modeName, state) {
  const mode = TRIGGER_MODE[modeName] ?? TRIGGER_MODE.Normal;
  const trigger = side === "left" ? TRIGGER.left : TRIGGER.right;
  const parameters = [controllerIndex, trigger, mode];

  if (modeName === "Resistance") {
    parameters.push(...parseForcePair(state.forceText));
  } else if (modeName === "VibrateTrigger") {
    parameters.push(state.intensity);
  } else if (modeName === "Vibration") {
    parameters.push(
      state.vibrationStart ?? 1,
      state.vibrationAmplitude ?? 2,
      state.vibrationFrequency ?? 110,
    );
  }

  return {
    type: INSTRUCTION_TYPE.triggerUpdate,
    parameters,
  };
}

export function buildDsxUdpPacket(state, options = {}) {
  const controllerIndex = options.controllerIndex ?? 0;
  const packet = {
    instructions: [
      triggerInstruction(
        controllerIndex,
        "left",
        state.leftTrigger,
        {
          forceText: state.forceLeftTrigger,
          intensity: state.vibrateTriggerIntensity,
          vibrationStart: state.triggerVibrationStart,
          vibrationAmplitude: state.triggerVibrationAmplitude,
          vibrationFrequency: state.triggerVibrationFrequency,
        },
      ),
      triggerInstruction(
        controllerIndex,
        "right",
        state.rightTrigger,
        {
          forceText: state.forceRightTrigger,
          intensity: state.vibrateTriggerIntensity,
          vibrationStart: state.triggerVibrationStart,
          vibrationAmplitude: state.triggerVibrationAmplitude,
          vibrationFrequency: state.triggerVibrationFrequency,
        },
      ),
    ],
  };

  return Buffer.from(JSON.stringify(packet), "ascii");
}
