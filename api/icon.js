
const zlib = require('zlib');
const T = (() => {
  const t = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc = b => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};

module.exports = (req, res) => {
  const s = req.query && req.query.s === '192' ? 192 : 512;
  const stride = s * 3 + 1;
  const raw = Buffer.alloc(stride * s);
  const c = s / 2, r = s * 0.3;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const o = y * stride + 1 + x * 3;
      const inside = Math.abs(x - c) + Math.abs(y - c) < r;
      raw[o] = inside ? 255 : 124; raw[o + 1] = inside ? 255 : 58; raw[o + 2] = inside ? 255 : 237;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(s, 0); ihdr.writeUInt32BE(s, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))
  ]);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.status(200).send(png);
};
