function parseAttrs(tag) {
  return Object.fromEntries(
    [...tag.matchAll(/([A-Za-z0-9_]+)="([^"]+)"/g)].map(([, key, value]) => [
      key,
      Number.isNaN(Number(value)) ? value : Number(value),
    ]),
  );
}

function parseSurfaceCurve(motorBlock, surfaceName) {
  const match = motorBlock.match(new RegExp(`<${surfaceName}\\b([^>]*)/>`));
  if (!match) {
    return [];
  }

  const attrs = parseAttrs(match[0]);
  const points = [];
  for (let index = 0; index < 4; index += 1) {
    if (attrs[`x${index}`] !== undefined && attrs[`y${index}`] !== undefined) {
      points.push({ x: attrs[`x${index}`], y: attrs[`y${index}`] });
    }
  }

  return points.sort((a, b) => a.x - b.x);
}

function parseMotor(block, motorName) {
  const match = block.match(
    new RegExp(`<${motorName}\\b[^>]*>([\\s\\S]*?)<\\/${motorName}>`),
  );
  const motorBlock = match?.[1] ?? "";
  return {
    tarmac: parseSurfaceCurve(motorBlock, "Tarmac"),
    offroad: parseSurfaceCurve(motorBlock, "Offroad"),
    snow: parseSurfaceCurve(motorBlock, "Snow"),
  };
}

function parseFirstBlock(xml, blockName) {
  const match = xml.match(
    new RegExp(`<${blockName}>[\\s\\S]*?<\\/${blockName}>`),
  );
  if (!match) {
    throw new Error(`Missing ${blockName} in Forza rumble profile.`);
  }
  const block = match[0];
  return {
    left: parseMotor(block, "LeftMotor"),
    right: parseMotor(block, "RightMotor"),
  };
}

export function loadForzaRumbleProfile(xml) {
  return {
    slipRatioFront: parseFirstBlock(xml, "TireSlipRatioFront"),
    slipRatioRear: parseFirstBlock(xml, "TireSlipRatioRear"),
  };
}

export function evaluateCurve(curve, value) {
  if (!curve?.length) {
    return 0;
  }

  if (value <= curve[0].x) {
    return curve[0].y;
  }

  for (let index = 1; index < curve.length; index += 1) {
    const previous = curve[index - 1];
    const current = curve[index];
    if (value <= current.x) {
      const span = current.x - previous.x;
      if (span === 0) {
        return current.y;
      }
      const ratio = (value - previous.x) / span;
      return previous.y + ratio * (current.y - previous.y);
    }
  }

  return curve.at(-1).y;
}
