// ZIP mínim per intercanviar còpies amb l'app: escriu sense comprimir i llegeix sense comprimir o amb deflate.

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** files = [{ name, text }]. Retorna un Blob. */
export function zip(files) {
  const enc = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [], central = [];
  let offset = 0, centralSize = 0;
  for (const f of files) {
    const name = enc.encode(f.name), body = enc.encode(f.text);
    // Camps que comparteixen la capçalera local i la del directori central.
    const common = new DataView(new ArrayBuffer(26));
    common.setUint16(0, 20, true); common.setUint16(2, 0x0800, true);
    common.setUint16(6, time, true); common.setUint16(8, date, true);
    common.setUint32(10, crc32(body), true);
    common.setUint32(14, body.length, true); common.setUint32(18, body.length, true);
    common.setUint16(22, name.length, true);
    parts.push(Uint8Array.of(0x50, 0x4b, 3, 4), common, name, body);

    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, offset, true);
    central.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), common, tail, name);
    offset += 30 + name.length + body.length;
    centralSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: "application/zip" });
}

/** Llegeix un ZIP i retorna [{ name, text }]. Llança un Error si no és vàlid. */
export async function unzip(buffer) {
  const v = new DataView(buffer);
  let e = buffer.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("No és un ZIP vàlid");
  const out = [];
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("El ZIP està malmès");
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nameLen = v.getUint16(p + 28, true);
    const local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, p + 46, nameLen));
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    let stream = new Blob([new Uint8Array(buffer, start, size)]).stream();
    if (method === 8) stream = stream.pipeThrough(new DecompressionStream("deflate-raw"));
    else if (method !== 0) throw new Error("El ZIP fa servir una compressió desconeguda");
    out.push({ name, text: await new Response(stream).text() });
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
