/* Offline QR tests, using only invented observations and generated pixels. */
"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const core = require("./core.js");
const qr = require("./optical.js");

const sample = (rows = 1, id = "DEMO-01") => ({
  schema: "civic-route-evidence/v1",
  batch_id: id,
  observations: Array.from({length: rows}, (_, index) => ({
    observation_id: "OBS-" + String(rows - index).padStart(2, "0"),
    site_id: ["P1", "P2", "P3"][index % 3],
    indicator: ["crossing", "sidewalk", "lighting"][index % 3],
    window: "2026-10-06 PM",
    value: ["good", "issue", "not_observed"][index % 3],
    reference: "FIXTURE" + (index + 1)
  })),
});
const normal = batch => JSON.stringify(core.batch(batch));
const code = value => error => error && error.code === value;

test("a small civic batch fits one frame and a full batch survives missing-order and repeated scans", async () => {
  const small = sample();
  const single = await qr.encode(JSON.stringify(small, null, 2));
  assert.equal(single.length, 1);
  assert.equal((await qr.assemble(single)), normal(small));
  const full = sample(24, "X".repeat(64));
  const frames = await qr.encode(JSON.stringify(full, null, 2));
  assert.ok(frames.length > 10 && frames.length <= qr.limits.maxParts);
  assert.ok(frames.every(frame => frame.length <= qr.limits.maxFrameChars));
  const parts = frames.map(qr.decode).reverse();
  assert.equal(parts.at(-1).index, 0);
  assert.equal(parts[0].total, frames.length);
  assert.equal(parts[0].batchId, full.batch_id);
  assert.equal(await qr.assemble([parts[0], ...parts]), normal(full));
  await assert.rejects(qr.assemble(frames.slice(1)), code("missingPart"));
});

test("rejects other QR schemes, malformed framing, and non-civic payloads", async () => {
  assert.throws(() => qr.decode("https://example.test/"), code("badFrame"));
  assert.throws(() => qr.decode("X".repeat(qr.limits.maxFrameChars + 1)), code("badFrame"));
  await assert.rejects(qr.encode(JSON.stringify({batch_id:"DEMO-01", coordinates:[0,0]})), code("invalidBatch"));
  const changed = sample();
  changed.observations[0].reference = "https://example.test/";
  await assert.rejects(qr.encode(JSON.stringify(changed)), code("invalidObservation"));
});

test("distinguishes optical CRC failure, missing parts, mixed batches, and final checksum mismatch", async () => {
  const frames = await qr.encode(JSON.stringify(sample(5)));
  const other = await qr.encode(JSON.stringify(sample(5, "DEMO-02")));
  const fields = frames[0].split("|");
  fields[6] = (fields[6][0] === "A" ? "B" : "A") + fields[6].slice(1);
  assert.throws(() => qr.decode(fields.join("|")), code("frameChecksum"));
  await assert.rejects(qr.assemble([other[0], ...frames.slice(1)]), code("mixedBatch"));
  await assert.rejects(qr.assemble(frames.map(frame => {
    const changed = frame.split("|"); changed[4] = "1".repeat(64); return changed.join("|");
  })), code("batchChecksum"));
  await assert.rejects(qr.assemble(frames.map(frame => frame.replace("DEMO-01", "DEMO-11"))), code("invalidBatch"));
});

function pixelCanvas() {
  const canvas = {width: 0, height: 0, data: null};
  canvas.getContext = type => {
    assert.equal(type, "2d");
    canvas.data = new Uint8ClampedArray(4 * canvas.width * canvas.height);
    return {
      fillStyle: "#000",
      fillRect(x,y,w,h) {
        const color = this.fillStyle === "#fff" ? 255 : 0;
        for (let row = y; row < y + h; row++) {
          for (let col = x; col < x + w; col++) {
            const i = 4 * (row * canvas.width + col);
            canvas.data[i] = canvas.data[i + 1] = canvas.data[i + 2] = color;
            canvas.data[i + 3] = 255;
          }
        }
      }
    };
  };
  return canvas;
}

test("actual QR pixels decode back to the source frames using the vendored reader", async () => {
  globalThis.qrcode = require("./vendor/qr-generator.js");
  globalThis.jsQR = require("./vendor/jsQR.js");
  const frames = await qr.encode(normal(sample(5)));
  const scanned = [];
  for (const frame of frames) {
    const canvas = pixelCanvas();
    qr.draw(canvas, frame);
    assert.equal(canvas.width, canvas.height);
    assert.ok(canvas.width >= 174);
    assert.deepEqual([...canvas.data.subarray(0, 4)], [255, 255, 255, 255]);
    scanned.push(qr.scan(canvas));
  }
  assert.deepEqual(scanned, frames);
  assert.equal(await qr.assemble(scanned), normal(sample(5)));
  assert.equal(qr.scan({width:10000,height:10000,data:new Uint8ClampedArray()}), null);
});
