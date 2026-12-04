import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { constrainView, createBoardGesture, fitScale, focusPoints, framePoints, fullView, navigationBounds, zoomAt } from '../lib/circuit-view';

export default function useCircuitView({svgRef,track,race,player,viewerId,canPlay,help,selected,moves,editing,tool,notebook,selectPoint,onDrawStroke,keyboard}) {
  const [size,setSize]=useState({width:640,height:400});
  const [view,setView]=useState(()=>fullView({width:640,height:400}));
  const [mode,setMode]=useState('all'),[inspected,setInspected]=useState(null);
  const [navigate,setNavigate]=useState(false),[stroke,setStroke]=useState([]);
  const gesture=useRef(createBoardGesture()),modeRef=useRef('all'),latest=useRef(null);
  const focusId=viewerId??player?.id;
  const bounds=navigationBounds([...(help?moves:[]),selected]);
  latest.current={view,size,bounds,track,race,focusId,help,selected,canPlay,editing,tool,navigate,selectPoint,onDrawStroke,keyboard};
  function changeMode(next,id=null){modeRef.current=next;setMode(next);setInspected(id);}
  function apply(next){const c=latest.current;const v=constrainView(next,c.size,c.bounds);latest.current.view=v;setView(v);}
  function cancelGesture(){gesture.current.reset();setStroke([]);}
  function focus(id=latest.current.focusId,own=true) {
    cancelGesture();const c=latest.current;
    changeMode(own?'turn':'player',id);
    apply(framePoints(focusPoints({race:c.race,track:c.track,id,showChoices:own&&c.help&&c.canPlay,selected:own?c.selected:null}),c.size,c.bounds));
  }
  function fit(){cancelGesture();changeMode('all');apply(fullView(latest.current.size));}
  function zoom(factor,anchor){cancelGesture();changeMode('manual');const c=latest.current;apply(zoomAt(c.view,c.size,factor,anchor,c.bounds));}
  function pan(dx,dy){cancelGesture();changeMode('manual');const c=latest.current;apply({...c.view,x:c.view.x+dx/c.view.scale,y:c.view.y+dy/c.view.scale});}
  function jump(p){cancelGesture();changeMode('manual');apply({...latest.current.view,...p});}
  const actions=useRef(null);actions.current={focus,fit,zoom,pan,apply,cancelGesture};
  useLayoutEffect(()=>{
    const svg=svgRef.current;
    const observer=new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect;if(!width||!height)return;
      const c=latest.current,nextSize={width,height};
      let next={...c.view,scale:c.view.scale/fitScale(c.size)*fitScale(nextSize)};
      if(modeRef.current==='all')next=fullView(nextSize);
      if(modeRef.current==='turn')next=framePoints(focusPoints({race:c.race,track:c.track,id:c.focusId,showChoices:c.help&&c.canPlay,selected:c.selected}),nextSize,c.bounds);
      actions.current.cancelGesture();latest.current.size=nextSize;setSize(nextSize);
      actions.current.apply(next);
    });
    observer.observe(svg);return ()=>observer.disconnect();
  },[svgRef]);
  const hadRace=useRef(false);
  const target=race?.players.find(p=>p.id===focusId);
  const focusKey=JSON.stringify([focusId,target?.position,target?.previous,target?.turns,race?.phase,canPlay,help]);
  const turnKey=`${player?.id}:${player?.turns}:${race?.phase}`;
  useEffect(()=>{actions.current.cancelGesture();},[turnKey,editing,tool,notebook,navigate]);
  useEffect(()=>{
    const started=!!latest.current.race;
    if(started&&(!hadRace.current||modeRef.current==='turn'))actions.current.focus();
    if(!started&&hadRace.current)actions.current.fit();
    hadRace.current=started;
  },[focusKey]);
  useEffect(()=>{if(!latest.current.race)actions.current.fit();setNavigate(false);},[notebook]);
  const previousSelection=useRef(null);
  useEffect(()=>{
    // Side-panel/keyboard selections can lie beyond the visible paper. An
    // explicit selection may reveal that point, even with calculation help off.
    if(selected && (selected.x!==previousSelection.current?.x || selected.y!==previousSelection.current?.y)) {
      const c=latest.current,halfX=c.size.width/(2*c.view.scale),halfY=c.size.height/(2*c.view.scale);
      if(Math.abs(selected.x-c.view.x)>halfX-1 || Math.abs(selected.y-c.view.y)>halfY-1)
        actions.current.apply({...c.view,x:selected.x,y:selected.y});
    }
    previousSelection.current=selected;
  },[selected]);
  useEffect(()=>{
    const svg=svgRef.current;let safari=null;
    const location=e=>{const r=svg.getBoundingClientRect();return {x:Number.isFinite(e.clientX)?e.clientX-r.left:r.width/2,y:Number.isFinite(e.clientY)?e.clientY-r.top:r.height/2};};
    const wheel=e=>{e.preventDefault();if(safari)return;const amount=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?latest.current.size.height:1);actions.current.zoom(Math.exp(-Math.max(-100,Math.min(100,amount))*.008),location(e));};
    const begin=e=>{e.preventDefault();safari={scale:1,anchor:location(e)};actions.current.cancelGesture();};
    const pinch=e=>{e.preventDefault();if(safari&&e.scale>0){actions.current.zoom(e.scale/safari.scale,safari.anchor);safari.scale=e.scale;}};
    const end=e=>{e.preventDefault();safari=null;};
    svg.addEventListener('wheel',wheel,{passive:false});
    svg.addEventListener('gesturestart',begin,{passive:false});svg.addEventListener('gesturechange',pinch,{passive:false});svg.addEventListener('gestureend',end,{passive:false});
    return ()=>{svg.removeEventListener('wheel',wheel);svg.removeEventListener('gesturestart',begin);svg.removeEventListener('gesturechange',pinch);svg.removeEventListener('gestureend',end);};
  },[svgRef]);
  function context(){const c=latest.current;return {...c,draw:c.editing&&c.tool!=='finish'&&!c.navigate};}
  function location(e){const r=svgRef.current.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
  function consume(result){
    if(!result)return;
    if(result.stroke)setStroke(result.stroke);
    if(result.view){changeMode('manual');apply(result.view);}
    if(result.commitStroke)latest.current.onDrawStroke?.(result.commitStroke);
    if(result.tap){const c=latest.current;if(c.editing&&c.navigate)return;let {x,y}=result.tap;x=Math.round(x);y=Math.round(y);if(c.editing){x=Math.max(0,Math.min(64,x));y=Math.max(0,Math.min(40,y));}c.selectPoint({x,y});}
  }
  function onKeyDown(e){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const steps={ArrowLeft:[-80,0],ArrowRight:[80,0],ArrowUp:[0,-80],ArrowDown:[0,80]};
    if(e.shiftKey&&steps[e.key]){e.preventDefault();pan(...steps[e.key]);}
    else if(['+','='].includes(e.key)){e.preventDefault();zoom(1.35);}
    else if(e.key==='-'){e.preventDefault();zoom(1/1.35);}
    else if(e.key==='0'){e.preventDefault();fit();}
    else if(e.key.toLowerCase()==='f'){e.preventDefault();focus();}
    else latest.current.keyboard(e);
  }
  const pointerHandlers={
    onPointerDown:e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);consume(gesture.current.down(e.pointerId,location(e),context()));},
    onPointerMove:e=>consume(gesture.current.move(e.pointerId,location(e),context())),
    onPointerUp:e=>consume(gesture.current.up(e.pointerId,location(e),context())),
    onPointerCancel:e=>consume(gesture.current.up(e.pointerId,location(e),context(),true)),
    onLostPointerCapture:e=>consume(gesture.current.up(e.pointerId,location(e),context(),true)),
    onKeyDown,
  };
  return {view,size,mode,inspected,stroke,navigate,setNavigate,focus,fit,zoom,pan,jump,pointerHandlers};
}
