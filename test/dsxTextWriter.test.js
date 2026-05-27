import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { DsxTextWriter } from "../src/dsxTextWriter.js";

test("DsxTextWriter writes text atomically and skips duplicate writes", async () => {
  const dir = await mkdtemp(join(tmpdir(), "forza-dsx-"));
  try {
    const file = join(dir, "ForzaDSXConfig.txt");
    const writer = new DsxTextWriter(file);

    assert.equal(await writer.writeIfChanged("LeftTrigger=Normal\n"), true);
    const firstStat = await stat(file);
    assert.equal(await readFile(file, "utf8"), "LeftTrigger=Normal\n");

    assert.equal(await writer.writeIfChanged("LeftTrigger=Normal\n"), false);
    const secondStat = await stat(file);
    assert.equal(secondStat.mtimeMs, firstStat.mtimeMs);

    assert.equal(await writer.writeIfChanged("LeftTrigger=Rigid\n"), true);
    assert.equal(await readFile(file, "utf8"), "LeftTrigger=Rigid\n");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
