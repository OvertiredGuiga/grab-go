/* Grabby: local optical framing of one user-selected file at a time.
 * GGF1 is distinct from civic CR1. CRC32 and SHA-256 detect corruption only.
 * No network, storage, automatic file launch or trust in a visible QR sender.
 */
(function (root) {
  "use strict";
  const prefix = "GGF1";
  const maxBytes = 2 * 1024 * 1024;
  const maxNameBytes = 160;
  const chunkSizes = Object.freeze([224, 384, 576]);
  const defaultChunkBytes = 384;
  const maxEnvelope = maxBytes + maxNameBytes + 2;
  const maxParts = Math.ceil(maxEnvelope / chunkSizes[0]);
  const maxFrameChars = 904;
  const maxImagePixels = 1920 * 1080;
  const numberPattern = /^(?:0|[1-9]\d{0,6})$/;
  const idPattern = /^[a-f0-9]{24}$/;
  const hashPattern = /^[a-f0-9]{64}$/;
  const crcPattern = /^[a-f0-9]{8}$/;
  const dataPattern = /^[A-Za-z0-9_-]+$/;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", {fatal:true, ignoreBOM:true});
  const crcTable = Uint32Array.from({length:256}, (_, x) => {
    for (let i = 0; i < 8; i++) x = (x >>> 1) ^ ((x & 1) ? 0xedb88320 : 0);
    return x >>> 0;
  });

  function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }
  function crc32(text) {
    let v = 0xffffffff;
    for (let i = 0; i < text.length; i++) v = (v >>> 8) ^ crcTable[(v ^ text.charCodeAt(i)) & 0xff];
    return ((v ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
  }
  const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, "0")).join("");
  async function digest(bytes) {
    if (!root.crypto?.subtle) fail("integrityUnavailable");
    return hex(new Uint8Array(await root.crypto.subtle.digest("SHA-256", bytes)));
  }

  function safeFilename(input) {
    let name = typeof input === "string" ? input.slice(0, 1024).normalize("NFKC").split(/[\\/\u2044\u2215]/u).pop() : "";
    name = name.replace(/[\p{Cc}\p{Cf}\p{Cs}<>:"|?*]/gu, "_").trim().replace(/^\.+|[. ]+$/g, "").trim();
    if (!name) return "download.bin";
    if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = "_" + name;
    if (encoder.encode(name).length <= maxNameBytes) return name;
    const suffix = name.match(/\.[A-Za-z0-9]{1,16}$/)?.[0] || "";
    const stem = suffix ? name.slice(0, -suffix.length) : name;
    let output = "", byteCount = 0;
    for (const ch of stem) {
      const n = encoder.encode(ch).length;
      if (byteCount + n + suffix.length > maxNameBytes) break;
      output += ch;
      byteCount += n;
    }
    return (output.trim().replace(/[. ]+$/g, "") || "download") + suffix;
  }

  function base64url(bytes) {
    return root.btoa(String.fromCharCode(...bytes)).replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  }
  function bytesFromBase64url(text, stride) {
    if (typeof text !== "string" || text.length > Math.ceil(stride * 4 / 3) || !dataPattern.test(text)) fail("badFileFrame");
    let data;
    try { data = Uint8Array.from(root.atob(text.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); }
    catch { fail("badFileFrame"); }
    // Refuse alternate spellings with nonzero unused trailing bits.
    if (base64url(data) !== text || data.length > stride) fail("badFileFrame");
    return data;
  }
  const header = part => [prefix,part.transferId,part.index,part.total,part.stride,part.length,part.hash].join("|");
  const pack = part => header(part) + "|" + part.crc + "|" + part.payload;

  async function encodeFile(file, options = {}) {
    const stride = options?.chunkBytes ?? defaultChunkBytes;
    if (!chunkSizes.includes(stride)) fail("badChunkSize");
    const input = file?.bytes;
    const bytes = input instanceof Uint8Array ? input : input instanceof ArrayBuffer ? new Uint8Array(input) : null;
    if (!bytes) fail("badFileInput");
    if (bytes.byteLength > maxBytes) fail("fileTooLarge");
    if (!root.crypto?.getRandomValues || !root.crypto?.subtle) fail("integrityUnavailable");
    const filename = encoder.encode(safeFilename(file?.name));
    // Two network-order bytes give the length of the UTF-8 filename, followed by the exact file bytes.
    const packageBytes = new Uint8Array(2 + filename.length + bytes.length);
    packageBytes[0] = filename.length >>> 8;
    packageBytes[1] = filename.length & 0xff;
    packageBytes.set(filename, 2);
    packageBytes.set(bytes, 2 + filename.length);
    const transferId = hex(root.crypto.getRandomValues(new Uint8Array(12)));
    const hash = await digest(packageBytes);
    const length = packageBytes.length;
    const total = Math.ceil(length / stride);
    return Array.from({length:total}, (_, index) => {
      const payload = base64url(packageBytes.subarray(index * stride, (index + 1) * stride));
      const part = {transferId,index,total,stride,length,hash,payload};
      part.crc = crc32(header(part) + "|" + payload);
      return pack(part);
    });
  }

  function parseFrame(text) {
    if (typeof text !== "string" || text.length > maxFrameChars) fail("badFileFrame");
    const fields = text.split("|");
    if (fields.length !== 9) fail("badFileFrame");
    const [version,transferId,i,n,s,l,hash,crc,payload] = fields;
    if (version !== prefix || !idPattern.test(transferId) || ![i,n,s,l].every(v => numberPattern.test(v)) ||
        !hashPattern.test(hash) || !crcPattern.test(crc)) fail("badFileFrame");
    const index = Number(i), total = Number(n), stride = Number(s), length = Number(l);
    if (!chunkSizes.includes(stride) || length < 3 || length > maxEnvelope ||
        total < 1 || total > maxParts || total !== Math.ceil(length / stride) || index >= total) fail("badFileFrame");
    const bytes = bytesFromBase64url(payload, stride);
    if (bytes.length !== Math.min(stride, length - index * stride)) fail("badFileFrame");
    const out = {transferId,index,total,stride,length,hash,crc,payload};
    if (crc32(header(out) + "|" + payload) !== crc) fail("fileFrameChecksum");
    return Object.freeze(out);
  }
  function fromPart(part) {
    if (typeof part === "string") return parseFrame(part);
    if (!part || !["index","total","stride","length"].every(key => Number.isSafeInteger(part[key])) ||
        !["transferId","hash","crc","payload"].every(key => typeof part[key] === "string")) fail("badFileParts");
    if (part.payload.length > maxFrameChars || part.transferId.length > 24 || part.hash.length > 64 ||
        part.crc.length > 8) fail("badFileParts");
    return parseFrame(pack(part));
  }

  async function assemble(parts) {
    if (!Array.isArray(parts) || !parts.length || parts.length > maxParts * 2) fail("badFileParts");
    const first = fromPart(parts[0]);
    const slots = new Map([[first.index, first.payload]]);
    for (let i = 1; i < parts.length; i++) {
      const part = fromPart(parts[i]);
      if (!sameTransfer(first, part)) fail("mixedFileTransfer");
      if (slots.has(part.index) && slots.get(part.index) !== part.payload) fail("conflictingFilePart");
      slots.set(part.index, part.payload);
    }
    if (slots.size !== first.total) fail("missingFilePart");
    const all = new Uint8Array(first.length);
    for (let i = 0; i < first.total; i++) all.set(bytesFromBase64url(slots.get(i), first.stride), i * first.stride);
    if (await digest(all) !== first.hash) fail("fileChecksum");
    const nameLen = all[0] * 256 + all[1];
    const size = all.length - 2 - nameLen;
    if (nameLen < 1 || nameLen > maxNameBytes || size < 0 || size > maxBytes) fail("badFileEnvelope");
    let name;
    try { name = decoder.decode(all.subarray(2,2+nameLen)); } catch { fail("badFileEnvelope"); }
    // Sanitize at the receiving boundary regardless of what the sender chose.
    return {name:safeFilename(name), bytes:all.slice(2 + nameLen), size, transferId:first.transferId};
  }
  function sameTransfer(a,b) {
    return a.transferId === b.transferId && a.hash === b.hash && a.total === b.total &&
      a.stride === b.stride && a.length === b.length;
  }

  function draw(canvas, frame) {
    parseFrame(frame);
    if (!canvas || typeof canvas.getContext !== "function" || typeof root.qrcode !== "function") fail("qrRenderUnavailable");
    const code = root.qrcode(0, "M");
    code.addData(frame,"Byte");
    code.make();
    const modules = code.getModuleCount(), scale = 5, margin = 4;
    const size = (modules + 2 * margin) * scale;
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) fail("qrRenderUnavailable");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0,0,size,size);
    ctx.fillStyle = "#000";
    for (let y = 0; y < modules; y++) {
      for (let x = 0; x < modules; x++) if (code.isDark(y,x)) {
        ctx.fillRect((x+margin)*scale,(y+margin)*scale,scale,scale);
      }
    }
  }
  function scan(imageData) {
    if (!imageData || typeof root.jsQR !== "function") return null;
    const {data,width,height} = imageData;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 21 || height < 21 ||
        width * height > maxImagePixels || !(data instanceof Uint8ClampedArray) || data.length !== width * height * 4) return null;
    try {
      const match = root.jsQR(data,width,height,{inversionAttempts:"dontInvert"});
      if (!match || typeof match.data !== "string" || !match.data.startsWith(prefix+"|")) return null;
      parseFrame(match.data);
      return match.data;
    } catch { return null; }
  }
  const limits = Object.freeze({maxBytes,maxNameBytes,maxParts,chunkSizes,defaultChunkBytes,maxFrameChars,maxImagePixels});
  const api = Object.freeze({encodeFile,parseFrame,assemble,sameTransfer,safeFilename,draw,scan,limits});
  root.GrabbyFileOptical = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
