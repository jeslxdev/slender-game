import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";

// Export the single-player game without a local server or separate assets.
const { output } = await build({
  base: "./",
  build: {
    write: false,
    assetsInlineLimit: () => true,
    modulePreload: false,
    reportCompressedSize: false,
  },
});
const files = new Map(output.map((file) => [file.fileName, file]));
function getFile(path) {
  const file = files.get(path.replace(/^\.\//, ""));
  if (!file) throw new Error("Recurso ausente no build: " + path);
  return file.code ?? file.source;
}
let html = getFile("index.html")
  .replace(
    /<script [^>]*src="([^"]+\.js)"[^>]*><\/script>/g,
    (_, path) =>
      '<script type="module">' +
      getFile(path).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link [^>]*href="([^"]+\.css)"[^>]*>/g,
    (_, path) => "<style>" + getFile(path) + "</style>",
  );
for (const name of ["feilen.svg", "limiar.svg"]) {
  const svg = await readFile("public/" + name);
  html = html.replaceAll(
    "./" + name,
    "data:image/svg+xml;base64," + svg.toString("base64"),
  );
}
if (/<script [^>]*src=|<link [^>]*stylesheet|["']\.\/assets\//.test(html))
  throw new Error("O HTML ainda depende de arquivos externos.");
await mkdir("dist", { recursive: true });
await writeFile("dist/Slender-Game.html", html);
console.log("dist/Slender-Game.html");
