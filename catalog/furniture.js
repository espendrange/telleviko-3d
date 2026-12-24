// The furniture catalogue. Each entry: name, group, default size w x d (m), height h, default colour, and
// build(group, w, d, item) that adds meshes standing on y = 0 with the front facing +z (rot 90 faces west).
// Flags: round (round footprint), pass (you can walk through it: chairs, lamps), flat (rugs, art, pendants).
// light: {y, lm, k, kind, angle} makes it a lamp: lumens and colour temperature of the bulb it comes with (each
// placed lamp can change them), at height y; kind 'spot' with a full cone angle in degrees, else it shines all round.
// ceil: hangs from the ceiling. It is built against ctx.H and moved to the ceiling of the room it is in; light.y
// is then measured from that ceiling.
import { PHOTOS } from './photos.js';
import * as THREE from '../engine/three.js';
import { mat, lin, shade, canvasTex, OAK, BLACK, WHITE, STEEL } from '../engine/materials.js';
import { add, box, cyl, legs4, tube, prism } from '../engine/geometry.js';
import { lampMat } from '../engine/lights.js';
import { rng } from '../engine/util.js';

// the ceiling height of the flat being furnished, for things that hang
export const ctx = { H: 2.4 };
// abstract black brush strokes on white, like the prints in the hall; the item id seeds each one
const artCache={};
let robeTex=null;
function artTex(id,style){ const key=id+(style||''); return artCache[key]||(artCache[key]=canvasTex(256,340,(c,w,h)=>{ let sd=0; for(const ch of String(id)) sd=sd*31+ch.charCodeAt(0)|0; const R=rng(sd);
  c.fillStyle='#f4f2ee'; c.fillRect(0,0,w,h); c.lineCap='round';
  if(style==='botanical'){ c.fillStyle='#f1ece2'; c.fillRect(0,0,w,h); c.strokeStyle='#4f5d45'; c.fillStyle='#5f6f50'; c.lineWidth=3;
    const x0=w*(.35+R()*.3); c.beginPath(); c.moveTo(x0,h*.92); c.quadraticCurveTo(x0+(R()-.5)*60,h*.5,x0+(R()-.5)*30,h*.12); c.stroke();
    for(let i=0;i<9;i++){ const t=.18+i*.08, y=h*(.92-t*.85), s=i%2?1:-1, L=40+R()*30; c.save(); c.translate(x0+(R()-.5)*8,y); c.rotate(s*(.6+R()*.4)); c.beginPath(); c.ellipse(s*L/2,0,L/2,L/6,0,0,7); c.fill(); c.restore(); } return; }
  if(style==='arch'){ const cols=['#c9774f','#e0b98a','#7d8a6a','#d9a59a','#3f4b55']; c.fillStyle='#efe8dc'; c.fillRect(0,0,w,h);
    c.fillStyle=cols[(R()*5)|0]; c.beginPath(); c.arc(w*.42,h*.55,w*.3,Math.PI,0); c.lineTo(w*.72,h*.85); c.lineTo(w*.12,h*.85); c.fill();
    c.fillStyle=cols[(R()*5)|0]; c.beginPath(); c.arc(w*(.6+R()*.2),h*.3,w*.12,0,7); c.fill();
    c.fillStyle=cols[(R()*5)|0]; c.fillRect(w*.18,h*.86,w*.64,h*.04); return; }
  if(style==='fjord'){ c.filter='blur(1.5px)'; const g=c.createLinearGradient(0,0,0,h); g.addColorStop(0,'#d9d6cf'); g.addColorStop(.45,'#efece4'); g.addColorStop(.55,'#b9b2a2'); g.addColorStop(1,'#8c8778'); c.fillStyle=g; c.fillRect(0,0,w,h);
    for(let i=0;i<40;i++){ c.fillStyle=`rgba(${60+R()*40|0},${50+R()*30|0},${30+R()*20|0},${.15+R()*.3})`; const x=R()*w, y=h*(.5+(R()-.5)*.06); c.fillRect(x,y,8+R()*60,2+R()*7); }
    c.fillStyle='rgba(120,95,45,.55)'; for(let x=0;x<w;x+=3){ c.fillRect(x,h*.5-2-Math.abs(Math.sin(x*.03))*6*R(),3,4+R()*5); }
    for(let i=0;i<14;i++){ c.fillStyle=`rgba(255,255,255,${R()*.08})`; c.fillRect(0,R()*h,w,4+R()*14); } c.filter='none'; return; }
  if(style==='water'){ for(let i=0;i<14;i++){ const g=c.createRadialGradient(0,0,0,0,0,1), x=w*(.15+R()*.7), y=h*(.15+R()*.7), r=25+R()*60;
    const col=[[120,160,190],[200,150,140],[150,180,140],[220,190,130],[170,150,190]][(R()*5)|0]; g.addColorStop(0,`rgba(${col},.35)`); g.addColorStop(1,`rgba(${col},0)`);
    c.save(); c.translate(x,y); c.scale(r,r*(.6+R()*.8)); c.fillStyle=g; c.beginPath(); c.arc(0,0,1,0,7); c.fill(); c.restore(); } return; }
  for(let i=0;i<3;i++){ c.strokeStyle=i?`rgba(30,30,30,${.5+R()*.4})`:'#1d1d1d'; c.lineWidth=12+R()*26; c.beginPath(); c.moveTo(R()*w,R()*h);
    c.bezierCurveTo(R()*w,R()*h,R()*w,R()*h,R()*w,R()*h); c.stroke(); } })); }
let pleatT=null;
function pleatTex(){ return pleatT||(pleatT=canvasTex(16,256,(c,w,h)=>{ for(let y=0;y<h;y+=4){ c.fillStyle='#ffffff'; c.fillRect(0,y,w,2); c.fillStyle='#e4e3de'; c.fillRect(0,y+2,w,2); } })); }
// the forest wallpaper in the kids' room: pale sky, misty hills, pines and one big tree
let muralT=null;
function muralTex(){ if(muralT) return muralT; muralT=canvasTex(2048,1408,(c,w,h)=>{ const R=rng(7);
  const sky=c.createLinearGradient(0,0,0,h); sky.addColorStop(0,'#f2efe2'); sky.addColorStop(1,'#e6e8d6'); c.fillStyle=sky; c.fillRect(0,0,w,h);
  const hill=(y,amp,col)=>{ c.fillStyle=col; c.beginPath(); c.moveTo(0,h); for(let x=0;x<=w;x+=32) c.lineTo(x,y+Math.sin(x*.004+y)*amp+Math.sin(x*.011)*amp*.4); c.lineTo(w,h); c.fill(); };
  const pine=(x,y,s,col)=>{ c.fillStyle='#7b6a55'; c.fillRect(x-s*.04,y-s*.2,s*.08,s*.2); c.fillStyle=col; for(let k=0;k<4;k++){ const yy=y-s*.15-k*s*.22, ww=s*(.42-k*.08); c.beginPath(); c.moveTo(x-ww,yy); c.lineTo(x+ww,yy); c.lineTo(x,yy-s*.38); c.fill(); } };
  hill(h*.62,40,'#dfe3cc'); for(let i=0;i<14;i++) pine(R()*w,h*.66+R()*40,120+R()*90,`rgba(${150+R()*30|0},${175+R()*20|0},${140+R()*20|0},.7)`);
  hill(h*.74,30,'#cdd6b4'); for(let i=0;i<9;i++) pine(R()*w,h*.8+R()*30,200+R()*160,['#8fa77d','#7e9a6f','#a3b58c'][i%3]);
  hill(h*.88,20,'#b9c79e');
  c.strokeStyle='#8a7560'; c.lineCap='round'; const br=(x,y,a,L,wd,d)=>{ if(d>6||L<14) return; const x2=x+Math.cos(a)*L, y2=y-Math.sin(a)*L; c.lineWidth=wd; c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); c.stroke();
    if(d>2){ c.fillStyle=['#7f9c6c','#9bb383','#6d8b5d'][d%3]; c.beginPath(); c.ellipse(x2,y2,L*.45,L*.3,a,0,7); c.fill(); }
    br(x2,y2,a+.35+R()*.3,L*.72,wd*.7,d+1); br(x2,y2,a-.35-R()*.3,L*.72,wd*.7,d+1); };
  br(w*.78,h,Math.PI/2,h*.32,40,0);
  for(let i=0;i<30;i++){ c.fillStyle=`rgba(255,255,255,${.25+R()*.3})`; c.beginPath(); c.ellipse(R()*w,R()*h*.45,60+R()*120,14+R()*20,0,0,7); c.fill(); }
    c.fillStyle='rgba(248,247,240,.42)'; c.fillRect(0,0,w,h); });   // a wash: the print is soft watercolour
  muralT.wrapS=THREE.RepeatWrapping; return muralT; }

function sofaB(g,w,d,c,arms=true){
  legs4(g,w-.1,d-.1,.08,'#3a3530',.02,.05);
  box(g,w,.3,d,c,0,.08,0); box(g,w,.44,.22,c,0,.38,-d/2+.11);
  if(arms) for(const s of[-1,1]) box(g,.17,.22,d,c,s*(w/2-.085),.38,0);
  const iw=w-(arms?.34:0), n=Math.max(1,Math.round(iw/.75)), cw=iw/n;
  for(let i=0;i<n;i++){ box(g,cw-.02,.1,d-.3,shade(c,.05),-iw/2+cw*(i+.5),.38,.08); box(g,cw-.04,.36,.14,shade(c,.04),-iw/2+cw*(i+.5),.46,-d/2+.29).rotation.x=-.12; }
}
function chairB(g,c,leg=OAK){ for(const sx of[-1,1])for(const sz of[-1,1]) box(g,.03,.45,.03,leg,sx*.18,0,sz*.18); box(g,.44,.04,.42,c,0,.45,0); box(g,.42,.36,.04,c,0,.52,-.2); box(g,.03,.5,.03,leg,-.18,.45,-.2); box(g,.03,.5,.03,leg,.18,.45,-.2); }
function bedB(g,w,d,c){
  // a continental bed: fabric-covered base in white, the colour is the upholstered headboard
  box(g,w,.28,d,'#ecebe6',0,.04,.02); legs4(g,w-.1,d-.1,.06,'#3a3530');
  box(g,w-.04,.22,d-.12,'#f6f5f1',0,.3,.05);
  box(g,w-.02,.15,d*.7,'#e4e1d9',0,.5,d*.15);   // a thick duvet: the scan's bed top stands higher than a flat one box(g,w+.02,.24,.05,'#e4e1d9',0,.3,d*.5-.0);
  const np=w>1.2?2:1, pw=(w-.2)/np; for(let i=0;i<np;i++) box(g,pw-.06,.13,.38,'#fbfaf7',-w/2+.1+pw*(i+.5),.52,-d/2+.36);
  box(g,w+.04,.9,.09,c,0,.15,-d/2-.02);
}
function shelfB(g,w,d,h,c){ for(const s of[-1,1]) box(g,.025,h,d,c,s*(w/2-.0125),0,0); box(g,w,.02,.02,c,0,0,-d/2+.01);
  const n=Math.max(2,Math.round(h/.36)); const BK=['#8b3a3a','#2f4f6f','#d9c9a3','#4f6b4a','#c27a3a','#1f1f1f','#e8e2d0','#6b5a8a'];
  for(let i=0;i<=n;i++){ const y=i*(h-.02)/n; box(g,w-.05,.02,d,c,0,y,0);
    if(i<n){ let x=-w/2+.05, k=i*7; while(x<w/2-.12){ const bw=.025+((k*37)%5)*.008, bh=.2+((k*13)%4)*.03; if((k*11)%9<6) box(g,bw,bh,d*.75,BK[k%BK.length],x+bw/2,y+.02,.02); x+=bw+.004; k++; if((k*7)%23===0) x+=.12; } } } }
export const CAT={
  sofa:{name:'Sofa',grp:'Living',w:2.2,d:.92,h:.82,col:'#c9c7c1',build(g,w,d,it){ sofaB(g,w,d,it.color); }},
  corner:{name:'Corner sofa',grp:'Living',w:2.8,d:1.65,h:.82,col:'#c9c7c1',build(){}},
  armchair:{name:'Armchair',grp:'Living',w:.8,d:.84,h:.8,col:'#d6cab3',build(g,w,d,it){ const c=it.color; legs4(g,w-.1,d-.1,.12,OAK,.04,.035);
    box(g,w,.28,d,c,0,.12,0); box(g,w,.42,.16,c,0,.4,-d/2+.08); for(const s of[-1,1]) box(g,.13,.2,d-.12,c,s*(w/2-.065),.4,.06); box(g,w-.28,.09,d-.26,shade(c,.05),0,.4,.06); }},
  coffee:{name:'Coffee table',grp:'Living',w:1.1,d:.6,h:.4,col:'#c9a57a',build(g,w,d,it){ box(g,w,.035,d,it.color,0,.365,0); legs4(g,w,d,.365,BLACK,.06,.03); box(g,w-.12,.02,d-.12,it.color,0,.12,0); }},
  coffeeround:{name:'Round coffee table',grp:'Living',w:.8,d:.8,h:.4,round:true,col:'#d8bc94',build(g,w,d,it){ cyl(g,w/2,w/2,.035,it.color,0,.365,0,40);
    for(let i=0;i<4;i++){ const a=Math.PI/4+i*Math.PI/2, rc=w/2-.1, l=cyl(g,.018,.013,.37,shade(it.color,-.05),Math.cos(a)*rc,0,Math.sin(a)*rc,12); l.quaternion.setFromAxisAngle(new THREE.Vector3(-Math.sin(a),0,Math.cos(a)),.14); } }},   // four splayed legs
  sidetable:{name:'Side table',grp:'Living',w:.45,d:.45,h:.52,round:true,col:'#262626',build(g,w,d,it){ cyl(g,w/2,w/2,.025,it.color,0,.5,0,32); cyl(g,.018,.018,.5,it.color,0,0,0,10); cyl(g,.16,.17,.02,it.color,0,0,0,24); }},
  tvbench:{name:'TV bench',grp:'Living',w:1.8,d:.42,h:.48,col:'#f1f0eb',build(g,w,d,it){ legs4(g,w-.08,d-.06,.1,BLACK,.04,.03); box(g,w,.38,d,it.color,0,.1,0); const n=Math.max(2,Math.round(w/.6)); for(let i=1;i<n;i++) box(g,.006,.34,.006,shade(it.color,-.25),-w/2+i*w/n,.12,d/2); }},
  tv:{name:'TV 65"',grp:'Living',w:1.45,d:.08,h:1.4,pass:true,col:'#151515',build(g,w,d,it){ box(g,w,.84,.045,it.color,0,.62,0); box(g,w-.02,.82,.004,'#1c2a35',0,.63,.024); box(g,.04,.62,.03,'#555',0,0,-.02); box(g,.5,.015,.24,'#555',0,0,0); }},
  sideboard:{name:'Sideboard',grp:'Living',w:1.6,d:.45,h:.75,col:'#6d4a32',build(g,w,d,it){ legs4(g,w-.1,d-.08,.15,BLACK,.04,.03); box(g,w,.6,d,it.color,0,.15,0); const n=Math.max(2,Math.round(w/.5)); for(let i=1;i<n;i++) box(g,.006,.56,.006,shade(it.color,-.2),-w/2+i*w/n,.17,d/2); }},
  // open shelves with glassware and bowls instead of books, a plant on top
  openshelf:{name:'Open shelves',grp:'Dining',w:.9,d:.35,h:1.9,col:'#d6bf98',build(g,w,d,it,h){ const c=it.color, n=4, G=mat('#dfe7e8',{transparent:true,opacity:.55,roughness:.1});
    for(const s of[-1,1]) box(g,.025,h,d,c,s*(w/2-.0125),0,0); box(g,w,.02,.02,c,0,0,-d/2+.01);
    for(let i=0;i<=n;i++){ const y=i*(h-.02)/n; box(g,w-.05,.02,d,c,0,y,0); if(i===0||i===n) continue;
      for(let k=0;k<4;k++){ const x=-w/2+.12+k*(w-.24)/3; if((i+k)%3===0) cyl(g,.09,.05,.06,'#eceae4',x,y+.02,0,20); else cyl(g,.035,.03,.1+((i*k)%3)*.04,G,x,y+.02,0,14); } }
    cyl(g,.07,.06,.14,'#efeae0',-w/4,h,0,16); add(g,new THREE.IcosahedronGeometry(.11,1),'#5f8f56',-w/4,h+.22,0); }},
  // a changing unit: side panels, open shelves under, a bath tray with a raised rim on top
  changer:{name:'Changing table',grp:'Bedroom',w:.9,d:.6,h:.88,col:'#f2f1ee',build(g,w,d,it,h){ const c=it.color, t=.022;
    for(const s of[-1,1]) box(g,t,h-.12,d,c,s*(w/2-t/2),0,0); box(g,w,h-.12,.02,c,0,0,-d/2+.01); box(g,w,.02,d,c,0,h-.14,0);
    for(const y of[.06,.45]) box(g,w-2*t,t,d-.02,c,0,y,0);
    for(const s of[-1,1]){ box(g,w,.12,t,c,0,h-.12,s*(d/2-t/2)); box(g,t,.12,d,c,s*(w/2-t/2),h-.12,0); }
    box(g,w*.72,.1,d*.68,'#e9e6df',-w*.08,h-.12,0); box(g,w*.62,.02,d*.55,'#d9d5cc',-w*.08,h-.03,0); }},
  // a baby bath on a stand: an oval white tub on four splayed wooden legs, a shelf below
  bathstand:{name:'Baby bath stand',grp:'Bedroom',w:.85,d:.5,h:.9,col:'#f6f6f3',build(g,w,d,it,h){ const c=it.color;
    add(g,new THREE.CylinderGeometry(.5,.46,.14,32),c,0,h-.07,0).scale.set(w,1,d); add(g,new THREE.CylinderGeometry(.47,.47,.01,32),'#ecebe6',0,h-.004,0).scale.set(w,1,d);
    for(const sx of[-1,1])for(const sz of[-1,1]) tube(g,[sx*w*.3,h-.14,sz*d*.28],[sx*w*.4,0,sz*d*.4],.016,mat(OAK));
    box(g,w*.62,.02,d*.6,OAK,0,.3,0); box(g,w*.4,.14,d*.4,'#8e7fa8',0,.32,0); }},
  // a moulded shell chair: a curved back flowing round the seat, on four thin splayed oak legs
  shellchair:{name:'Shell chair',grp:'Dining',w:.5,d:.52,h:.8,col:'#2f3a36',build(g,w,d,it){ const c=it.color, M=mat(c,{side:THREE.DoubleSide,roughness:.55});
    add(g,new THREE.CylinderGeometry(w*.46,w*.44,.035,28),M,0,.45,.02).scale.set(1,1,1.05);
    const back=add(g,new THREE.CylinderGeometry(w*.47,w*.45,.36,28,1,true,Math.PI*.62,Math.PI*.76),M,0,.64,.03); back.scale.set(1,1,.9);
    for(const sx of[-1,1])for(const sz of[-1,1]) tube(g,[sx*w*.22,.44,sz*d*.2],[sx*w*.34,0,sz*d*.34],.014,mat(OAK)); }},
  bookshelf:{name:'Bookshelf',grp:'Living',w:.9,d:.35,h:2.0,col:'#f1f0eb',build(g,w,d,it,h){ shelfB(g,w,d,h,it.color); }},
  piano:{name:'Upright piano',grp:'Living',w:1.5,d:.6,h:1.25,col:'#151515',build(g,w,d,it){ box(g,w,1.25,.32,it.color,0,0,-d/2+.16); box(g,w,.12,.28,it.color,0,.7,-d/2+.46); box(g,w-.1,.015,.15,'#f5f5f0',0,.82,-d/2+.42); for(const s of[-1,1]) box(g,.06,.82,d,it.color,s*(w/2-.03),0,0); }},
  rug:{name:'Rug',grp:'Living',w:2.4,d:1.7,h:.01,flat:true,col:'#d6cab3',build(g,w,d,it){ const a=box(g,w,.012,d,it.color); a.castShadow=false; const b=box(g,w-.16,.014,d-.16,shade(it.color,.04)); b.castShadow=false; }},
  ruground:{name:'Round rug',grp:'Living',w:2,d:2,h:.01,flat:true,round:true,col:'#c9c7c1',build(g,w,d,it){ const a=cyl(g,w/2,w/2,.012,it.color,0,0,0,48); a.castShadow=false; const b=cyl(g,w/2-.1,w/2-.1,.014,shade(it.color,.04),0,0,0,48); b.castShadow=false; }},
  dining:{name:'Dining table',grp:'Dining',w:1.8,d:.9,h:.74,col:'#c9a57a',build(g,w,d,it){ box(g,w,.035,d,it.color,0,.705,0); legs4(g,w,d,.705,shade(it.color,-.15),.08,.05); }},
  diningoval:{name:'Oval dining table',grp:'Dining',w:2.0,d:1.0,h:.74,col:'#d9c4a0',build(g,w,d,it){ cyl(g,w/2,w/2,.035,it.color,0,.705,0,56).scale.z=d/w; legs4(g,w*.72,d*.62,.705,shade(it.color,-.12),.05,.05); }},
  dininground:{name:'Round dining table',grp:'Dining',w:1.1,d:1.1,h:.74,round:true,col:'#f1f0eb',build(g,w,d,it){ cyl(g,w/2,w/2,.03,it.color,0,.71,0,48); cyl(g,.06,.06,.7,BLACK,0,0,0,16); cyl(g,.3,.32,.025,BLACK,0,0,0,32); }},
  // the oval table with a leaf in at each end: the oval's halves stay at the ends, straight sides between them
  diningext:{name:'Oval table, extended',grp:'Dining',w:4.0,d:1.0,h:.74,col:'#e6dbc6',build(g,w,d,it){ const a=Math.min(1,w/2), m=w/2-a, P=[];
    for(let i=0;i<=24;i++){ const t=-Math.PI/2+Math.PI*i/24; P.push([m+a*Math.cos(t),d/2*Math.sin(t)]); }
    for(let i=0;i<=24;i++){ const t=Math.PI/2+Math.PI*i/24; P.push([-m+a*Math.cos(t),d/2*Math.sin(t)]); }
    g.add(prism(P,.035,.705,it.color)); const L=shade(it.color,-.12); legs4(g,w*.86,d*.62,.705,L,.05,.05); if(w>2.6) legs4(g,1.3,d*.62,.705,L,.05,.05); }},
  // a borrowed folding table: blow-moulded white top on grey steel legs folded out
  foldtable:{name:'Folding table',grp:'Dining',w:1.8,d:.75,h:.74,col:'#f1f0ec',build(g,w,d,it){ box(g,w,.045,d,it.color,0,.695,0); box(g,w-.04,.03,d-.04,shade(it.color,-.08),0,.665,0);
    const S=mat('#8d9094',{metalness:.6,roughness:.4}); for(const sx of[-1,1]){ const x=sx*(w/2-.14); for(const sz of[-1,1]) tube(g,[x,0,sz*(d/2-.08)],[x,.665,sz*(d/2-.1)],.014,S); tube(g,[x,.08,-(d/2-.08)],[x,.08,d/2-.08],.012,S); } }},
  // a white cloth laid over a run of tables, hanging 25 cm over the edges; size it to the tables plus the drop
  tablecloth:{name:'Tablecloth',grp:'Dining',w:2.3,d:1.25,h:.745,flat:true,col:'#fbfaf6',build(g,w,d,it){ const M=mat(it.color,{roughness:.9}); box(g,w,.006,d,M,0,.742,0);
    const dr=.22; box(g,w,dr,.006,M,0,.745-dr,d/2); box(g,w,dr,.006,M,0,.745-dr,-d/2); box(g,.006,dr,d,M,w/2,.745-dr,0); box(g,.006,dr,d,M,-w/2,.745-dr,0); }},
  // the same white cloth on the extended oval table: it follows the oval ends and hangs down all round
  clothoval:{name:'Tablecloth, oval',grp:'Dining',w:4.04,d:1.04,h:.745,flat:true,col:'#fbfaf6',build(g,w,d,it){ const M=mat(it.color,{roughness:.9,side:THREE.DoubleSide}), a=Math.min(1,w/2), m=w/2-a, P=[];
    for(let i=0;i<=24;i++){ const t=-Math.PI/2+Math.PI*i/24; P.push([m+a*Math.cos(t),d/2*Math.sin(t)]); }
    for(let i=0;i<=24;i++){ const t=Math.PI/2+Math.PI*i/24; P.push([-m+a*Math.cos(t),d/2*Math.sin(t)]); }
    g.add(prism(P,.006,.742,M)); const dr=.22;
    P.forEach((p,i)=>{ const q=P[(i+1)%P.length], L=Math.hypot(q[0]-p[0],q[1]-p[1]); if(L<1e-4) return; const e=box(g,L+.004,dr,.004,M,(p[0]+q[0])/2,.745-dr,(p[1]+q[1])/2); e.rotation.y=-Math.atan2(q[1]-p[1],q[0]-p[0]); }); }},
  // a tapas spread: boards, bowls and plates set on a counter (raise it with y to the counter top)
  tapas:{name:'Tapas spread',grp:'Dining',w:1.4,d:.6,h:.12,flat:true,col:'#c79a63',build(g,w,d,it){ const R=rng(11), FOOD=['#b8412f','#e3c25a','#6b8e3a','#f0e6cf','#8a3b2a','#d98a3d','#3f2a24','#c9d27a'];
    const n=Math.max(3,Math.round(w/.34)); for(let i=0;i<n;i++){ const x=-w/2+w*(i+.5)/n, z=(i%2?.12:-.12)*d/.6;
      if(i%3===0){ box(g,.3,.02,.18,it.color,x,0,z); for(let k=0;k<5;k++) box(g,.05,.03,.04,FOOD[(R()*8)|0],x-.11+k*.055,.02,z+(R()-.5)*.08); }
      else { cyl(g,.09,.07,.05,'#f7f5ef',x,0,z,20); cyl(g,.075,.075,.012,FOOD[(R()*8)|0],x,.035,z,20); } }
    for(let k=0;k<3;k++) cyl(g,.035,.035,.2,'#2e4a2c',-w/2+.08+k*.09,0,d/2-.08,10); }},
  // a small table posy: a clear glass vase, two white chrysanthemums, baby's breath and a few green leaves
  posy:{name:'Table flowers',grp:'Decor',w:.24,d:.2,h:.32,flat:true,pass:true,col:'#ffffff',build(g,w,d,it){ const R=rng(23), V=mat('#dfeaf0',{transparent:true,opacity:.35,roughness:.05}), G='#3f6b35';
    cyl(g,.04,.035,.11,V,0,0,0,20); cyl(g,.033,.03,.06,mat('#cfe0e6',{transparent:true,opacity:.5}),0,.005,0,16);
    for(const [x,y,z] of[[-.07,.24,.01],[.06,.21,.03]]){ tube(g,[0,.08,0],[x,y,z],.004,mat(G)); for(let k=0;k<14;k++){ const a=k/14*Math.PI*2, e=add(g,new THREE.SphereGeometry(.012,6,4),mat(it.color,{roughness:.7}),x+Math.cos(a)*.03,y+.005,z+Math.sin(a)*.03); e.scale.set(1.8,.5,1); } add(g,new THREE.SphereGeometry(.014,8,6),'#e8edc4',x,y+.012,z); }
    for(let k=0;k<45;k++){ const x=(R()-.5)*.16, y=.14+R()*.16, z=(R()-.5)*.1; add(g,new THREE.SphereGeometry(.006,5,3),mat('#fbfbf6',{roughness:.8}),x,y,z); }
    for(let k=0;k<6;k++){ const x=(R()-.5)*.14, z=(R()-.5)*.08; tube(g,[0,.09,0],[x,.16+R()*.1,z],.0025,mat(G)); }
    for(let k=0;k<4;k++){ const e=add(g,new THREE.SphereGeometry(.03,8,4),mat(G,{roughness:.5}),(k-1.5)*.035,.2+(k%2)*.07,-.03); e.scale.set(.45,1.6,.12); e.rotation.z=(k-1.5)*.35; } }},
  // a place setting: plate, folded napkin, glass; set y to the table top
  placeset:{name:'Place setting',grp:'Dining',w:.4,d:.3,h:.12,flat:true,pass:true,col:'#fbfbf8',build(g,w,d,it){ cyl(g,.13,.11,.018,it.color,0,0,.02,28); box(g,.12,.012,.12,'#cfdde8',-.19,0,.02);
    cyl(g,.035,.028,.11,mat('#e6eef2',{transparent:true,opacity:.45,roughness:.1}),.14,0,-.1,14); }},
  // Anita's letter cubes: five white open-frame boxes with clear sides, balloons inside, a white letter on the front
  letterstack:{name:'Letter cubes OSKAR',grp:'Decor',w:.32,d:.32,h:1.6,col:'#ffffff',build(g,w,d,it){ const word='OSKAR', s=w, R=rng(5), BAL=['#1f5fd0','#8fc0ec','#f4f4f2','#2d72dc','#a9d0f0'];
    const glass=mat('#eef4f7',{transparent:true,opacity:.18,roughness:.05}), fr=.022;
    word.split('').forEach((ch,i)=>{ const y=(word.length-1-i)*s, ox=(R()-.5)*.03;
      for(const sx of[-1,1])for(const sz of[-1,1]) box(g,fr,s,fr,it.color,ox+sx*(s/2-fr/2),y,sz*(s/2-fr/2));
      for(const yy of[y,y+s-fr]){ box(g,s,fr,fr,it.color,ox,yy,s/2-fr/2); box(g,s,fr,fr,it.color,ox,yy,-s/2+fr/2); box(g,fr,fr,s,it.color,ox+s/2-fr/2,yy,0); box(g,fr,fr,s,it.color,ox-s/2+fr/2,yy,0); }
      box(g,s-.01,.004,s-.01,it.color,ox,y,0); box(g,s-.02,s-.02,.003,glass,ox,y+.01,s/2-.003); box(g,s-.02,s-.02,.003,glass,ox,y+.01,-s/2+.003); box(g,.003,s-.02,s-.02,glass,ox+s/2-.003,y+.01,0); box(g,.003,s-.02,s-.02,glass,ox-s/2+.003,y+.01,0);
      for(let k=0;k<5;k++){ const r=.075+R()*.03; add(g,new THREE.SphereGeometry(r,16,12),mat(BAL[(R()*5)|0],{roughness:.35}),ox+(R()-.5)*(s-2*r-.04),y+r+.01+R()*(s-2*r-.03),(R()-.5)*(s-2*r-.04)); }
      const t=canvasTex(128,128,(c,W,H)=>{ c.clearRect(0,0,W,H); c.fillStyle='#ffffff'; c.font='bold 112px Georgia, serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(ch,W/2,H/2+6); });
      const m=new THREE.Mesh(new THREE.PlaneGeometry(s*.72,s*.72),new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.6})); m.position.set(ox,y+s/2,s/2+.002); g.add(m); }); }},
  // a gold foil teddy-bear balloon sitting on the floor
  teddy:{name:'Teddy balloon',grp:'Decor',w:.55,d:.4,h:.85,col:'#d9b77a',build(g,w,d,it){ const F=mat(it.color,{metalness:.55,roughness:.28}), W_=mat('#efe7dc',{metalness:.3,roughness:.35});
    const S=(r,sx,sy,sz,m,x,y,z)=>{ const e=add(g,new THREE.SphereGeometry(r,20,14),m,x,y,z); e.scale.set(sx,sy,sz); return e; };
    S(.2,1,1.05,.8,F,0,.3,0); S(.11,1,1,.6,W_,0,.3,.13); S(.17,1.05,1,.85,F,0,.6,0); S(.075,1,.85,.6,W_,0,.57,.13); S(.02,1,1,1,'#1a1a1a',0,.59,.18);
    for(const sx of[-1,1]){ S(.06,1,1,.5,F,sx*.14,.75,-.01); S(.035,1,1,.4,W_,sx*.14,.75,.02); S(.018,1,1,1,'#1a1a1a',sx*.06,.64,.15); S(.025,1,.6,.4,'#f2a0a0',sx*.1,.56,.14);
      S(.09,.9,.9,1.5,F,sx*.13,.11,.15); S(.06,1,1,.3,W_,sx*.13,.11,.29); S(.06,1,2.4,1,F,sx*.22,.33,.06).rotation.z=sx*.5; }
    S(.06,1.6,.5,.6,mat('#e0c060',{metalness:.8,roughness:.2}),0,.45,.13); }},
  chair:{name:'Dining chair',grp:'Dining',w:.46,d:.46,h:.86,pass:true,col:'#d6cab3',build(g,w,d,it){ chairB(g,it.color); }},
  barstool:{name:'Bar stool',grp:'Dining',w:.42,d:.42,h:.95,pass:true,col:'#262626',build(g,w,d,it){ for(const sx of[-1,1])for(const sz of[-1,1]) tube(g,[sx*.16,0,sz*.16],[sx*.13,.64,sz*.13],.012,mat(it.color)); box(g,.38,.04,.36,it.color,0,.64,0); box(g,.36,.2,.03,it.color,0,.7,-.17); }},
  bed160:{name:'Double bed 160',grp:'Bedroom',w:1.6,d:2.1,h:1.05,col:'#c9c7c1',build(g,w,d,it){ bedB(g,w,d,it.color); }},
  bed180:{name:'Double bed 180',grp:'Bedroom',w:1.8,d:2.1,h:1.05,col:'#d6cab3',build(g,w,d,it){ bedB(g,w,d,it.color); }},
  bed90:{name:'Single bed 90',grp:'Bedroom',w:.9,d:2.05,h:1.05,col:'#f1f0eb',build(g,w,d,it){ bedB(g,w,d,it.color); }},
  bed120:{name:'Bed 120',grp:'Bedroom',w:1.2,d:2.05,h:1.05,col:'#a7b6c4',build(g,w,d,it){ bedB(g,w,d,it.color); }},
  crib:{name:'Cot',grp:'Bedroom',w:.66,d:1.26,h:.9,col:'#f1f0eb',build(g,w,d,it){ legs4(g,w,d,.9,it.color,.025,.04); box(g,w-.06,.12,d-.06,'#f6f5f1',0,.28,0);
    for(const sz of[-1,1]) box(g,w,.05,.03,it.color,0,.85,sz*(d/2-.02)); for(const sx of[-1,1]){ box(g,.03,.05,d,it.color,sx*(w/2-.02),.85,0); for(let z=-d/2+.1;z<d/2-.05;z+=.09) box(g,.02,.5,.02,it.color,sx*(w/2-.02),.36,z); } }},
  nightstand:{name:'Bedside table',grp:'Bedroom',w:.45,d:.38,h:.5,col:'#f1f0eb',build(g,w,d,it){ legs4(g,w-.04,d-.04,.12,OAK,.03,.025); box(g,w,.38,d,it.color,0,.12,0); box(g,w-.06,.006,.006,shade(it.color,-.25),0,.32,d/2); }},
  wardrobe:{name:'Wardrobe',grp:'Bedroom',w:1.0,d:.6,h:2.2,col:'#f1f0eb',build(g,w,d,it){ box(g,w,2.2,d,it.color); const n=Math.max(2,Math.round(w/.5)); for(let i=1;i<n;i++) box(g,.006,2.12,.006,shade(it.color,-.22),-w/2+i*w/n,.04,d/2);
    for(let i=0;i<n;i++) box(g,.015,.3,.025,STEEL,-w/2+(i+.5)*w/n+(i%2?-1:1)*(w/n/2-.05),1.0,d/2+.012); }},
  // a tall narrow chest: four drawers with bar handles on a recessed plinth
  tallchest:{name:'Tall chest',grp:'Bedroom',w:.5,d:.48,h:1.0,col:'#f6f5f1',build(g,w,d,it,h){ const c=it.color; box(g,w-.04,.06,d-.04,shade(c,-.1),0,0,0); box(g,w,h-.06,d,c,0,.06,0);
    for(let i=0;i<4;i++){ const y=.06+(i+.5)*(h-.06)/4; if(i) box(g,w-.02,.004,.004,shade(c,-.18),0,.06+i*(h-.06)/4,d/2); box(g,w*.4,.014,.02,STEEL,0,y+.06,d/2+.01); } }},
  dresser:{name:'Chest of drawers',grp:'Bedroom',w:1.0,d:.45,h:.85,col:'#c9a57a',build(g,w,d,it){ legs4(g,w-.06,d-.06,.08,BLACK,.03,.03); box(g,w,.77,d,it.color,0,.08,0); for(let i=1;i<4;i++) box(g,w-.04,.006,.006,shade(it.color,-.22),0,.08+i*.77/4,d/2); }},
  desk:{name:'Desk',grp:'Work',w:1.2,d:.6,h:.75,col:'#f1f0eb',build(g,w,d,it){ box(g,w,.03,d,it.color,0,.72,0); for(const s of[-1,1]){ box(g,.04,.72,.04,BLACK,s*(w/2-.05),0,d/2-.05); box(g,.04,.72,.04,BLACK,s*(w/2-.05),0,-d/2+.05); }
    box(g,.5,.3,.02,'#151515',0,.86,-d/2+.12); box(g,.03,.14,.03,'#555',0,.74,-d/2+.12); box(g,.4,.015,.13,'#2a2b2d',0,.75,.05); }},
  officechair:{name:'Office chair',grp:'Work',w:.6,d:.6,h:1.1,pass:true,col:'#4a4a49',build(g,w,d,it){ const BK='#1c1d1f', F=it.color;
    for(let i=0;i<5;i++){ const a=i*Math.PI*2/5, b=box(g,.28,.03,.045,BK,0,.05,0); b.geometry.translate(.14,0,0); b.rotation.y=a; }
    cyl(g,.028,.028,.34,BK,0,.07,0,10); box(g,.5,.08,.48,F,0,.42,.02); const bk=new THREE.Group(); bk.position.set(0,.48,-.21); bk.rotation.x=-.1; g.add(bk); box(bk,.46,.56,.07,F,0,.08,0); }},
  homeoffice:{name:'Shelf desk',grp:'Work',w:.9,d:.5,h:1.8,col:'#c9a57a',build(g,w,d,it){ box(g,w,.03,d,it.color,0,.72,0); for(const s of[-1,1]) box(g,.03,1.8,d,it.color,s*(w/2-.015),0,0); for(const y of[1.15,1.5,1.77]) box(g,w,.025,d*.6,it.color,0,y,-d*.2); }},
  chairstack:{name:'Table with stacked chairs',grp:'Dining',w:.95,d:1.4,h:1.25,col:'#f1f0eb',build(g,w,d,it){ const c=it.color, T=.74, L='#d9c7a3';
    legs4(g,w,d,T-.03,c,.06,.05); box(g,w,.03,d,c,0,T-.03,0);
    for(const sx of[-1,1])for(let r=0;r<3;r++){ const cx=sx*w*.25, cz=-d/2+d*(r+.5)/3;   // upside down: seat on the table, legs up, the slipcovered back hangs over the edge
      box(g,.42,.05,.4,'#2a2a2a',cx,T,cz); for(const lx of[-1,1])for(const lz of[-1,1]) box(g,.035,.42,.035,L,cx+lx*.17,T+.05,cz+lz*.16);
      box(g,.42,.5,.03,c,sx*(w/2+.02),T-.45,cz).rotation.y=Math.PI/2; } }},
  cart:{name:'Trolley',grp:'Decor',w:.45,d:.35,h:.85,col:'#f2f1ec',build(g,w,d,it){ const c=it.color;
    for(const sx of[-1,1])for(const sz of[-1,1]) tube(g,[sx*w*.3,.85,sz*d*.4],[sx*w*.46,.03,sz*d*.4],.012,mat(c));
    for(const y of[.12,.42,.72]) box(g,w*(.92-y*.3),.02,d*.85,c,0,y,0); }},
  laddershelf:{name:'Ladder shelf',grp:'Living',w:.6,d:.38,h:1.8,col:'#f2f1ec',build(g,w,d,it){ const n=5, K_=mat('#2a2a2a');
    for(const sx of[-1,1]){ tube(g,[sx*w/2,0,d/2-.02],[sx*w/2,1.8,-d/2+.02],.014,K_); tube(g,[sx*w/2,0,-d/2+.02],[sx*w/2,1.8,-d/2+.02],.012,K_); }
    for(let i=0;i<n;i++){ const y=.2+i*.36, sd=(d-.04)*(1-y/1.8); box(g,w-.02,.02,sd,it.color,0,y,-d/2+.02+sd/2); } }},
  robe:{name:'Bathrobe on a hook',grp:'Decor',w:.4,d:.1,h:1.8,col:'#f4f3ef',build(g,w,d,it){ const top=w>.3?1.75:1.35, L=w*2.4;
    box(g,.02,.02,.06,STEEL,0,top+.02,-d/2+.03); box(g,w,L,.06,it.color,0,top-L,-d/2+.06);
    if(w>.3){ robeTex=robeTex||canvasTex(64,16,(c,cw,ch)=>{ c.fillStyle=it.color; c.fillRect(0,0,cw,ch); c.fillStyle='#5a5a5a'; for(let x=3;x<cw;x+=8) c.fillRect(x,0,1.5,ch); });   // thin dark stripes, as in the video
      add(g,new THREE.PlaneGeometry(w,L),new THREE.MeshStandardMaterial({map:robeTex,roughness:.9}),0,top-L/2,-d/2+.091); } }},
  clock:{name:'Wall clock',grp:'Decor',w:.3,d:.05,h:2.1,pass:true,col:'#f4f3ef',build(g,w,d,it){ const y=1.95, z=-d/2;
    add(g,new THREE.CylinderGeometry(w/2,w/2,.035,40),'#cfcfcc',0,y,z+.02).rotation.x=Math.PI/2;
    add(g,new THREE.CylinderGeometry(w/2-.012,w/2-.012,.002,40),it.color,0,y,z+.038).rotation.x=Math.PI/2;
    box(g,.008,w*.3,.003,'#222',0,y,z+.041).rotation.z=.6; box(g,.006,w*.4,.003,'#222',0,y,z+.043).rotation.z=-2.2; }},
  grass:{name:'Potted grass',grp:'Decor',w:.3,d:.3,h:.9,round:true,col:'#2b2b2b',build(g,w,d,it){ cyl(g,w*.42,w*.36,.3,it.color); const G=mat('#6f8f4a');
    for(let i=0;i<12;i++){ const a=i*2.4, r=w*.15*(i%3), t=.3+(i%4)*.08; const b=add(g,new THREE.BoxGeometry(.012,.5+(i*7%5)*.06,.004),G,Math.cos(a)*r,.55,Math.sin(a)*r); b.rotation.set(Math.sin(a)*t,a,Math.cos(a)*t); } }},
  plant:{name:'Plant',grp:'Decor',w:.5,d:.5,h:1.4,round:true,col:'#e6e1d8',build(g,w,d,it){ cyl(g,w*.4,w*.32,.4,it.color); add(g,new THREE.IcosahedronGeometry(w*.7,1),'#4f7d4a',0,.9,0); add(g,new THREE.IcosahedronGeometry(w*.5,1),'#5f8f56',.06,1.25,-.04); }},
  basket:{name:'Basket',grp:'Decor',w:.4,d:.4,h:.32,round:true,col:'#2b2d30',build(g,w,d,it){ add(g,new THREE.CylinderGeometry(w/2,w*.44,.3,24,1,true),mat(it.color,{side:THREE.DoubleSide}),0,.15,0); cyl(g,w*.44,w*.44,.01,it.color,0,0,0,24);
    for(const s of[-1,1]) add(g,new THREE.TorusGeometry(.06,.012,6,12,Math.PI),it.color,s*w/2,.3,0).rotation.y=Math.PI/2; }},
  floorlamp:{name:'Floor lamp',grp:'Lights',w:.4,d:.4,h:1.6,round:true,pass:true,col:'#262626',light:{y:1.42,lm:806,k:2700},build(g,w,d,it){ cyl(g,.15,.16,.02,it.color,0,0,0,24); cyl(g,.012,.012,1.4,it.color,0,0,0,8); add(g,new THREE.CylinderGeometry(.12,.2,.25,28,1,true),lampMat('#f3eee2',.9,{side:THREE.DoubleSide}),0,1.48,0); }},
  pendant:{name:'Pendant lamp',grp:'Lights',w:.5,d:.5,h:2.4,pass:true,flat:true,col:'#efe6d2',light:{y:1.65,lm:806,k:2700},build(g,w,d,it){ const r=w/2, cy=1.53+r*.9;
    cyl(g,.004,.004,ctx.H-cy-r*.9,'#333',0,cy+r*.9,0,6);   // a woven lantern: a squashed globe with ribs, lit from inside
    add(g,new THREE.SphereGeometry(r,28,18),lampMat(it.color,.35,{side:THREE.DoubleSide,transparent:true,opacity:.93}),0,cy,0).scale.set(1,.9,1);
    for(let k=-3;k<=3;k++){ const yy=k/4, rr=r*Math.sqrt(1-yy*yy)+.003; const t=add(g,new THREE.TorusGeometry(rr,.005,5,40),shade(it.color,-.18),0,cy+yy*r*.9,0); t.rotation.x=Math.PI/2; t.castShadow=false; }
    add(g,new THREE.SphereGeometry(.05,12,8),lampMat('#fff6dd',1.5),0,cy-r*.3,0); }},
  octo:{name:'Octo 4241 pendant',grp:'Lights',w:.45,d:.45,h:2.4,round:true,pass:true,flat:true,col:'#e3c9a0',light:{y:1.7,lm:806,k:2700},build(g,w,d,it){ const r=w/2, hh=r*55/22.5, y0=1.45;
    const prof=t=>r*Math.max(.12,Math.sin(Math.PI*(.06+.9*Math.pow(t,.85)))), M=mat(it.color,{side:THREE.DoubleSide}), N=44;
    cyl(g,.004,.004,ctx.H-y0-hh,'#e9e4da',0,y0+hh,0,6); cyl(g,.05,.05,.015,'#efe9dd',0,ctx.H-.015,0,16);
    const pts=[]; for(let k=0;k<=24;k++){ const t=k/24; pts.push(new THREE.Vector2(prof(t),y0+t*hh)); }
    const glow=add(g,new THREE.LatheGeometry(pts.map(v=>new THREE.Vector2(v.x*.96,v.y)),40),lampMat('#fff1d6',.8,{transparent:true,opacity:.55,side:THREE.DoubleSide}),0,0,0); glow.castShadow=false;
    const sl=new THREE.LatheGeometry(pts,N*2); const idx=[], ia=sl.index?sl.index.array:null;
    // keep every other column of the lathe as a slat, leaving narrow slits between them
    const P=sl.attributes.position, cols=N*2+1, rows=pts.length; const keep=[];
    for(let c=0;c<N*2;c+=2) for(let j=0;j<rows-1;j++){ const a=c*rows+j, b=(c+1)*rows+j; keep.push(a,b,a+1, b,b+1,a+1); }
    sl.setIndex(keep); const me=add(g,sl,M,0,0,0); me.castShadow=true;
    for(let t=.1;t<.95;t+=.14){ const ring=add(g,new THREE.TorusGeometry(prof(t)+.002,.006,4,64),M,0,y0+t*hh,0); ring.rotation.x=Math.PI/2; ring.castShadow=false; }
    add(g,new THREE.SphereGeometry(.06,12,8),lampMat('#fff6dd',1.6),0,y0+hh*.45,0); }},
  // recessed LED downlight, Ø 8.5 cm cut-out: white trim, a lens that glows
  downlight:{name:'Downlight',grp:'Lights',w:.09,d:.09,h:.02,round:true,pass:true,flat:true,ceil:true,col:'#f4f4f2',light:{y:-.02,lm:450,k:2700,kind:'spot',angle:100},build(g,w,d,it){
    cyl(g,w/2,w/2,.006,it.color,0,ctx.H-.006,0,24); add(g,new THREE.CylinderGeometry(w*.36,w*.36,.004,24),lampMat('#fffaf0',1.6),0,ctx.H-.009,0); }},
  // spot on a ceiling track: adapter, a short arm and a cylinder pointing down
  trackspot:{name:'Track spot',grp:'Lights',w:.07,d:.07,h:.22,round:true,pass:true,flat:true,ceil:true,col:'#1b1b1b',light:{y:-.2,lm:400,k:3000,kind:'spot',angle:40},build(g,w,d,it){
    box(g,.035,.035,.06,it.color,0,ctx.H-.04,0); cyl(g,.006,.006,.05,it.color,0,ctx.H-.09,0,8); cyl(g,w/2,w/2,.12,it.color,0,ctx.H-.205,0,20);
    add(g,new THREE.CylinderGeometry(w*.38,w*.38,.004,20),lampMat('#fff6e2',2),0,ctx.H-.207,0); }},
  // flush ceiling lamp: an opal drum
  ceilinglamp:{name:'Ceiling lamp',grp:'Lights',w:.4,d:.4,h:.12,round:true,pass:true,flat:true,ceil:true,col:'#f4f3ef',light:{y:-.14,lm:1500,k:3000},build(g,w,d,it){
    cyl(g,w/2,w/2,.02,it.color,0,ctx.H-.02,0,32); add(g,new THREE.CylinderGeometry(w*.47,w*.47,.1,32),lampMat('#fbf8f0',1.2),0,ctx.H-.07,0); }},
  // wall lamp on a short arm, shade down; stands against the wall like a picture (front +z)
  sconce:{name:'Wall lamp',grp:'Lights',w:.2,d:.3,h:1.8,pass:true,flat:true,col:'#1b1b1b',light:{y:1.66,lm:450,k:2700},build(g,w,d,it){
    box(g,.08,.12,.02,it.color,0,1.72,-d/2+.01); cyl(g,.008,.008,.24,it.color,0,1.78,-d/2+.12,8).rotation.x=Math.PI/2;
    const s=add(g,new THREE.CylinderGeometry(.04,.075,.12,24,1,true),mat(it.color,{side:THREE.DoubleSide}),0,1.72,d/2-.08); add(g,new THREE.SphereGeometry(.03,12,8),lampMat('#fff6dd',1.6),0,1.69,d/2-.08); }},
  tablelamp:{name:'Table lamp',grp:'Lights',w:.25,d:.25,h:.42,round:true,pass:true,col:'#e9e3d6',light:{y:.33,lm:400,k:2700},build(g,w,d,it){
    add(g,new THREE.SphereGeometry(w*.3,20,14),it.color,0,w*.26,0).scale.set(1,.85,1); cyl(g,.008,.008,.12,'#b9a27c',0,w*.45,0,8);
    add(g,new THREE.CylinderGeometry(w*.34,w*.5,.17,28,1,true),lampMat('#f6efe2',.9,{side:THREE.DoubleSide}),0,.335,0); }},
  hangchair:{name:'Hanging chair',grp:'Living',w:1.0,d:.95,h:2.0,col:'#f1eee6',build(g,w,d,it){ const c=it.color, M=mat(c);
    box(g,w*.9,.04,d*.8,c,0,0,0); tube(g,[0,.04,-d*.38],[0,1.85,-d*.38],.025,M); tube(g,[0,1.85,-d*.38],[0,2.0,-.05],.025,M); tube(g,[0,2.0,-.05],[0,2.0,.02],.025,M);
    for(const s of[-1,1]) tube(g,[0,1.98,.02],[s*.3,1.05,.02],.006,mat('#cfc8b8'));
    const seat=add(g,new THREE.SphereGeometry(.42,24,12,0,Math.PI*2,Math.PI/2,Math.PI/2),mat(c,{side:THREE.DoubleSide}),0,1.0,.02); seat.scale.set(1,.55,.85);
    add(g,new THREE.TorusGeometry(.42,.03,8,32),c,0,1.0,.02).rotation.x=Math.PI/2; box(g,.6,.08,.5,'#e9e4d8',0,.84,.02); }},
  // a baby swing: an A-frame stand with a bassinet hanging from its top on two ropes
  cradlestand:{name:'Baby swing stand',grp:'Living',w:.8,d:.9,h:1.95,col:'#f3f2ee',build(g,w,d,it){ const M=mat(it.color), R=mat('#d8d2c4');
    for(const s of[-1,1]) tube(g,[0,0,s*d*.45],[0,1.9,0],.018,M); tube(g,[0,1.9,0],[0,1.9,.05],.018,M); box(g,.05,.02,d*.9,it.color,0,0,0);
    for(const s of[-1,1]) tube(g,[0,1.88,.05],[0,.86,s*d*.35],.005,R);
    box(g,.42,.2,d*.8,it.color,0,.66,0); box(g,.37,.03,d*.75,'#e9e4d8',0,.83,0); }},
  // a pleated blind hung in front of a window, fully down: place it on the window's wall, as wide as the window
  blind:{name:'Pleated blind',grp:'Decor',w:.9,d:.03,h:2.3,pass:true,flat:true,col:'#f2f1ec',build(g,w,d,it){
    add(g,new THREE.BoxGeometry(w,2.18,.012),new THREE.MeshStandardMaterial({color:new THREE.Color(it.color),map:pleatTex(),roughness:.9}),0,1.2,0); box(g,w+.02,.04,.04,'#e8e7e2',0,2.27,0); }},
  winefridge:{name:'Wine fridge',grp:'Kitchen',w:.3,d:.47,h:.74,col:'#2a2c2f',build(g,w,d,it){ box(g,w,.74,d,it.color,0,0,0);
    add(g,new THREE.BoxGeometry(w-.04,.62,.008),new THREE.MeshStandardMaterial({color:'#0c0d0f',roughness:.08,metalness:.3}),0,.39,d/2+.004); box(g,.012,.36,.02,STEEL,w/2-.04,.21,d/2+.015); }},
  speaker:{name:'Tall speaker',grp:'Living',w:.2,d:.3,h:1.0,col:'#f2f1ec',build(g,w,d,it){ box(g,w,.02,d+.04,'#222',0,0,0); box(g,w,.98,d,it.color,0,.02,0); box(g,w-.03,.9,.004,'#1b1b1b',0,.06,d/2+.002); }},
  coatrack:{name:'Coat tree',grp:'Decor',w:.45,d:.45,h:1.75,round:true,pass:true,col:'#1e1e1e',build(g,w,d,it){ const M=mat(it.color);
    tube(g,[0,0,0],[0,1.75,0],.016,M); for(let i=0;i<3;i++){ const a=i*2.09; tube(g,[0,.02,0],[Math.cos(a)*w/2,0,Math.sin(a)*w/2],.012,M); }
    for(let i=0;i<6;i++){ const a=i*1.05+.3, y=1.0+(i%3)*.22; tube(g,[0,y,0],[Math.cos(a)*.18,y+.22,Math.sin(a)*.18],.009,M); } }},
  // a frameless mirror with a soft wavy outline, taller than wide
  wavymirror:{name:'Wavy wall mirror',grp:'Decor',w:.4,d:.02,h:1.85,pass:true,col:'#dfe8ec',build(g,w,d,it){ const hh=w*.8, sh=new THREE.Shape();
    for(let i=0;i<=64;i++){ const a=i/64*2*Math.PI, k=1+.07*Math.sin(3*a)+.04*Math.sin(5*a+1); const x=Math.cos(a)*w/2*k, y=Math.sin(a)*hh*k; i?sh.lineTo(x,y):sh.moveTo(x,y); }
    add(g,new THREE.ShapeGeometry(sh,4),new THREE.MeshStandardMaterial({color:lin(it.color),metalness:1,roughness:.05}),0,1.5,-d/2+.012); }},
  roundmirror:{name:'Round wall mirror',grp:'Decor',w:.8,d:.03,h:1.85,pass:true,col:'#1e1e1e',build(g,w,d,it){ const r=w/2;
    add(g,new THREE.CylinderGeometry(r,r,.02,48),it.color,0,1.45,0).rotation.x=Math.PI/2; add(g,new THREE.CylinderGeometry(r-.02,r-.02,.022,48),new THREE.MeshStandardMaterial({color:lin('#dfe8ec'),metalness:1,roughness:.05}),0,1.45,.002).rotation.x=Math.PI/2; }},
  // style 'water': pale watercolour washes in place of black strokes; cy: height of the print's centre
  // photo: one of PHOTOS, behind a white mount in a frame of it.color, its height from the picture's own shape;
  // with it.canvas a painting on a stretched canvas instead: no frame or mount, its edge in it.color
  art:{name:'Art print',grp:'Decor',w:.6,d:.03,h:1.9,pass:true,col:'#1e1e1e',build(g,w,d,it){ const P=it.photo&&PHOTOS[it.photo], cy=it.cy||1.5;
    if(P&&it.canvas){ const hh=w*P.ratio; box(g,w,hh,.035,it.color,0,cy-hh/2,0); add(g,new THREE.PlaneGeometry(w,hh),new THREE.MeshStandardMaterial({map:P.tex,roughness:.8}),0,cy,.0176); return; }
    if(P){ const m=w*.12, pw=w-2*m-.04, hh=pw*P.ratio+2*m+.04; box(g,w,hh,.025,it.color,0,cy-hh/2,0); add(g,new THREE.PlaneGeometry(w-.04,hh-.04),mat('#f6f4ef',{roughness:.9}),0,cy,.0132);
      add(g,new THREE.PlaneGeometry(pw,pw*P.ratio),new THREE.MeshStandardMaterial({map:P.tex,roughness:.45}),0,cy,.0136); return; }
    const hh=w*(it.land?.66:1.33);
    box(g,w,hh,.025,it.color,0,cy-hh/2,0); add(g,new THREE.PlaneGeometry(w-.05,hh-.05),new THREE.MeshStandardMaterial({map:artTex(it.id,it.style),roughness:.8}),0,cy,.0135); }},
  // a small frame standing on a shelf or counter, leaning back on its strut: it.photo, it.y = the surface's height
  photoframe:{name:'Standing photo frame',grp:'Decor',w:.15,d:.08,h:.25,flat:true,pass:true,col:'#1e1e1e',build(g,w,d,it){ const P=PHOTOS[it.photo]; if(!P) return;
    const m=w*.12, pw=w-2*m-.016, hh=pw*P.ratio+2*m+.016, f=new THREE.Group(); f.rotation.x=-.18; g.add(f);
    box(f,w,hh,.016,it.color,0,0,-.008); add(f,new THREE.PlaneGeometry(w-.016,hh-.016),mat('#f6f4ef',{roughness:.9}),0,hh/2,.0005);
    add(f,new THREE.PlaneGeometry(pw,pw*P.ratio),new THREE.MeshStandardMaterial({map:P.tex,roughness:.35}),0,hh/2,.001);
    const sh=hh*.6, sz=-.03-sh*Math.tan(.18)-.022, s=box(g,.03,sh,.006,it.color,0,0,sz-sh*Math.tan(.22)); s.rotation.x=.22; }},   // the strut's top stops just behind the frame's back
  // a wooden hook rail with small clothes hanging from it, as under a nursery shelf
  hookrail:{name:'Hook rail with clothes',grp:'Decor',w:.8,d:.15,h:1.4,pass:true,col:'#d6bf98',build(g,w,d,it){ box(g,w,.05,.025,it.color,0,1.38,-d/2+.0125);
    const C=['#f2f1ec','#9fb3c8','#e3d8c3','#2f3a4c','#f7f6f2','#c9d3c0'], n=Math.max(3,Math.round(w/.13));
    for(let i=0;i<n;i++){ const x=-w/2+(i+.5)*w/n, gh=.26+((i*7)%3)*.07, gw=Math.min(.15,w/n*.95); box(g,gw,gh,.03,C[i%C.length],x,1.37-gh,-d/2+.05+(i%2)*.025); } }},
  wallshelf:{name:'Wall shelf',grp:'Decor',w:.8,d:.22,h:1.7,pass:true,col:'#d6bf98',build(g,w,d,it){ box(g,w,.03,d,it.color,0,1.45,0);
    cyl(g,.05,.04,.14,'#efeae0',-w/3,1.48,0,16); add(g,new THREE.IcosahedronGeometry(.07,1),'#5f8f56',-w/3,1.66,0); box(g,.16,.2,.02,'#1e1e1e',0,1.48,-d/2+.03); cyl(g,.04,.04,.1,'#c9a57a',w/3,1.48,0,12); }},
  openwardrobe:{name:'Open wardrobe',grp:'Bedroom',w:2.4,d:.58,h:2.2,col:'#262626',build(g,w,d,it){ const F=it.color, B=it.bays||Array(Math.max(1,Math.round(w/.8))).fill(1), n=B.length, sum=B.reduce((a,b)=>a+b,0), DR='#d8c09a';
    const X=[-w/2]; B.forEach(b=>X.push(X[X.length-1]+b/sum*w));
    const CL=['#f1ece4','#e9c9cf','#2d2f33','#c9ccd1','#f6f6f2','#8a9aa8','#d8d2c6','#3e4a5a','#e6d6c0','#b85c6b','#ffffff','#5b5f66'];
    for(let i=0;i<=n;i++) box(g,.03,2.2,d,F,Math.min(w/2-.015,Math.max(-w/2+.015,X[i])),0,0);
    box(g,w,.03,d,F,0,2.17,0); box(g,w,.06,d,F,0,0,0); box(g,w-.06,.012,d*.5,lampMat('#fff3d6',1),0,2.15,0);
    for(let i=0;i<n;i++){ const cx=(X[i]+X[i+1])/2, iw=X[i+1]-X[i]-.06, tall=it.tall!=null?i===it.tall:i%2===1;
      const nd=tall?5:(it.nd||2); for(let k=0;k<nd;k++){ box(g,iw,.2,d-.05,DR,cx,.07+k*.22,.0); box(g,iw*.3,.012,.01,'#3a3a3a',cx,.07+k*.22+.15,d/2-.02); }
      const top=1.98, bot=tall?1.32:.6; box(g,iw,.012,.012,STEEL,cx,top,0);
      for(let x=-iw/2+.025,k=i*5;x<iw/2-.02;x+=.034,k++){ const L=Math.min(top-bot,.45+((k*37)%9)*.06); box(g,.024,L,d*.78,CL[(k*7)%CL.length],cx+x,top-L-.02,0); } } }},
  paxopen:{name:'Open wardrobe, 5 bays',grp:'Bedroom',w:3.4,d:.58,h:2.2,col:'#262626',build(g,w,d,it){ CAT.openwardrobe.build(g,w,d,{...it,bays:[1,1,1,2,2],tall:2,nd:3}); }},   // three narrow bays and two wide (video 48 s)
  mural:{name:'Forest wallpaper',grp:'Decor',w:3.5,d:.01,h:2.4,flat:true,pass:true,col:'#e9e7da',build(g,w,d,it){ const m=new THREE.MeshStandardMaterial({map:muralTex(),roughness:.9}); m.map.repeat.set(w/3.5,1);
    const me=add(g,new THREE.PlaneGeometry(w,ctx.H-.01),m,0,(ctx.H-.01)/2,.002); me.castShadow=false; }},
  mirror:{name:'Floor mirror',grp:'Decor',w:.6,d:.05,h:1.8,pass:true,col:'#262626',build(g,w,d,it){ box(g,w,1.8,.03,it.color,0,0,0); add(g,new THREE.BoxGeometry(w-.06,1.74,.005),new THREE.MeshStandardMaterial({color:lin('#dfe8ec'),metalness:1,roughness:.05}),0,.9,.017); }},
  bench:{name:'Bench',grp:'Decor',w:1.1,d:.36,h:.45,col:'#262626',build(g,w,d,it){ box(g,w,.04,d,it.color,0,.41,0); for(const s of[-1,1]) box(g,.04,.41,d-.04,it.color,s*(w/2-.08),0,0); box(g,w-.2,.03,d-.08,it.color,0,.12,0); }},
  outsofa:{name:'Outdoor sofa',grp:'Terrace',w:1.9,d:.8,h:.75,col:'#7a6650',build(g,w,d,it){ const c=it.color; box(g,w,.32,d,c,0,.04,0); box(g,w,.4,.14,c,0,.36,-d/2+.07); for(const s of[-1,1]) box(g,.12,.22,d,c,s*(w/2-.06),.36,0); box(g,w-.26,.12,d-.2,'#e9e5dc',0,.36,.05); }},
  outchair:{name:'Outdoor chair',grp:'Terrace',w:.72,d:.72,h:.75,col:'#7a6650',build(g,w,d,it){ const c=it.color; box(g,w,.3,d,c,0,.04,0); box(g,w,.4,.12,c,0,.34,-d/2+.06); for(const s of[-1,1]) box(g,.1,.2,d,c,s*(w/2-.05),.34,0); box(g,w-.22,.11,d-.18,'#e9e5dc',0,.34,.05); }},
  outtable:{name:'Outdoor table',grp:'Terrace',w:.9,d:.55,h:.42,col:'#5b5b58',build(g,w,d,it){ box(g,w,.03,d,it.color,0,.39,0); legs4(g,w,d,.39,it.color,.04,.03); }},
  planter:{name:'Planter',grp:'Terrace',w:.9,d:.35,h:.9,col:'#5b5b58',build(g,w,d,it){ box(g,w,.5,d,it.color); add(g,new THREE.BoxGeometry(w-.08,.3,d-.08),'#557a46',0,.62,0); for(let i=0;i<3;i++) add(g,new THREE.IcosahedronGeometry(.17,1),'#5f8f56',-w/2+.18+i*(w-.36)/2,.75,0); }},
};
for(const k in CAT) CAT[k].type=k;
CAT.corner.build=(g,w,d,it)=>{ const c=it.color, sd=.92, cw=.95, m=new THREE.Group(); m.position.z=-(d-sd)/2; g.add(m); sofaB(m,w,sd,c,true);
  const cx=w/2-cw/2, z0=-d/2+sd, cz=(z0+d/2)/2, cl=d/2-z0;
  box(g,cw,.3,cl,c,cx,.08,cz); box(g,.17,.22,cl,c,w/2-.085,.38,cz); box(g,cw-.19,.1,cl-.04,shade(c,.05),cx-.085,.38,cz); };
