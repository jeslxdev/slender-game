// Grava as falas de src/clerk.js: node art/voice.mjs [caminho do blender]
// Precisa do Windows com a voz "Microsoft Daniel" (pt-BR) e do Blender 5.3,
// que traz o numpy e o codificador MP3. O tratamento da voz está em voice.py.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SPEECH } from "../src/clerk.js";

const blender = process.argv[2] ?? "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe";
const work = mkdtempSync(join(tmpdir(), "voz-"));
try {
  const lines = Object.values(SPEECH).flatMap((group) => Object.entries(group).map(([id, text]) => ({ id, text })));
  if (new Set(lines.map((l) => l.id)).size !== lines.length) throw Error("Fala com nome repetido");
  writeFileSync(join(work, "lines.json"), JSON.stringify(lines));
  const run = (file, args) => execFileSync(file, args, { stdio: ["ignore", "inherit", "inherit"] });
  run("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "art/voice.ps1", work]);
  run(blender, ["-b", "--factory-startup", "--python-exit-code", "1", "-P", "art/voice.py", "--", work]);
} finally {
  rmSync(work, { recursive: true, force: true });
}
