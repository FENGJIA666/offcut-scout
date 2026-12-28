/* Offcut Scout. All coordinates are millimetres from the top left. */
(function(scope) {
'use strict';
const unit=10;
function solve(job){
  const {W,H,w,h,gap,turn,holes}=job;
  if(![W,H,w,h,gap].every(Number.isInteger)||W<40||H<40||W>480||H>320||W%10||H%10||Math.min(w,h)<10||Math.max(w,h)>480||gap<0||gap>30)throw Error('Check sheet, badge and spacing.');
  const cols=W/unit,rows=H/unit,total=cols*rows;
  const dead=new Uint8Array(total);
  for(const i of holes)if(Number.isInteger(i)&&i>=0&&i<total)dead[i]=1;
  const types=[{w,h,rot:false}]; if(turn&&w!==h)types.push({w:h,h:w,rot:true});
  const cand=[],at=Array.from({length:total},()=>[]);let fixed=[];
  for(const t of types){
    const bw=Math.ceil(t.w/unit),bh=Math.ceil(t.h/unit),pw=Math.ceil((t.w+gap)/unit),ph=Math.ceil((t.h+gap)/unit);
    const alignments=new Map();
    for(let y=0;y<=rows-bh;y++){
      col:for(let x=0;x<=cols-bw;x++){
        for(let dy=0;dy<bh;dy++)for(let dx=0;dx<bw;dx++)if(dead[(y+dy)*cols+x+dx])continue col;
        const k=x+y*cols;
        const p={x:x*unit,y:y*unit,w:t.w,h:t.h,rot:t.rot,i:x,j:y,pw,ph,k};
        at[k].push(p);cand.push(p);
        const origin=(x%pw)+':'+(y%ph);
        if(!alignments.has(origin))alignments.set(origin,[]);
        alignments.get(origin).push(p);
      }
    }
    for(const layout of alignments.values())if(layout.length>fixed.length)fixed=layout;
  }
  let best=fixed;
  // Every anchor is on the same lattice, so padding each right/bottom edge
  // models the minimum distance exactly. A margin may cross an unusable cell.
  function greedy(orders){
    const taken=new Uint8Array(total),result=[];
    option:for(const p of orders){
      const x2=Math.min(cols,p.i+p.pw),y2=Math.min(rows,p.j+p.ph);
      for(let y=p.j;y<y2;y++)for(let x=p.i;x<x2;x++)if(taken[y*cols+x])continue option;
      for(let y=p.j;y<y2;y++)taken.fill(1,y*cols+p.i,y*cols+x2);
      result.push(p);
    }
    if(result.length>best.length)best=result;
  }
  for(const vertical of [false,true]){
    for(const sx of [-1,1])for(const sy of [-1,1]){
      for(const pref of [1,-1]){
        const score=vertical?(p)=>sx*p.i*64+sy*p.j:(p)=>sy*p.j*64+sx*p.i;
        greedy(cand.sort((p,q)=>score(p)-score(q)||pref*(p.rot-q.rot)));
      }
    }
  }
  const greedyCount=best.length;
  let exact=false,work=0;
  // Small boards can also be exhaustively searched. Stop at a fixed budget.
  if(total<=100&&cand.length){
    const masks=Array(total).fill(0n);
    for(let k=0;k<total;k++)masks[k]=1n<<BigInt(k);
    for(const p of cand){
      let m=0n;
      for(let y=p.j;y<Math.min(rows,p.j+p.ph);y++)for(let x=p.i;x<Math.min(cols,p.i+p.pw);x++)m|=masks[y*cols+x];
      p.occ=m;
    }
    const memo=new Map(),used=[];
    function dfs(k,occ){
      if(++work>40000)return;
      while(k<total&&(!at[k].length||(occ&masks[k])))k++;
      if(k===total){if(used.length>best.length)best=used.slice();return}
      const key=(occ>>BigInt(k))<<7n|BigInt(k);
      if((memo.get(key)??-1)>=used.length)return;
      memo.set(key,used.length);
      for(const p of at[k])if(!(p.occ&occ)){used.push(p);dfs(k+1,occ|p.occ);used.pop()}
      dfs(k+1,occ);
    }
    dfs(0,0n);exact=work<=40000;
  } else if(!cand.length)exact=true;
  const tidy=xs=>xs.slice().sort((a,b)=>a.k-b.k).map(({x,y,w,h,rot})=>({x,y,w,h,rot}));
  return {fixed:tidy(fixed),scout:tidy(best),exact,greedyCount};
}
scope.solve=solve;
})(typeof module==='object'?module.exports:window);
