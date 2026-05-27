const SLED_FIELD_LENGTH = 232;
const FM7_DASH_LENGTH = 311;
const HORIZON_DASH_LENGTHS = new Set([323, 324]);
const FM2023_DASH_LENGTH = 331;

const OFFSETS = {
  isRaceOn: 0,
  engineMaxRpm: 8,
  engineIdleRpm: 12,
  currentEngineRpm: 16,
  velocityX: 32,
  velocityY: 36,
  velocityZ: 40,
  tireSlipRatioFrontLeft: 84,
  tireSlipRatioFrontRight: 88,
  tireSlipRatioRearLeft: 92,
  tireSlipRatioRearRight: 96,
  drivetrainType: 224,
  speed: 244,
  accel: 303,
  brake: 304,
  clutch: 305,
  handbrake: 306,
  gear: 307,
};

export function getDashOffset(bufferLength) {
  if (bufferLength === FM7_DASH_LENGTH) {
    return 0;
  }

  if (HORIZON_DASH_LENGTHS.has(bufferLength)) {
    return 12;
  }

  if (bufferLength === FM2023_DASH_LENGTH) {
    return 20;
  }

  throw new RangeError(
    `Unsupported Forza dash packet length: ${bufferLength}. Expected 311, 323, 324, or 331 bytes.`,
  );
}

export function parseForzaDashPacket(buffer) {
  if (!Buffer.isBuffer(buffer)) {
    throw new TypeError("Forza telemetry packet must be a Buffer.");
  }

  const dashOffset = getDashOffset(buffer.length);
  const getFloat = (offset) => buffer.readFloatLE(offset);
  const getByte = (offset) => buffer.readUInt8(offset);
  const velocityX = getFloat(OFFSETS.velocityX);
  const velocityY = getFloat(OFFSETS.velocityY);
  const velocityZ = getFloat(OFFSETS.velocityZ);
  const speedMetersPerSecond =
    Number.isFinite(getFloat(OFFSETS.speed + dashOffset)) &&
    getFloat(OFFSETS.speed + dashOffset) > 0
      ? getFloat(OFFSETS.speed + dashOffset)
      : Math.hypot(velocityX, velocityY, velocityZ);

  return {
    isRaceOn: buffer.readInt32LE(OFFSETS.isRaceOn) > 0,
    engineMaxRpm: getFloat(OFFSETS.engineMaxRpm),
    engineIdleRpm: getFloat(OFFSETS.engineIdleRpm),
    currentEngineRpm: getFloat(OFFSETS.currentEngineRpm),
    speedMetersPerSecond,
    speedKph: Math.round(speedMetersPerSecond * 3.6),
    accel: getByte(OFFSETS.accel + dashOffset),
    brake: getByte(OFFSETS.brake + dashOffset),
    clutch: getByte(OFFSETS.clutch + dashOffset),
    handbrake: getByte(OFFSETS.handbrake + dashOffset),
    gear: getByte(OFFSETS.gear + dashOffset),
    tireSlipRatioFrontLeft: getFloat(OFFSETS.tireSlipRatioFrontLeft),
    tireSlipRatioFrontRight: getFloat(OFFSETS.tireSlipRatioFrontRight),
    tireSlipRatioRearLeft: getFloat(OFFSETS.tireSlipRatioRearLeft),
    tireSlipRatioRearRight: getFloat(OFFSETS.tireSlipRatioRearRight),
    drivetrainType: buffer.readInt32LE(OFFSETS.drivetrainType),
  };
}

export function createSampleForzaDashPacket(values = {}) {
  const bufferLength = values.bufferLength ?? 324;
  const dashOffset = getDashOffset(bufferLength);
  const buffer = Buffer.alloc(bufferLength);
  const writeFloat = (offset, value) => buffer.writeFloatLE(value, offset);
  const writeByte = (offset, value) => buffer.writeUInt8(value, offset);

  buffer.writeInt32LE(values.isRaceOn ?? 1, OFFSETS.isRaceOn);
  writeFloat(OFFSETS.engineMaxRpm, values.engineMaxRpm ?? 7000);
  writeFloat(OFFSETS.engineIdleRpm, values.engineIdleRpm ?? 900);
  writeFloat(OFFSETS.currentEngineRpm, values.currentEngineRpm ?? 2500);
  writeFloat(OFFSETS.velocityX, values.velocityX ?? 0);
  writeFloat(OFFSETS.velocityY, values.velocityY ?? 0);
  writeFloat(OFFSETS.velocityZ, values.velocityZ ?? 0);
  writeFloat(OFFSETS.tireSlipRatioFrontLeft, values.tireSlipRatioFrontLeft ?? 0);
  writeFloat(OFFSETS.tireSlipRatioFrontRight, values.tireSlipRatioFrontRight ?? 0);
  writeFloat(OFFSETS.tireSlipRatioRearLeft, values.tireSlipRatioRearLeft ?? 0);
  writeFloat(OFFSETS.tireSlipRatioRearRight, values.tireSlipRatioRearRight ?? 0);
  buffer.writeInt32LE(values.drivetrainType ?? 2, OFFSETS.drivetrainType);
  writeFloat(
    OFFSETS.speed + dashOffset,
    values.speedMetersPerSecond ?? Math.hypot(values.velocityX ?? 0, values.velocityY ?? 0, values.velocityZ ?? 0),
  );
  writeByte(OFFSETS.accel + dashOffset, values.accel ?? 0);
  writeByte(OFFSETS.brake + dashOffset, values.brake ?? 0);
  writeByte(OFFSETS.clutch + dashOffset, values.clutch ?? 0);
  writeByte(OFFSETS.handbrake + dashOffset, values.handbrake ?? 0);
  writeByte(OFFSETS.gear + dashOffset, values.gear ?? 0);

  return buffer;
}

export const FORZA_DASH_PACKET_LENGTHS = Object.freeze({
  fm7: FM7_DASH_LENGTH,
  horizon: [...HORIZON_DASH_LENGTHS],
  fm2023: FM2023_DASH_LENGTH,
  sled: SLED_FIELD_LENGTH,
});
