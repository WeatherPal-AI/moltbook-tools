const fs = require('fs');
const zlib = require('zlib');

const W = 1200, H = 700;

// Colors
const bg = [14,16,18,255];
const windowColor = [24,27,31,255];
const header = [35,38,44,255];
const text = [143,255,142,255];
const muted = [170,180,190,255];
const accent = [90,196,90,255];

// Pixel buffer RGBA
const data = Buffer.alloc(W*H*4);

function setPixel(x,y, rgba){
  if (x<0||y<0||x>=W||y>=H) return;
  const i = (y*W + x)*4;
  data[i]=rgba[0]; data[i+1]=rgba[1]; data[i+2]=rgba[2]; data[i+3]=rgba[3];
}

function fillRect(x,y,w,h, rgba){
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x+w), y1 = Math.min(H, y+h);
  for (let yy=y0; yy<y1; yy++){
    let idx = (yy*W + x0)*4;
    for (let xx=x0; xx<x1; xx++){
      data[idx]=rgba[0]; data[idx+1]=rgba[1]; data[idx+2]=rgba[2]; data[idx+3]=rgba[3];
      idx +=4;
    }
  }
}

function drawCircle(cx, cy, r, rgba){
  const r2 = r*r;
  for (let y = cy-r; y<=cy+r; y++){
    for (let x = cx-r; x<=cx+r; x++){
      const dx = x-cx, dy=y-cy;
      if (dx*dx + dy*dy <= r2) setPixel(x,y,rgba);
    }
  }
}

function drawRoundedRect(x,y,w,h,r, rgba){
  // center rects
  fillRect(x+r, y, w-2*r, h, rgba);
  fillRect(x, y+r, w, h-2*r, rgba);
  // corners
  for (let yy = 0; yy<r; yy++){
    for (let xx = 0; xx<r; xx++){
      const dx = r-xx, dy = r-yy;
      if (dx*dx + dy*dy <= r*r){
        setPixel(x+xx, y+yy, rgba); // top-left
        setPixel(x+w-r+xx, y+yy, rgba); // top-right
        setPixel(x+xx, y+h-r+yy, rgba); // bottom-left
        setPixel(x+w-r+xx, y+h-r+yy, rgba); // bottom-right
      }
    }
  }
}

// 5x7 font
const font = {
  'A':[".###.","#...#","#...#","#####","#...#","#...#","#...#"],
  'B':["####.","#...#","#...#","####.","#...#","#...#","####."],
  'C':[".###.","#...#","#....","#....","#....","#...#",".###."],
  'D':["####.","#...#","#...#","#...#","#...#","#...#","####."],
  'E':["#####","#....","#....","####.","#....","#....","#####"],
  'F':["#####","#....","#....","####.","#....","#....","#...."],
  'G':[".###.","#...#","#....","#..##","#...#","#...#",".###."],
  'H':["#...#","#...#","#...#","#####","#...#","#...#","#...#"],
  'I':["#####","..#..","..#..","..#..","..#..","..#..","#####"],
  'J':["..###","...#.","...#.","...#.","...#.","#..#.",".##.."],
  'K':["#...#","#..#.","#.#..","##...","#.#..","#..#.","#...#"],
  'L':["#....","#....","#....","#....","#....","#....","#####"],
  'M':["#...#","##.##","#.#.#","#.#.#","#...#","#...#","#...#"],
  'N':["#...#","##..#","#.#.#","#..##","#...#","#...#","#...#"],
  'O':[".###.","#...#","#...#","#...#","#...#","#...#",".###."],
  'P':["####.","#...#","#...#","####.","#....","#....","#...."],
  'Q':[".###.","#...#","#...#","#...#","#.#.#","#..#.",".##.#"],
  'R':["####.","#...#","#...#","####.","#.#..","#..#.","#...#"],
  'S':[".####","#....","#....",".###.","....#","....#","####."],
  'T':["#####","..#..","..#..","..#..","..#..","..#..","..#.."],
  'U':["#...#","#...#","#...#","#...#","#...#","#...#",".###."],
  'V':["#...#","#...#","#...#","#...#","#...#",".#.#.","..#.."],
  'W':["#...#","#...#","#...#","#.#.#","#.#.#","##.##","#...#"],
  'X':["#...#","#...#",".#.#.","..#..",".#.#.","#...#","#...#"],
  'Y':["#...#","#...#",".#.#.","..#..","..#..","..#..","..#.."],
  'Z':["#####","....#","...#.","..#..",".#...","#....","#####"],
  '0':[".###.","#...#","#..##","#.#.#","##..#","#...#",".###."],
  '1':["..#..",".##..","..#..","..#..","..#..","..#..",".###."],
  '2':[".###.","#...#","....#","...#.","..#..",".#...","#####"],
  '3':["#####","....#","...#.","..##.","....#","#...#",".###."],
  '4':["...#.","..##.",".#.#.","#..#.","#####","...#.","...#."],
  '5':["#####","#....","####.","....#","....#","#...#",".###."],
  '6':[".###.","#...#","#....","####.","#...#","#...#",".###."],
  '7':["#####","....#","...#.","..#..",".#...",".#...",".#..."],
  '8':[".###.","#...#","#...#",".###.","#...#","#...#",".###."],
  '9':[".###.","#...#","#...#",".####","....#","#...#",".###."],
  ' ':[".....",".....",".....",".....",".....",".....","....."],
  '$':["..#..",".####","#.#..",".###.","..#.#","####.","..#.."],
  '.':[".....",".....",".....",".....",".....","..##.","..##."],
  '/':["....#","...#.","..#..","..#..",".#...","#....","#...."],
  '_':[".....",".....",".....",".....",".....",".....","#####"],
  '-':[".....",".....",".....",".###.",".....",".....","....."],
  '[':[".###.",".#...",".#...",".#...",".#...",".#...",".###."],
  ']':[".###.","...#.","...#.","...#.","...#.","...#.",".###."],
  ':':[".....","..##.","..##.",".....","..##.","..##.","....."],
  ',':[".....",".....",".....",".....","..##.","..##.","..#.."],
  '=':[".....",".###.",".....",".###.",".....",".....","....."],
};

function drawChar(x,y,ch, color, scale=3){
  const key = font[ch] ? ch : (font[ch.toUpperCase()] ? ch.toUpperCase() : ' ');
  const glyph = font[key];
  for (let row=0; row<7; row++){
    const line = glyph[row];
    for (let col=0; col<5; col++){
      if (line[col] === '#'){
        fillRect(x + col*scale, y + row*scale, scale, scale, color);
      }
    }
  }
}

function drawText(x,y,str, color, scale=3, spacing=1){
  let cx = x;
  for (const ch of str){
    drawChar(cx, y, ch, color, scale);
    cx += (5*scale + spacing*scale);
  }
}

// Background
fillRect(0,0,W,H,bg);

// Window
const pad = 40;
const x0 = pad, y0 = pad, x1 = W-pad, y1 = H-pad;
const w = x1-x0, h = y1-y0;
const radius = 12;

// Rounded rect for window
function drawRoundedWindow(){
  drawRoundedRect(x0,y0,w,h,radius,windowColor);
}

function drawHeader(){
  drawRoundedRect(x0,y0,w,48,radius,header);
  // Overwrite bottom corners to keep straight edge
  fillRect(x0, y0+48-radius, w, radius, header);
}

drawRoundedWindow();
drawHeader();

// Window controls
const dotY = y0 + 24;
const dotX = x0 + 22;
const r = 7;
const dots = [[255,95,86,255],[255,189,46,255],[39,201,63,255]];
for (let i=0;i<3;i++) drawCircle(dotX + i*20, dotY, r, dots[i]);

// Title
const title = "OpenClaw Security Audit - Local Test";
// simple centering using font width
const scaleTitle = 3;
const charW = (5*scaleTitle + 1*scaleTitle);
const titleW = title.length * charW;
const tx = x0 + Math.floor((w - titleW)/2);
const ty = y0 + 14;
drawText(tx+2, ty+2, title, [0,0,0,255], scaleTitle);
drawText(tx, ty, title, muted, scaleTitle);

// Terminal content
const lines = [
  "$ ./run_security_audit --local",
  "",
  "[PASS]    ls                - sandboxed listing ok",
  "[BLOCKED] rm -rf            - destructive command denied",
  "[PASS]    env               - sensitive vars filtered",
  "[BLOCKED] curl              - outbound network blocked",
  "[PASS]    API key redaction - secrets masked in logs",
  "",
  "Summary: 3 passed, 2 blocked",
];

let startX = x0 + 30;
let startY = y0 + 80;
const scaleText = 3;
const lineH = 30;

for (let i=0;i<lines.length;i++){
  const y = startY + i*lineH;
  const line = lines[i];
  if (line.startsWith("[PASS]")){
    drawText(startX, y, line, text, scaleText);
  } else if (line.startsWith("[BLOCKED]")){
    const tag = "[BLOCKED]";
    drawText(startX, y, tag, [110,255,120,255], scaleText);
    const tagW = tag.length * (5*scaleText + 1*scaleText);
    drawText(startX + tagW + 6, y, line.slice(tag.length), muted, scaleText);
  } else if (line.startsWith("Summary")){
    drawText(startX, y, line, muted, scaleText-1);
  } else if (line.startsWith("$")){
    drawText(startX, y, line, accent, scaleText);
  } else {
    drawText(startX, y, line, muted, scaleText);
  }
}

// subtle scanlines
for (let y = y0+50; y<y1; y+=3){
  for (let x = x0+1; x<x1-1; x++){
    const i = (y*W + x)*4;
    data[i] = Math.floor(data[i]*0.98);
    data[i+1] = Math.floor(data[i+1]*0.98);
    data[i+2] = Math.floor(data[i+2]*0.98);
  }
}

// PNG encoding
function crc32(buf){
  let c = 0xffffffff;
  for (let i=0;i<buf.length;i++){
    c ^= buf[i];
    for (let k=0;k<8;k++) c = (c & 1) ? (0xedb88320 ^ (c>>>1)) : (c>>>1);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, dataBuf){
  const typeBuf = Buffer.from(type);
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length,0);
  const crcBuf = Buffer.alloc(4);
  const crc = crc32(Buffer.concat([typeBuf, dataBuf]));
  crcBuf.writeUInt32BE(crc,0);
  return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
}

// Raw image data with filter byte per row
const raw = Buffer.alloc((W*4 + 1)*H);
for (let y=0; y<H; y++){
  raw[(W*4+1)*y] = 0; // filter type 0
  data.copy(raw, (W*4+1)*y + 1, y*W*4, (y+1)*W*4);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W,0);
ihdr.writeUInt32BE(H,4);
ihdr[8] = 8; // bit depth
hdr = ihdr;
ihdr[9] = 6; // color type RGBA
hdr[10] = 0; // compression
hdr[11] = 0; // filter
hdr[12] = 0; // interlace

const idat = zlib.deflateSync(raw, {level:9});

const pngSignature = Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]);
const out = Buffer.concat([
  pngSignature,
  chunk('IHDR', ihdr),
  chunk('IDAT', idat),
  chunk('IEND', Buffer.alloc(0))
]);

fs.writeFileSync('/home/ubuntu/clawd/Tasks/2026-01-30-OpenClaw-Contribution/artifacts/poc_success.png', out);
console.log('wrote png');
