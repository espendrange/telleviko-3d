// WGS84/ETRS89 -> UTM zone 33N (EPSG:25833), Krüger series
exports.utm=(lat,lon,zone=33)=>{const a=6378137,f=1/298.257222101,k0=.9996,e2=f*(2-f),n=f/(2-f),A=a/(1+n)*(1+n*n/4+n**4/64);
 const al=[n/2-2*n*n/3+5*n**3/16, 13*n*n/48-3*n**3/5, 61*n**3/240];
 const p=lat*Math.PI/180,l=(lon-(zone*6-183))*Math.PI/180,e=Math.sqrt(e2);
 const t=Math.sinh(Math.atanh(Math.sin(p))-e*Math.atanh(e*Math.sin(p))),xi=Math.atan2(t,Math.cos(l)),eta=Math.atanh(Math.sin(l)/Math.sqrt(1+t*t));
 let E=eta,N=xi;for(let j=1;j<=3;j++){E+=al[j-1]*Math.cos(2*j*xi)*Math.sinh(2*j*eta);N+=al[j-1]*Math.sin(2*j*xi)*Math.cosh(2*j*eta);}
 return [500000+k0*A*E,k0*A*N];};
// minimal TIFF reader: one float32 band, strips or tiles, no compression / LZW / deflate
const zlib=require('zlib');
function lzw(src){const out=[];let dict,next,width,prev=null;const reset=()=>{dict=[];for(let i=0;i<256;i++)dict[i]=[i];next=258;width=9;};reset();let bit=0;
 const read=()=>{let v=0;for(let i=0;i<width;i++){const b=src[(bit>>3)]>>(7-(bit&7))&1;v=(v<<1)|b;bit++;}return v;};
 while(bit+width<=src.length*8){const c=read();if(c===257)break;if(c===256){reset();prev=null;continue;}let ent;if(c<next&&dict[c])ent=dict[c];else ent=prev.concat([prev[0]]);for(const x of ent)out.push(x);if(prev){dict[next++]=prev.concat([ent[0]]);}prev=ent;if(next+1>=(1<<width)&&width<12)width++;}
 return Buffer.from(out);}
exports.tiff=buf=>{const le=buf.toString('ascii',0,2)==='II',u16=o=>le?buf.readUInt16LE(o):buf.readUInt16BE(o),u32=o=>le?buf.readUInt32LE(o):buf.readUInt32BE(o);
 let ifd=u32(4);const n=u16(ifd),T={};for(let i=0;i<n;i++){const o=ifd+2+i*12,tag=u16(o),type=u16(o+2),cnt=u32(o+4);const sz=[0,1,1,2,4,8,1,1,2,4,8,4,8][type]*cnt;const vo=sz<=4?o+8:u32(o+8);const vals=[];for(let k=0;k<cnt;k++){const p=vo+k*[0,1,1,2,4,8,1,1,2,4,8,4,8][type];vals.push(type===3?u16(p):type===4?u32(p):type===12?(le?buf.readDoubleLE(p):buf.readDoubleBE(p)):type===11?(le?buf.readFloatLE(p):buf.readFloatBE(p)):type===2?buf[p]:u32(p));}T[tag]=vals;}
 const W=T[256][0],H=T[257][0],comp=(T[259]||[1])[0],bps=T[258][0],fmt=(T[339]||[1])[0],pred=(T[317]||[1])[0];
 const out=new Float32Array(W*H);const dec=b=>comp===1?b:comp===5?lzw(b):comp===8||comp===32946?zlib.inflateSync(b):(()=>{throw Error('comp '+comp)})();
 const rd=(b,i)=>bps===32?(fmt===3?(le?b.readFloatLE(i*4):b.readFloatBE(i*4)):b.readInt32LE(i*4)):bps===16?b.readInt16LE(i*2):b[i];
 const place=(b,x0,y0,tw,th)=>{if(pred===3){/*float predictor*/const bpp=bps/8,row=tw*bpp,o=Buffer.alloc(b.length);for(let y=0;y<th;y++){const r=b.subarray(y*row,(y+1)*row);for(let i=1;i<row;i++)r[i]=(r[i]+r[i-1])&255;for(let x=0;x<tw;x++)for(let k=0;k<bpp;k++)o[y*row+x*bpp+(le?bpp-1-k:k)]=r[k*tw+x];}b=o;}
  for(let y=0;y<th;y++)for(let x=0;x<tw;x++){const X=x0+x,Y=y0+y;if(X<W&&Y<H&&(y*tw+x)*bps/8<b.length)out[Y*W+X]=rd(b,y*tw+x);}};
 if(T[322]){const tw=T[322][0],th=T[323][0],offs=T[324],cnts=T[325],ac=Math.ceil(W/tw);offs.forEach((o,i)=>place(dec(buf.subarray(o,o+cnts[i])),(i%ac)*tw,Math.floor(i/ac)*th,tw,th));}
 else{const rps=(T[278]||[H])[0];T[273].forEach((o,i)=>place(dec(buf.subarray(o,o+T[279][i])),0,i*rps,W,Math.min(rps,H-i*rps)));}
 return {W,H,data:out,nodata:T[42113]};};
