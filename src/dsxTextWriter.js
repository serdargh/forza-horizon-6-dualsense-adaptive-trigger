import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export class DsxTextWriter {
  #filePath;
  #lastText = null;

  constructor(filePath) {
    this.#filePath = filePath;
  }

  async writeIfChanged(text) {
    if (text === this.#lastText) {
      return false;
    }

    await mkdir(dirname(this.#filePath), { recursive: true });
    const tempPath = `${this.#filePath}.${process.pid}.tmp`;
    await writeFile(tempPath, text, "utf8");
    await rename(tempPath, this.#filePath);
    this.#lastText = text;
    return true;
  }
}
