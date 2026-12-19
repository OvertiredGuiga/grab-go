/* Verification: artificial byte patterns only. Run: node --test test-codec.cjs */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const codec = require("./codec.js");
const {maxBytes, maxParts, chunkSizes, maxFrameChars, maxImagePixels} = codec.limits;
const getBytes = n => Uint8Array.from({length:n}, (_,i) => (29 * i + 7 * (i >>> 8)) & 255);
const throwsCode = code => error => error?.code === code;

test("arbitrary bytes and Unicode names survive out-of-order and duplicate scans", async () => {
  const bytes = getBytes(2000);
  const frames = await codec.encodeFile({name:"Canção & notas 01.dat", bytes});
  const parts = frames.map(codec.parseFrame).reverse();
  assert.ok(parts.length > 1);
  assert.equal(parts.length, parts[0].total);
  assert.equal(parts.at(-1).index, 0);
  assert.ok(parts.every(p => codec.sameTransfer(p,parts[0])));
  const file = await codec.assemble([parts[0],...parts]);
  assert.equal(file.name,"Canção & notas 01.dat");
  assert.equal(file.size,bytes.length);
  assert.equal(file.transferId,parts[0].transferId);
  assert.deepEqual(file.bytes,bytes);
  await assert.rejects(codec.assemble(frames.slice(1)), throwsCode("missingFilePart"));
});

test("empty file and defensive filename handling", async () => {
  const frames = await codec.encodeFile({name:"../caminho/../NUL\u202E.dat", bytes:new ArrayBuffer(0)});
  assert.equal(frames.length,1);
  const empty = await codec.assemble(frames);
  assert.equal(empty.name,"NUL_.dat");
  assert.equal(empty.size,0);
  assert.equal(empty.bytes.length,0);
  assert.equal(codec.safeFilename("../CON.txt"),"_CON.txt");
  assert.equal(codec.safeFilename(String.raw`C:\path\aux.json`),"_aux.json");
  assert.equal(codec.safeFilename("/..."),"download.bin");
  assert.equal(codec.safeFilename("note.txt   "),"note.txt");
  assert.equal(codec.safeFilename("a\u0000b\u200dc.jpg"),"a_b_c.jpg");
  const name=codec.safeFilename("😀".repeat(200)+".pdf");
  assert.ok(new TextEncoder().encode(name).length<=160);
  assert.ok(name.endsWith(".pdf"));
});

test("enforces the maximum byte and frame bounds, including the largest legal file", async () => {
  await assert.rejects(codec.encodeFile({name:"too-large",bytes:new Uint8Array(maxBytes+1)}),throwsCode("fileTooLarge"));
  await assert.rejects(codec.encodeFile({name:"large",bytes:new Uint8Array(1)},{chunkBytes:215}),throwsCode("badChunkSize"));
  assert.throws(() => codec.parseFrame("x".repeat(maxFrameChars+1)),throwsCode("badFileFrame"));
  const bytes=getBytes(maxBytes);
  const frames=await codec.encodeFile({name:"a".repeat(160),bytes},{chunkBytes:224});
  assert.equal(frames.length,maxParts);
  assert.ok(frames.every(f=>f.length<=maxFrameChars));
  assert.deepEqual((await codec.assemble(frames)).bytes,bytes);
});

function crc32Reference(ascii) {
  let crc=0xffffffff;
  for (let i=0;i<ascii.length;i++){
    crc^=ascii.charCodeAt(i);
    for(let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return ((crc^0xffffffff)>>>0).toString(16).padStart(8,"0");
}
function modifiedPacket(frame,change,updateCrc) {
  const t=frame.split("|");change(t);
  if (updateCrc) t[7]=crc32Reference(t.slice(0,7).join("|")+"|"+t[8]);
  return t.join("|");
}

test("rejects mixing, spelling/CRC errors, conflicting parts, and mismatched full digest", async () => {
  const frames=await codec.encodeFile({name:"secure.bin",bytes:getBytes(1200)});
  const other=await codec.encodeFile({name:"secure.bin",bytes:getBytes(1200)});
  assert.throws(()=>codec.parseFrame("https://example.test/"),throwsCode("badFileFrame"));
  assert.throws(()=>codec.parseFrame(frames[0].replace(/^GGF1/,"CR1")),throwsCode("badFileFrame"));
  await assert.rejects(codec.assemble([other[0],...frames.slice(1)]),throwsCode("mixedFileTransfer"));
  const changePayload=t=>t[8]=(t[8][0]==="c"?"d":"c")+t[8].slice(1);
  const damaged=modifiedPacket(frames[0],changePayload,false);
  assert.throws(()=>codec.parseFrame(damaged),throwsCode("fileFrameChecksum"));
  const restamped=modifiedPacket(frames[0],changePayload,true);
  await assert.rejects(codec.assemble([frames[0],restamped,...frames.slice(1)]),throwsCode("conflictingFilePart"));
  await assert.rejects(codec.assemble([restamped,...frames.slice(1)]),throwsCode("fileChecksum"));
});

function pixelCanvas() {
  const canvas={width:0,height:0,data:null};
  canvas.getContext=type=>{
    assert.equal(type,"2d");
    canvas.data=new Uint8ClampedArray(canvas.width*canvas.height*4);
    return {
      fillStyle:"#000",
      fillRect(x,y,w,h) {
        const shade=this.fillStyle==="#fff"?255:0;
        for(let row=y;row<y+h;row++) for(let col=x;col<x+w;col++){
          const p=(row*canvas.width+col)*4;
          canvas.data[p]=canvas.data[p+1]=canvas.data[p+2]=shade;canvas.data[p+3]=255;
        }
      }
    };
  };
  return canvas;
}

test("actual QR pixels roundtrip independently at all supported chunk sizes", async () => {
  const vendor=path.resolve(__dirname,process.env.GRABBY_VENDOR_DIR||"vendor");
  globalThis.qrcode=require(path.join(vendor,"qr-generator.js"));
  globalThis.jsQR=require(path.join(vendor,"jsQR.js"));
  const bytes=getBytes(1000);
  for(const chunkBytes of chunkSizes) {
    const frames=await codec.encodeFile({name:"fixture.bin",bytes},{chunkBytes});
    const scanned=frames.map(frame=>{
      const canvas=pixelCanvas();
      codec.draw(canvas,frame);
      assert.equal(canvas.width,canvas.height);
      assert.ok(canvas.width*canvas.height<=maxImagePixels);
      assert.deepEqual([...canvas.data.subarray(0,4)],[255,255,255,255]);
      return codec.scan(canvas);
    });
    assert.deepEqual(scanned,frames);
    assert.deepEqual((await codec.assemble(scanned)).bytes,bytes);
  }
  assert.equal(codec.scan({data:new Uint8ClampedArray(),width:10000,height:10000}),null);
});
