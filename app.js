'use strict';
const $=id=>document.getElementById(id);
const board=$('board'),mount=$('mount'),mat=mount.parentElement;
const keys=['W','H','w','h','gap','target'];
let job,historyStack=[],mode='scout',result,placed,drag=null,cursor=[0,0],valid=true;
const pad=n=>String(n).padStart(2,'0');
let edit=null;
function reset(){
  edit=null;
  job={W:320,H:200,w:66,h:46,gap:4,target:12,turn:true,holes:new Set()};
  for(const [x,y,l,m] of [[0,0,10,3],[12,7,8,4],[26,14,6,6]])
    for(let i=x;i<x+l;i++)for(let j=y;j<y+m;j++)job.holes.add(i+j*32);
  mode='scout';historyStack=[];cursor=[0,0];sync();
}
function sync(){
  edit=null;
  for(const k of keys)$(k).value=job[k];
  $('turn').checked=job.turn;refresh();
}
function save(){
  historyStack.push({...job,holes:new Set(job.holes)});
  if(historyStack.length>70)historyStack.shift();
}
function fit(){
  const h=Math.max(1,Math.min(mat.clientHeight,mat.clientWidth*job.H/job.W));
  mount.style.height=h+'px';mount.style.width=h*job.W/job.H+'px';
  $('siderule').style.width=h+'px';
}
function refresh(inputKey){
  // Always resize from the sheet as it stood before this edit. An intermediate
  // 40 typed on the way to 400 must never permanently crop the hole map.
  if(typeof inputKey!=='string')edit=null;
  if(edit&&historyStack.at(-1)===edit){
    job=historyStack.pop();
    edit=null;
  }
  const data=Object.fromEntries(keys.map(k=>[k,$(k).valueAsNumber]));
  data.turn=$('turn').checked;
  const bad=keys.find(k=>!$(k).validity.valid||!Number.isInteger(data[k]));
  valid=!bad;$('error').hidden=valid;board.style.opacity=valid?'1':'.33';
  for(const id of ['rows','scout','print','csv','clear'])$(id).disabled=!valid;
  $('list').hidden=!valid;
  if(bad){
    $('error').textContent=({W:'Sheet width 40–480 mm, in tens.',H:'Sheet height 40–320 mm, in tens.',w:'Badge width 10–480 mm.',h:'Badge height 10–480 mm.',target:'Choose 1–999 badges.',gap:'Choose a whole gap of 0–30 mm.'})[bad];
    $('answer').textContent='Check job settings';$('count').textContent='—';$('delta').textContent=$('error').textContent;
    $('rc').textContent=$('sc').textContent='–';$('method').textContent='Layout paused.';return;
  }
  if(Object.keys(data).some(k=>data[k]!==job[k])){
    save();
    if(typeof inputKey==='string')edit=historyStack.at(-1);
    if(data.W!==job.W||data.H!==job.H){
      const keep=new Set();
      for(const k of job.holes){
        const x=k%(job.W/10),y=Math.floor(k/(job.W/10));
        if(x<data.W/10&&y<data.H/10)keep.add(x+y*data.W/10);
      }
      job.holes=keep;cursor=[0,0];
    }
    Object.assign(job,data);
  }
  result=solve(job);render();
}
function render(){
  const {fixed,scout,exact}=result,{W,H,target}=job;
  const rows=mode==='rows';placed=rows?fixed:scout;
  const n=placed.length,turns=placed.filter(t=>t.rot).length;
  $('rows').setAttribute('aria-pressed',String(rows));$('scout').setAttribute('aria-pressed',String(!rows));
  $('rc').textContent=fixed.length;$('sc').textContent=scout.length;
  $('count').textContent=n+' / '+target;
  $('goal').textContent=target+(target===1?' badge?':' badges?');
  $('undo').disabled=!historyStack.length;$('clear').disabled=!job.holes.size;$('csv').disabled=!n;
  $('answer').textContent=n>=target?(n===target?'Target met':'Target met · '+(n-target)+' spare'):(target-n)+' short in this layout';
  document.querySelector('.outcome').classList.toggle('short',n<target);
  const more=scout.length-fixed.length;
  $('delta').textContent=rows?(more?'Try Scout for '+more+' more.':'Same count as Scout.'):(more?'+'+more+' over fixed rows':'Matches fixed rows')+' · '+turns+(turns===1?' turned badge':' turned badges');
  $('method').textContent=rows?'Best regular grid, including offset shifts.':(exact?'All grid combinations resolved.':'Best layout found across grid and staggered passes.');
  $('toprule').textContent=W+' mm';$('siderule').textContent=H+' mm';
  mount.style.setProperty('--ratio',W/H);
  board.setAttribute('viewBox','0 0 '+W+' '+H);
  let svg='<defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 10V0H10" fill="none" stroke="#577279" stroke-width=".45"/></pattern><pattern id="stripe" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="4" height="4" fill="#583c31"/><rect width="1.35" height="4" fill="#ff935d"/></pattern></defs><g>';
  svg+='<rect width="100%" height="100%" fill="url(#grid)"/>';
  for(const i of job.holes)svg+='<rect x="'+i%(W/10)*10+'" y="'+Math.floor(i/(W/10))*10+'" width="10" height="10" fill="url(#stripe)"/>';
  for(const [i,p] of placed.entries()){
    const r=Math.min(p.w,p.h),fs=Math.min(13,r*.42,p.w/(pad(i+1).length*.78));
    svg+='<g transform="translate('+p.x+' '+p.y+')"><rect width="'+p.w+'" height="'+p.h+'" fill="'+(p.rot?'#b4efca':'#8adbb4')+'" stroke="#103c3a" stroke-width=".52"/>';
    if(r>22)svg+='<path d="M4 9V4H9 M'+(p.w-4)+' '+(p.h-9)+'v5h-5" stroke="#2b775f" stroke-width=".7" fill="none"/>';
    if(r>24&&p.rot)svg+='<path d="M'+(p.w-5)+' 10v-3q0 -2 -2 -2h-4l2.2 -2.2m-2.2 2.2l2.2 2.2" stroke="#156149" stroke-width="1.1" fill="none"/>';
    svg+='<text x="'+p.w/2+'" y="'+(p.h/2+fs*.34)+'" fill="#0d453e" font-size="'+fs+'" font-weight="650" font-family="Menlo,monospace" text-anchor="middle">'+pad(i+1)+'</text></g>';
  }
  board.innerHTML=svg+'<rect id="mark" visibility="hidden" fill="#ffb766" fill-opacity=".52" stroke="#ffcf83" stroke-width=".95"/></g>';
  document.querySelector('tbody').innerHTML=placed.map((p,i)=>'<tr>'+[pad(i+1),p.x,p.y,p.w,p.h,p.rot?'90°':'0°'].map(a=>'<td>'+a+'</td>').join('')+'</tr>').join('');
  fit();$('location').textContent='Origin · top left';
}
function pos(e){
  const b=board.getBoundingClientRect();
  return [Math.max(0,Math.min(job.W/10-1,Math.floor((e.clientX-b.left)*job.W/b.width/10))),
    Math.max(0,Math.min(job.H/10-1,Math.floor((e.clientY-b.top)*job.H/b.height/10)))];
}
function region(a,b){
  return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0])+1,Math.abs(a[1]-b[1])+1];
}
function preview(a,b){
  const [x,y,w,h]=region(a,b),mark=$('mark');
  for(const [k,v] of Object.entries({x:x*10,y:y*10,width:w*10,height:h*10,visibility:'visible'}))mark.setAttribute(k,v);
  $('location').textContent=drag?(drag.erase?'Erase ':'Block ')+w*10+' × '+h*10+' mm':'X '+x*10+'  Y '+y*10+' mm';
}
function apply(a,b,erase){
  const [x,y,w,h]=region(a,b);save();
  for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)job.holes[erase?'delete':'add'](i+j*job.W/10);
  refresh();
}
function cancel(){drag=null;$('mark').setAttribute('visibility','hidden');$('location').textContent='Origin · top left'}
board.onpointerdown=e=>{
  if(!valid||e.button!==0||drag)return;
  cursor=pos(e);board.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,start:cursor,erase:job.holes.has(cursor[0]+cursor[1]*job.W/10)};preview(cursor,cursor);
};
board.onpointermove=e=>{if(!valid)return;if(drag&&e.pointerId===drag.id)preview(drag.start,pos(e));else if(!drag&&e.pointerType==='mouse')preview(pos(e),pos(e))};
board.onpointerleave=()=>{if(!drag)cancel()};
board.onpointerup=e=>{if(drag&&drag.id===e.pointerId){const {start,erase}=drag;drag=null;apply(start,pos(e),erase)}};
board.onpointercancel=board.onlostpointercapture=cancel;
board.onkeydown=e=>{
  if(!valid||drag)return;
  const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(e.key===' '){e.preventDefault();apply(cursor,cursor,job.holes.has(cursor[0]+cursor[1]*job.W/10))}
  else if(moves[e.key]){e.preventDefault();const [x,y]=moves[e.key];cursor=[Math.max(0,Math.min(job.W/10-1,cursor[0]+x)),Math.max(0,Math.min(job.H/10-1,cursor[1]+y))]}
  else return;preview(cursor,cursor);
};
board.onblur=()=>{if(!drag)cancel()};
$('clear').onclick=()=>{save();job.holes.clear();refresh()};
$('undo').onclick=()=>{if(historyStack.length){job=historyStack.pop();cursor=[0,0];sync()}};
for(const k of keys){
  $(k).oninput=()=>refresh(k);
  $(k).onblur=()=>{edit=null};
}
$('turn').onchange=refresh;
for(const key of ['rows','scout'])$(key).onclick=()=>{mode=key;render()};
$('reset').onclick=reset;
$('guide').onclick=$('more').onclick=()=>$('help').showModal();
$('csv').onclick=()=>{
  if(!valid||!placed.length)return;
  const data=['badge,x_mm,y_mm,width_mm,height_mm,rotation_deg,gap_mm,sheet_width_mm,sheet_height_mm,layout',...placed.map((p,i)=>[i+1,p.x,p.y,p.w,p.h,p.rot?90:0,job.gap,job.W,job.H,mode].join(','))].join('\r\n')+'\r\n';
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type:'text/csv'}));
  link.href=url;link.download='offcut-'+mode+'.csv';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);
};
$('print').onclick=()=>{if(valid){$('list').open=true;window.print()}};
window.onbeforeprint=window.onafterprint=fit;
reset();new ResizeObserver(fit).observe(mat);
