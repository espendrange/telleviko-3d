// shared helpers for the site builder
const fs=require('fs'),zlib=require('zlib');const {utm,tiff}=require('./geo.cjs');const {decode}=require('./pngdec.cjs');
const C=require('./cache/centre.json');
exports.C=C;exports.utm=utm;exports.decode=decode;
// a Kartverket raster around the address: at(e,n) with e,n metres east/north of the address point, bilinear
exports.grid=(file,half,res)=>{const t=tiff(fs.readFileSync(__dirname+'/cache/'+file));const W=t.W,H=t.H,d=t.data;
 return {half,res,at(e,n){const fx=(e+half)/res-.5,fy=(half-n)/res-.5;let x=Math.floor(fx),y=Math.floor(fy);if(x<0||y<0||x>=W-1||y>=H-1)return NaN;const a=fx-x,b=fy-y;
  return (d[y*W+x]*(1-a)+d[y*W+x+1]*a)*(1-b)+(d[(y+1)*W+x]*(1-a)+d[(y+1)*W+x+1]*a)*b;}};};
exports.inPoly=([x,z],P)=>{let s=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[a,b]=P[i],[c,d]=P[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)s=!s;}return s;};
exports.area=P=>{let a=0;for(let i=0;i<P.length;i++){const[x0,z0]=P[i],[x1,z1]=P[(i+1)%P.length];a+=x0*z1-x1*z0;}return a/2;};
const crc=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}return b=>{let c=~0;for(const x of b)c=t[(c^x)&255]^(c>>>8);return (~c)>>>0;};})();
// 8-bit grey PNG
exports.grayPng=(W,H,px)=>{const raw=Buffer.alloc((W+1)*H);for(let y=0;y<H;y++){raw[y*(W+1)]=0;px.copy(raw,y*(W+1)+1,y*W,(y+1)*W);}
 const ch=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c]);};
 const ih=Buffer.alloc(13);ih.writeUInt32BE(W,0);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=0;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw,{level:9})),ch('IEND',Buffer.alloc(0))]);};
