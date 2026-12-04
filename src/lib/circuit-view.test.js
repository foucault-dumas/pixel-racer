import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_SCALE, fullView, fitScale, worldAt, visibleBounds, navigationBounds, constrainView, zoomAt, framePoints, focusPoints, createBoardGesture } from './circuit-view.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} ≠ ${b}`);
const inside=(p,b)=>p.x>=b.left&&p.x<=b.right&&p.y>=b.top&&p.y<=b.bottom;
const size={width:800,height:500};
const context=(extra={})=>({size,view:{x:32,y:20,scale:30},bounds:navigationBounds(),draw:false,...extra});

test('the full circuit fits narrow portrait, landscape and desktop viewports',()=>{
  for(const size of [{width:290,height:480},{width:700,height:150},{width:1200,height:640}]) {
    const b=visibleBounds(fullView(size),size);
    for(const p of [{x:0,y:0},{x:64,y:40}])assert.ok(inside(p,b));
    const max=zoomAt(fullView(size),size,10000);
    assert.equal(max.scale,MAX_SCALE);
    assert.ok(max.scale/fitScale(size)>2,'fine selection must remain possible beyond 200%');
    near(1*max.scale,80); // A square has the same usable maximum size on any screen.
    assert.deepEqual(zoomAt(max,size,.0001),fullView(size));
  }
});

test('wheel zoom keeps the grid point under the cursor, including at the maximum',()=>{
  const anchor={x:505,y:280},view=context().view,before=worldAt(anchor,view,size);
  for(const factor of [1.35,10]) {
    const after=worldAt(anchor,zoomAt(view,size,factor,anchor),size);
    near(before.x,after.x);near(before.y,after.y);
  }
});

test('panning cannot lose the paper, but explicitly shown off-page destinations remain reachable',()=>{
  const far=constrainView({x:10000,y:-10000,scale:80},size);
  const b=visibleBounds(far,size);near(b.right,65);near(b.top,-1);
  const selected={x:73,y:-9},bounds=navigationBounds([null,selected]);
  const focused=framePoints([{x:61,y:3},selected],size,bounds);
  assert.ok(inside(selected,visibleBounds(focused,size)));
  assert.ok(inside({x:61,y:3},visibleBounds(focused,size)));
});

test('turn framing shows the previous point and choices only when calculation help is allowed',()=>{
  const p={id:3,position:{x:32,y:20},previous:{x:24,y:18},velocity:{x:8,y:2},penalty:0};
  const other={...p,id:1,position:{x:10,y:20}};
  const race={phase:'playing',players:[other,p],active:1},track={finish:{a:{x:30,y:3},b:{x:30,y:10}}};
  assert.deepEqual(focusPoints({race,track,id:3}),[p.previous,p.position]);
  const helped=focusPoints({race,track,id:3,showChoices:true});assert.equal(helped.length,11);
  assert.deepEqual(focusPoints({race,track,id:1,showChoices:true}),[other.previous,other.position]);
  for(const p of helped)assert.ok(inside(p,visibleBounds(framePoints(helped,size),size)));
  const selected={x:50,y:21};assert.ok(focusPoints({race,track,id:3,selected}).includes(selected));
  assert.deepEqual(focusPoints({race,track,id:8}),[track.finish.a,track.finish.b]);
});

test('tap coordinates remain exact after arbitrary pan and zoom on all viewport sizes',()=>{
  const point={x:28,y:19};
  for(const size of [{width:320,height:490},{width:1200,height:600}])for(const scale of [12,37,80]) {
    const c=context({size,view:{x:30,y:20,scale}}),g=createBoardGesture();
    const p={x:size.width/2+(point.x-30)*scale,y:size.height/2+(point.y-20)*scale};
    g.down(1,p,c);const result=g.up(1,p,c);
    near(result.tap.x,point.x);near(result.tap.y,point.y);
  }
});

test('a small finger tremor remains a tap; a drag never selects, even after returning to its origin',()=>{
  const c=context(),g=createBoardGesture(),p={x:400,y:250};
  g.down(1,p,c);g.move(1,{x:403,y:252},c);
  assert.ok(g.up(1,{x:403,y:252},c).tap);
  g.down(2,p,c);const moved=g.move(2,{x:470,y:250},c);
  assert.ok(moved.view.x<c.view.x);
  g.move(2,p,{...c,view:moved.view});assert.equal(g.up(2,p,c).tap,undefined);
  g.down(3,p,c);assert.equal(g.up(3,{x:470,y:250},c).tap,undefined);
});

test('pinching scales around the two fingers and follows their midpoint',()=>{
  const c=context(),g=createBoardGesture();
  g.down(1,{x:300,y:250},c);g.down(2,{x:500,y:250},c);
  const r=g.move(2,{x:600,y:250},c);
  near(r.view.scale,45);
  const anchor=worldAt({x:450,y:250},r.view,size);near(anchor.x,32);near(anchor.y,20);
  assert.equal(r.tap,undefined);
});

test('lifting either finger after a pinch cannot place a car; the remaining finger can still pan',()=>{
  for(const first of [1,2]) {
    let c=context();const g=createBoardGesture(),ps={1:{x:300,y:250},2:{x:500,y:250}};
    g.down(1,ps[1],c);g.down(2,ps[2],c);
    assert.equal(g.up(first,ps[first],c).tap,undefined);
    const last=first===1?2:1,next={...ps[last],x:ps[last].x+40};
    const r=g.move(last,next,c);assert.ok(r.view);c={...c,view:r.view};
    assert.equal(g.up(last,next,c).tap,undefined);
  }
});

test('a second finger discards pending ink without committing even its first point',()=>{
  const g=createBoardGesture(),c=context({draw:true});
  assert.equal(g.down(1,{x:300,y:250},c).stroke.length,1);
  assert.ok(g.move(1,{x:360,y:250},c).stroke.length>1);
  assert.deepEqual(g.down(2,{x:500,y:250},c).stroke,[]);
  const r=g.move(2,{x:550,y:250},c);assert.ok(r.view);assert.equal(r.commitStroke,undefined);
  assert.equal(g.up(2,{x:550,y:250},c).commitStroke,undefined);
  const done=g.up(1,{x:360,y:250},c);assert.equal(done.commitStroke,undefined);assert.equal(done.tap,undefined);
});

test('drawing commits a snapped stroke only on release and supports the paper edges',()=>{
  const g=createBoardGesture(),c=context({draw:true});
  const a={x:-1000,y:-1000},b={x:400,y:250};
  assert.equal(g.down(1,a,c).commitStroke,undefined);
  assert.equal(g.move(1,b,c).commitStroke,undefined);
  assert.deepEqual(g.up(1,b,c).commitStroke,[{x:0,y:0},{x:32,y:20}]);
});

test('pointer cancellation and resets from resize or turn changes never commit or select',()=>{
  for(const draw of [false,true]) {
    const g=createBoardGesture(),c=context({draw}),p={x:400,y:250};
    g.down(1,p,c);const r=g.up(1,p,c,true);assert.deepEqual(r,{stroke:[]});
    assert.equal(g.up(1,p,c,true),null);
    g.down(2,p,c);g.reset();assert.equal(g.up(2,p,c),null);
  }
});
