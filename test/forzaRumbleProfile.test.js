import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

import {
  evaluateCurve,
  loadForzaRumbleProfile,
} from "../src/forzaRumbleProfile.js";

test("evaluateCurve interpolates and clamps the Forza motor curve", () => {
  const curve = [
    { x: 0.5, y: 0 },
    { x: 30, y: 1 },
  ];

  assert.equal(evaluateCurve(curve, 0.25), 0);
  assert.equal(Math.round(evaluateCurve(curve, 15) * 100) / 100, 0.49);
  assert.equal(evaluateCurve(curve, 45), 1);
});

test("loadForzaRumbleProfile reads front and rear tire slip motor curves", async () => {
  const xml = await readFile(
    join("D:", "Forza Horizon 6", "media", "ControllerRumble.xml"),
    "utf8",
  );
  const profile = loadForzaRumbleProfile(xml);

  assert.equal(profile.slipRatioFront.left.tarmac.at(-1).x, -1);
  assert.equal(profile.slipRatioFront.left.tarmac.at(-1).y, 0);
  assert.equal(profile.slipRatioRear.right.tarmac[0].x, 0.5);
  assert.equal(profile.slipRatioRear.right.tarmac[0].y, 0);
  assert.equal(profile.slipRatioRear.right.tarmac.at(-1).y > 0, true);
});
