import fs from "fs";
import path from "path";

const fixturesDir = path.join(process.cwd(), "public", "fixtures");

export function loadFixture<T = unknown>(fileName: string): T | null {
  const filePath = path.join(fixturesDir, fileName);
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    if (fileName.endsWith(".json")) return JSON.parse(raw) as T;
    return raw as unknown as T;
  } catch (err) {
    console.error("[fixtures] failed to load", fileName, err);
    return null;
  }
}

export function fixturesAvailable() {
  return fs.existsSync(fixturesDir);
}
