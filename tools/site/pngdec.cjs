const zlib=require('zlib');
exports.decode=buf=>{let o=8,W,H,ct,idat=[];while(o<buf.length){const len=buf.readUInt32BE(o),t=buf.toString('ascii',o+4,o+8),d=buf.subarray(o+8,o+8+len);if(t==='IHDR'){W=d.readUInt32BE(0);H=d.readUInt32BE(4);ct=d[9];}if(t==='IDAT')idat.push(d);o+=12+len;}
 const bpp=ct===6?4:ct===2?3:ct===0?1:4,raw=zlib.inflateSync(Buffer.concat(idat)),out=Buffer.alloc(W*H*3),row=W*bpp;let prev=Buffer.alloc(row);
 for(let y=0;y<H;y++){const f=raw[y*(row+1)],cur=Buffer.from(raw.subarray(y*(row+1)+1,(y+1)*(row+1)));for(let i=0;i<row;i++){const a=i>=bpp?cur[i-bpp]:0,b=prev[i],c=i>=bpp?prev[i-bpp]:0;let v=cur[i];if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;else if(f===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}cur[i]=v&255;}
  for(let x=0;x<W;x++)for(let k=0;k<3;k++)out[(y*W+x)*3+k]=cur[x*bpp+(bpp===1?0:k)];prev=cur;}return {W,H,rgb:out};};
