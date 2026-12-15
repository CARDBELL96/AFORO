import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({length:256}, (_, value) => {
  for (let bit=0; bit<8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

function chunk(type: string, data: Buffer) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(data.length);
  header.write(type,4,'ascii');
  let crc = 0xffffffff;
  for (const value of header.subarray(4)) crc = crcTable[(crc ^ value) & 255]! ^ (crc >>> 8);
  for (const value of data) crc = crcTable[(crc ^ value) & 255]! ^ (crc >>> 8);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([header,data,checksum]);
}

const palette = [
  [247,100,65], [194,233,91], [244,119,171], [116,169,255],
  [252,203,127], [95,215,186], [171,144,240], [236,224,199],
];

// Ilustración generativa original. El identificador determina la composición y la categoría, la familia gráfica.
export function nationalPoster(id: string, family: number) {
  const seed = createHash('sha256').update(id).digest();
  const color = palette[seed[0]! % palette.length]!;
  const ink = palette[(seed[0]!+3) % palette.length]!;
  const width=640, height=416, stride=1+width*3;
  const header=Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height,4);
  header[8]=8;
  header[9]=2;
  const pixels=Buffer.alloc(height*stride);
  const angle=seed[1]!/55, sine=Math.sin(angle), cosine=Math.cos(angle);
  for (let row=0; row<height; row++) {
    for (let col=0; col<width; col++) {
      const x=col/height-.4-seed[2]!/410, y=row/height-.23-seed[3]!/480;
      const u=x*cosine-y*sine, v=x*sine+y*cosine, radius=Math.hypot(u,v);
      const wave=Math.sin(u*(13+seed[4]!%15)+Math.sin(v*9)*2);
      const radial=Math.sin(radius*(32+seed[5]!%34)+Math.atan2(v,u)*(2+seed[6]!%6));
      const lattice=Math.cos(u*24)*Math.sin(v*26);
      const motif=[wave,radial,lattice,wave*radial,radial*lattice,wave*lattice,
        Math.cos((Math.abs(u)+Math.abs(v))*30),Math.sin((u*u-v*v)*53),Math.cos(v*30+u*u*21)][family]!;
      const field=radius < .38+seed[7]!/870 && motif > -.2;
      const highlight=field && motif>.59;
      const grain=(col*97 ^ row*79 ^ seed[8]!) & 7;
      const index=row*stride+1+col*3;
      for (let channel=0; channel<3; channel++) {
        const shade=highlight ? ink[channel]! : field ? color[channel]! : 12+color[channel]!*.13*(1-Math.min(radius,1));
        pixels[index+channel]=Math.min(255,shade+grain);
      }
    }
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}
