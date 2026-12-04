import { COLS, ROWS, choices } from './racing.js';

export const MAX_SCALE = 80; // CSS pixels per square, independent of screen size.
export const pageBounds = {left:-1,top:-1,right:COLS+1,bottom:ROWS+1};
export const fitScale = size => Math.min(size.width/(COLS+2),size.height/(ROWS+2));
export const fullView = size => ({x:COLS/2,y:ROWS/2,scale:fitScale(size)});
export const worldAt = (p,view,size) => ({x:view.x+(p.x-size.width/2)/view.scale,y:view.y+(p.y-size.height/2)/view.scale});
export function visibleBounds(view,size) {
  return {left:view.x-size.width/(2*view.scale),top:view.y-size.height/(2*view.scale),right:view.x+size.width/(2*view.scale),bottom:view.y+size.height/(2*view.scale)};
}
export function navigationBounds(points=[]) {
  const bounds={...pageBounds};
  for(const p of points.filter(Boolean)) {
    bounds.left=Math.min(bounds.left,p.x-2);bounds.right=Math.max(bounds.right,p.x+2);
    bounds.top=Math.min(bounds.top,p.y-2);bounds.bottom=Math.max(bounds.bottom,p.y+2);
  }
  return bounds;
}
export function constrainView(view,size,bounds=pageBounds) {
  const scale=Math.max(fitScale(size),Math.min(MAX_SCALE,view.scale));
  const constrain=(center,span,lo,hi)=>span>=hi-lo?(lo+hi)/2:Math.max(lo+span/2,Math.min(hi-span/2,center));
  return {x:constrain(view.x,size.width/scale,bounds.left,bounds.right),y:constrain(view.y,size.height/scale,bounds.top,bounds.bottom),scale};
}
export function zoomAt(view,size,factor,anchor={x:size.width/2,y:size.height/2},bounds=pageBounds) {
  const p=worldAt(anchor,view,size),scale=Math.max(fitScale(size),Math.min(MAX_SCALE,view.scale*factor));
  return constrainView({x:p.x-(anchor.x-size.width/2)/scale,y:p.y-(anchor.y-size.height/2)/scale,scale},size,bounds);
}
export function framePoints(points,size,bounds=pageBounds) {
  const valid=points.filter(Boolean);
  if(!valid.length)return fullView(size);
  const xs=valid.map(p=>p.x),ys=valid.map(p=>p.y);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  return constrainView({x:(left+right)/2,y:(top+bottom)/2,scale:Math.min(size.width/Math.max(12,right-left+6),size.height/Math.max(10,bottom-top+6))},size,bounds);
}
export function focusPoints({race,track,id,showChoices=false,selected=null}) {
  const p=race?.players.find(p=>p.id===id);
  if(!p?.position)return track.finish?[track.finish.a,track.finish.b]:[];
  const points=[p.previous,p.position];
  if(showChoices && race.phase==='playing' && race.players[race.active].id===id)points.push(...choices(p));
  if(selected)points.push(selected);
  return points.filter(Boolean);
}

// Pointer intents are separate from the game: navigating never emits a move.
// Drawing is buffered until release, so adding a second finger cancels the
// entire pending stroke without touching the existing circuit.
export function createBoardGesture() {
  const pointers=new Map();
  let session=null,base=null;
  const midpoint=()=>{
    const a=[...pointers.values()];
    return a.length>1?{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2}:a[0];
  };
  const distance=()=>{const a=[...pointers.values()];return a.length>1?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0;};
  function rebase(context){base={view:context.view,size:context.size,mid:midpoint(),distance:distance()};}
  function sample(p,context) {
    const w=worldAt(p,context.view,context.size);
    const q={x:Math.max(0,Math.min(COLS,Math.round(w.x))),y:Math.max(0,Math.min(ROWS,Math.round(w.y)))};
    const last=session.stroke.at(-1);
    if(!last || last.x!==q.x || last.y!==q.y)session.stroke.push(q);
  }
  return {
    down(id,p,context) {
      if(!pointers.size)session={start:p,draw:context.draw,blocked:false,moved:false,stroke:[]};
      pointers.set(id,p);
      if(pointers.size>1){session.blocked=true;session.draw=false;session.stroke=[];}
      else if(session.draw)sample(p,context);
      rebase(context);
      return {stroke:[...session.stroke]};
    },
    move(id,p,context) {
      if(!pointers.has(id)||!session)return null;
      pointers.set(id,p);
      if(Math.hypot(p.x-session.start.x,p.y-session.start.y)>7)session.moved=true;
      if(session.draw){sample(p,context);return {stroke:[...session.stroke]};}
      if(!session.moved && !session.blocked)return null;
      session.blocked=true;
      const mid=midpoint(),ratio=pointers.size>1&&base.distance?distance()/base.distance:1;
      const scale=Math.max(fitScale(context.size),Math.min(MAX_SCALE,base.view.scale*ratio));
      const anchor=worldAt(base.mid,base.view,base.size);
      return {view:constrainView({x:anchor.x-(mid.x-context.size.width/2)/scale,y:anchor.y-(mid.y-context.size.height/2)/scale,scale},context.size,context.bounds),stroke:[]};
    },
    up(id,p,context,cancel=false) {
      if(!pointers.has(id)||!session)return null;
      if(cancel){session.blocked=true;session.draw=false;session.stroke=[];}
      if(Math.hypot(p.x-session.start.x,p.y-session.start.y)>7)session.moved=true;
      pointers.delete(id);
      if(pointers.size){session.blocked=true;rebase(context);return {stroke:[]};}
      let result={stroke:[]};
      if(session.draw&&!session.blocked){sample(p,context);result.commitStroke=[...session.stroke];}
      else if(!session.blocked&&!session.moved)result.tap=worldAt(p,context.view,context.size);
      session=null;base=null;return result;
    },
    reset(){pointers.clear();session=null;base=null;},
  };
}
