/* Civic route evidence demo: QR framing, canvas rendering, and local decoding.
 * QR-1 verifies transport integrity, not the source/authorship of observations.
 * Only a CivicRoute batch is accepted; raw files, URLs and arbitrary text are not supported.
 */
(function (root) {
  "use strict";
  const prefix = "CR1";
  const chunkBytes = 224;
  const maxParts = 48;
  const maxFrameChars = 450;
  const maxJsonChars = 2 * chunkBytes * maxParts;
  const maxImagePixels = 1920 * 1080;
  const id = /^[A-Za-z0-9][A-Za-z0-9-]{2,63}$/;
  const hashHex = /^[a-f0-9]{64}$/;
  const crcHex = /^[a-f0-9]{8}$/;
  const textChunk = /^[A-Za-z0-9_-]+$/;
  const digits = /^(?:0|[1-9]\d?)$/;
  const encodeUTF8 = new TextEncoder();
  const decodeUTF8 = new TextDecoder("utf-8", {fatal: true});

  function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }

  // Detect corrupt individual fragments before caching. Authentication is outside this protocol.
  function crc32(ascii) {
    let crc = 0xffffffff;
    for (let i = 0; i < ascii.length; i++) {
      crc ^= ascii.charCodeAt(i);
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
  }

  function b64(bytes) {
    return root.btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  }

  function unb64(text) {
    if (typeof text !== "string" || text.length > Math.ceil(chunkBytes * 4 / 3) || !textChunk.test(text)) fail("badFrame");
    let bytes;
    try {
      const binary = root.atob(text.replace(/-/g, "+").replace(/_/g, "/"));
      bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    } catch { fail("badFrame"); }
    if (b64(bytes) !== text || bytes.length > chunkBytes) fail("badFrame");
    return bytes;
  }

  async function sha256(bytes) {
    if (!root.crypto || !root.crypto.subtle) fail("integrityUnavailable");
    const digest = await root.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("");
  }

  function canonicalBatch(text) {
    if (!root.CivicRoute || !root.CivicRoute.batch) fail("batchValidatorUnavailable");
    if (typeof text !== "string" || text.length > maxJsonChars) fail("invalidBatch");
    let raw;
    try { raw = JSON.parse(text); } catch { fail("invalidBatch"); }
    return root.CivicRoute.batch(raw);
  }

  function pack(part) {
    return [prefix, part.batchId, part.index, part.total, part.hash, part.crc, part.payload].join("|");
  }

  async function encode(batchJSON) {
    const batch = canonicalBatch(batchJSON);
    const bytes = encodeUTF8.encode(JSON.stringify(batch));
    const total = Math.ceil(bytes.length / chunkBytes);
    if (!total || total > maxParts) fail("batchTooLarge");
    const hash = await sha256(bytes);
    return Array.from({length: total}, (_, index) => {
      const payload = b64(bytes.subarray(index * chunkBytes, (index + 1) * chunkBytes));
      return pack({batchId: batch.batch_id, index, total, hash, crc: crc32(payload), payload});
    });
  }

  function decode(text) {
    if (typeof text !== "string" || text.length > maxFrameChars) fail("badFrame");
    const fields = text.split("|");
    if (fields.length !== 7) fail("badFrame");
    const [type, batchId, idx, count, hash, crc, payload] = fields;
    if (type !== prefix || !id.test(batchId) || !digits.test(idx) || !digits.test(count) ||
        !hashHex.test(hash) || !crcHex.test(crc)) fail("badFrame");
    const index = Number(idx), total = Number(count);
    if (total < 1 || total > maxParts || index >= total) fail("badFrame");
    const bytes = unb64(payload);
    if (!bytes.length || (index < total - 1 && bytes.length !== chunkBytes)) fail("badFrame");
    if (crc32(payload) !== crc) fail("frameChecksum");
    return Object.freeze({batchId, index, total, hash, crc, payload});
  }

  async function assemble(parts) {
    if (!Array.isArray(parts) || !parts.length || parts.length > maxParts * 3) fail("badParts");
    const parsed = parts.map(part => {
      if (typeof part === "string") return decode(part);
      if (!part || typeof part !== "object" || !Number.isSafeInteger(part.index) ||
          !Number.isSafeInteger(part.total)) fail("badParts");
      return decode(pack(part));
    });
    const first = parsed[0];
    const slots = new Map();
    for (const part of parsed) {
      if (part.batchId !== first.batchId || part.total !== first.total || part.hash !== first.hash) fail("mixedBatch");
      if (slots.has(part.index) && slots.get(part.index) !== part.payload) fail("conflictingPart");
      slots.set(part.index, part.payload);
    }
    if (slots.size !== first.total) fail("missingPart");
    const tail = unb64(slots.get(first.total - 1));
    const data = new Uint8Array((first.total - 1) * chunkBytes + tail.length);
    for (let index = 0; index < first.total; index++) data.set(unb64(slots.get(index)), index * chunkBytes);
    if ((await sha256(data)) !== first.hash) fail("batchChecksum");
    let text;
    try { text = decodeUTF8.decode(data); } catch { fail("invalidBatch"); }
    const batch = canonicalBatch(text);
    if (batch.batch_id !== first.batchId || JSON.stringify(batch) !== text) fail("invalidBatch");
    return text;
  }

  function draw(canvas, frame) {
    decode(frame);
    if (!canvas || typeof canvas.getContext !== "function" || typeof root.qrcode !== "function") fail("qrRenderUnavailable");
    const code = root.qrcode(0, "M");
    code.addData(frame, "Byte");
    code.make();
    const modules = code.getModuleCount();
    const scale = 6, margin = 4;
    const width = (modules + margin * 2) * scale;
    canvas.width = canvas.height = width;
    const ctx = canvas.getContext("2d");
    if (!ctx) fail("qrRenderUnavailable");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, width);
    ctx.fillStyle = "#000";
    for (let row = 0; row < modules; row++) {
      for (let col = 0; col < modules; col++) {
        if (code.isDark(row, col)) ctx.fillRect((col + margin) * scale, (row + margin) * scale, scale, scale);
      }
    }
  }

  function scan(imageData) {
    if (!imageData || typeof root.jsQR !== "function") return null;
    const {width, height, data} = imageData;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 21 || height < 21 ||
        width * height > maxImagePixels || !(data instanceof Uint8ClampedArray) ||
        data.length !== width * height * 4) return null;
    try {
      const match = root.jsQR(data, width, height, {inversionAttempts: "dontInvert"});
      if (!match || typeof match.data !== "string" || !match.data.startsWith(prefix + "|")) return null;
      decode(match.data);
      return match.data;
    } catch { return null; }
  }

  const limits = Object.freeze({chunkBytes, maxParts, maxFrameChars, maxImagePixels});
  const api = Object.freeze({encode, decode, assemble, draw, scan, limits});
  root.CivicOptical = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
