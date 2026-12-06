/** Narrow dependency repairs: actual bundled/configuration and export callers.
 * No provider credentials, network calls or platform-wide security claim. */
import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {spawnSync} from "node:child_process";
import pptxgen from "pptxgenjs";
import JSZip from "jszip";

const require = createRequire(import.meta.url);
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6XkAAAAASUVORK5CYII=";

test("the actual CLI configuration bundle retains valid fields and rejects oversized collections before item expansion", () => {
  const config = require("@vercel/cli-config");
  const input = {currentTeam: "synthetic-team", telemetry: {enabled: false}, credStorage: "file", retainedExtension: "synthetic"};
  assert.deepEqual(config.parseGlobalConfig(input), input);
  assert.throws(() => config.parseGlobalConfig({credStorage: "unsupported"}));
  assert.throws(() => config.parseGlobalConfig({telemetry: {enabled: "not a boolean"}}));
  // The prior bundled Zod created 65 issues from this 64-item oversized input.
  // Exercise the consumer's bundled schema, not merely a separately installed zod.
  const bounded = config.globalConfigSchema.array().max(1).safeParse(Array(64).fill(null));
  assert.equal(bounded.success, false);
  assert.equal(bounded.error.issues.length, 1);
  assert.equal(bounded.error.issues[0].code, "too_big");
});

test("image dimension parsing handles valid PNG and promptly rejects zero-length ICNS and HEIF boxes", () => {
  const imageModule = require("image-size"), imageSize = imageModule.imageSize ?? imageModule;
  assert.deepEqual(imageSize(Buffer.from(png, "base64")), {height: 1, width: 1, type: "png"});
  // Isolate the adversarial parsing: a regression cannot hang the main test process.
  const child = spawnSync(process.execPath, ["--max-old-space-size=64", "-e", `
    const assert = require('node:assert/strict');
    const module = require('image-size'), size = module.imageSize ?? module;
    const icon = Buffer.alloc(16); icon.write('icns'); icon.writeUInt32BE(16,4); icon.write('ic07',8);
    const heif = Buffer.alloc(24); heif.write('ftyp',4); heif.write('heic',8);
    for (const malformed of [icon, heif]) assert.throws(() => size(malformed));
    process.stdout.write('REJECTED');
  `], {cwd: process.cwd(), encoding: "utf8", timeout: 3000, killSignal: "SIGKILL", maxBuffer: 65536});
  assert.equal(child.error, undefined, "image parsing must finish within the bounded child process");
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, "REJECTED");
});

test("the retained presentation library still writes image bytes, text and notes to a valid PPTX archive", async () => {
  const presentation = new pptxgen();
  presentation.layout = "LAYOUT_WIDE";
  const slide = presentation.addSlide();
  slide.addText("Synthetic dependency compatibility check", {x: 1, y: 1, w: 8, h: 1});
  slide.addImage({data: `image/png;base64,${png}`, x: 1, y: 2, w: 1, h: 1});
  slide.addNotes("Synthetic source retained; no observed outcome claimed.");
  const output = await presentation.write({outputType: "nodebuffer"});
  const archive = await JSZip.loadAsync(output as Buffer);
  assert.match(await archive.file("ppt/slides/slide1.xml")!.async("string"), /Synthetic dependency compatibility check/);
  assert.match(await archive.file("ppt/notesSlides/notesSlide1.xml")!.async("string"), /Synthetic source retained/);
  const media = Object.values(archive.files).filter(file => !file.dir && file.name.startsWith("ppt/media/") && file.name.endsWith(".png"));
  assert.equal(media.length, 1);
  assert.deepEqual(await media[0].async("nodebuffer"), Buffer.from(png, "base64"));
});

test("the existing process caller preserves literal arguments under the patched cross-spawn dependency", async () => {
  const fromCli = createRequire(require.resolve("@vercel/cli-exec"));
  const execa = fromCli("execa");
  const args = ["two words", "$LITERAL", 'a"b', "&& remains data"];
  const result = await execa(process.execPath, ["-e", "process.stdout.write(JSON.stringify(process.argv.slice(1)))", ...args], {timeout: 3000});
  assert.deepEqual(JSON.parse(result.stdout), args);
});
