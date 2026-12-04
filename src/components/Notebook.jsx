/* eslint-disable react/prop-types -- Internal view receives the typed-by-contract game state. */
import { useRef } from 'react';
import { COLS, ROWS, point, inspectMove } from '../lib/racing';
import { fitScale, MAX_SCALE, visibleBounds } from '../lib/circuit-view';
import useCircuitView from './useCircuitView';
const points = ps => ps.map(p=>`${p.x},${p.y}`).join(' ');
const path = ps => ps.length?`M${ps.map(p=>`${p.x} ${p.y}`).join('L')}Z`:'';

function Car({player,index,active,tangent}) {
  let direction=tangent;
  // Keep the last heading when waiting or stopping against a wall.
  for(let i=player.path.length-1;i>0;i--) {
    const dx=player.path[i].x-player.path[i-1].x,dy=player.path[i].y-player.path[i-1].y;
    if(dx || dy){direction={x:dx,y:dy};break;}
  }
  const angle=Math.atan2(direction.y,direction.x)*180/Math.PI;
  return <g className="player-car" transform={`translate(${player.position.x} ${player.position.y})`} style={{color:player.color}} pointerEvents="none" aria-hidden="true">
    {active && <circle r=".48" fill="none" stroke="currentColor" strokeWidth=".045" opacity=".45"/>}
    <g transform={`rotate(${angle})`} stroke="currentColor" strokeWidth=".075" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-.27 -.24h.14m.22 0h.14M-.27 .24h.14m.22 0h.14" strokeWidth=".1"/>
      <path d="M-.35 -.19Q-.4 0-.35 .19L.19 .2Q.36 .2 .42 .1V-.1Q.36-.2 .19-.2Z" fill="#fbf8ee"/>
      <path d="M.1-.15L.19-.12V.12L.1 .15ZM-.21-.14L-.16-.16V.16L-.21 .14Z" fill="currentColor" fillOpacity=".3" strokeWidth=".045"/>
      <circle r=".065" fill="currentColor" stroke="none"/>
    </g>
    <text x=".65" y="-.6" className="player-number" fill="currentColor">{index+1}</text>
  </g>;
}

export default function Notebook({track,race,player,phase,error,editing,tool,draft,notebook,help,selected,moveCheck,moves,center,startNodes,selectPoint,keyboard,tangent,viewerId,canPlay=true,onDrawStroke}) {
  const svgRef=useRef(null);
  const camera=useCircuitView({svgRef,track,race,player,viewerId,canPlay,help,selected,moves,editing,tool,notebook,selectPoint,onDrawStroke,keyboard});
  const frame=visibleBounds(camera.view,camera.size),liveDraft=[...draft,...camera.stroke];
  const zoom=Math.round(camera.view.scale/fitScale(camera.size)*100);
  const own=race?.players.find(p=>p.id===(viewerId??player?.id));
  const mid=track.finish?point((track.finish.a.x+track.finish.b.x)/2,(track.finish.a.y+track.finish.b.y)/2):null;
  return <section className="notebook" aria-label="Cahier de course">
    <div className="binding" aria-hidden="true">{Array.from({length:10},(_,i)=><i key={i}/>)}</div>
    <div className="page-heading"><span>Cahier de courses <b>n° {String(notebook).padStart(2,'0')}</b></span><span className="page-status">{phase==='setup'?editing?'Le coin dessin':'Avant la récré':phase==='placement'?'Sur la ligne':phase==='finished'?'Le dernier mot':`Manche ${Math.min(...race.players.map(p=>p.turns))+1}`}</span></div>
    {race && <nav className="camera-players" aria-label="Cadrer une voiture sans changer le tour">{race.players.map(p=><button key={p.id} type="button" style={{'--pen':p.color}} title={`Voir ${p.name}${p.id===player.id?' · à son tour':''}`} aria-label={`Voir la voiture de ${p.name}${p.id===player.id?' · joueur actif':''}`} aria-pressed={['turn','player'].includes(camera.mode)&&camera.inspected===p.id} onClick={()=>camera.focus(p.id,false)}><i className="ink-dot"/><span>{p.name}</span>{p.id===player.id&&<b aria-hidden="true">←</b>}</button>)}</nav>}
    {editing && <div className="camera-editor"><button aria-pressed={!camera.navigate} onClick={()=>camera.setNavigate(false)}>{tool==='finish'?'Poser le départ':'Tracer'}</button><button aria-pressed={camera.navigate} onClick={()=>camera.setNavigate(true)}>Déplacer la vue</button><span>Deux doigts pour déplacer et zoomer.</span></div>}
    <div className="board-viewport">
      <svg ref={svgRef} className={`board ${editing&&!camera.navigate?'drawing':''}`} viewBox={`${frame.left} ${frame.top} ${frame.right-frame.left} ${frame.bottom-frame.top}`} tabIndex={0} role="application" aria-label="Circuit sur petits carreaux. Cliquer pour choisir, glisser pour déplacer, pincer ou utiliser la molette pour zoomer. Clavier : plus et moins pour zoomer, zéro pour tout voir, F pour mon coup, Maj et flèches pour déplacer la vue. Flèches pour choisir un point, Entrée pour jouer, Échap pour annuler." {...camera.pointerHandlers}>
        <defs>
          <pattern id="squares" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#9cbeda" strokeWidth=".028"/></pattern>
          <pattern id="major-squares" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="url(#squares)"/><path d="M5 0H0V5" fill="none" stroke="#8aaecb" strokeWidth=".035"/></pattern>
          <marker id="direction-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="#3e506b" strokeWidth="1.5"/></marker>
        </defs>
        <rect width={COLS} height={ROWS} fill="url(#major-squares)"/><path d="M3 0V40" stroke="#d78b8d" strokeWidth=".07" opacity=".7"/>
        {!error && <path d={`${path(track.outer)} ${path(track.inner)}`} fill="#faf7e9" fillOpacity=".55" fillRule="evenodd"/>}
        {[track.outer,track.inner].map((poly,i)=><polygon key={i} points={points(poly)} className="track-border"/>)}
        {editing&&liveDraft.length>0 && <><polyline points={points(liveDraft)} className="draft-border"/>{liveDraft.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r=".15" fill="#b34b4c"/>)}</>}
        {track.finish && <g>
          <line x1={track.finish.a.x} y1={track.finish.a.y} x2={track.finish.b.x} y2={track.finish.b.y} stroke="#313e56" strokeWidth=".35"/>
          <line x1={track.finish.a.x} y1={track.finish.a.y} x2={track.finish.b.x} y2={track.finish.b.y} stroke="#faf7ed" strokeWidth=".2" strokeDasharray=".5 .5"/>
          <path d={`M${mid.x-tangent.x*1.7} ${mid.y-tangent.y*1.7}l${tangent.x*3.4} ${tangent.y*3.4}`} stroke="#3e506b" strokeWidth=".12" fill="none" markerEnd="url(#direction-arrow)"/>
          <text x={track.finish.a.x+.6} y={track.finish.a.y-1} className="board-note">départ / arrivée</text>
        </g>}
        {!race&&!editing && <g aria-hidden="true"><text x="24" y="20" className="board-title">Le circuit de la récré</text><text x="25" y="22.5" className="board-subtitle">On n’a pas fini de tourner.</text><path d="M25 24Q34 24.7 43 23.8" stroke="#8a9aad" strokeWidth=".08" fill="none"/></g>}
        {race?.players.map(p=><g key={p.id} style={{color:p.color}}>
          <polyline points={points(p.path)} fill="none" stroke="currentColor" strokeWidth=".14" strokeLinejoin="round" strokeLinecap="round"/>
          {p.path.map((q,i)=><circle key={i} cx={q.x} cy={q.y} r=".105" fill="currentColor"/>)}
          {p.crashes.map((q,i)=><path key={i} d={`M${q.x-.3} ${q.y-.3}l.6 .6m0 -.6l-.6 .6`} stroke="currentColor" strokeWidth=".13"/>)}
          {p.previous && <circle cx={p.previous.x} cy={p.previous.y} r=".27" fill="#fbf8ee" stroke="currentColor" strokeWidth=".1"/>}
        </g>)}
        {race?.players.map((p,index)=>p.position && <Car key={p.id} player={p} index={index} active={p.id===player.id} tangent={tangent}/>)}
        {startNodes.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r=".3" fill={player.color} fillOpacity=".22" stroke={player.color} strokeWidth=".07"/>)}
        {help&&center && <g style={{color:player.color}}>
          <line x1={player.position.x} y1={player.position.y} x2={center.x} y2={center.y} stroke="currentColor" opacity=".5" strokeWidth=".1" strokeDasharray=".25 .2"/>
          {moves.map((p,i)=>{const check=inspectMove(race,p,track);return <circle key={i} cx={p.x} cy={p.y} r=".23" fill={check.crash?'#b85241':'currentColor'} fillOpacity={check.valid?'.16':'.03'} stroke={check.crash?'#b85241':'currentColor'} strokeWidth=".065" strokeDasharray={check.crash?'.1 .1':undefined}/>;})}
          <path d={`M${center.x-.35} ${center.y}h.7m-.35 -.35v.7`} stroke="currentColor" strokeWidth=".08"/>
        </g>}
        {selected && <g>{phase==='playing' && <line x1={player.position.x} y1={player.position.y} x2={selected.x} y2={selected.y} stroke={moveCheck?.crash?'#b85241':player.color} strokeDasharray=".18 .13" strokeWidth=".14"/>}<circle cx={selected.x} cy={selected.y} r=".47" fill="none" stroke={player?.color??'#234eac'} strokeWidth=".12"/></g>}
      </svg>
      <button className="circuit-minimap" aria-label="Miniature du circuit. Cliquer pour déplacer la vue ; Entrée pour tout voir." onClick={e=>{if(e.detail===0){camera.fit();return;}const r=e.currentTarget.querySelector('svg').getBoundingClientRect();camera.jump({x:(e.clientX-r.left)/r.width*COLS,y:(e.clientY-r.top)/r.height*ROWS});}}><svg viewBox={`0 0 ${COLS} ${ROWS}`} aria-hidden="true"><rect width={COLS} height={ROWS} fill="#fbf8ee"/>{[track.outer,track.inner].map((poly,i)=><polygon key={i} points={points(poly)} fill="none" stroke="#334d75" strokeWidth=".65"/>)}{race?.players.filter(p=>p.position).map(p=><circle key={p.id} cx={p.position.x} cy={p.position.y} r="1.2" fill={p.color}/>)}<rect x={frame.left} y={frame.top} width={frame.right-frame.left} height={frame.bottom-frame.top} fill="#234eac" fillOpacity=".1" stroke="#234eac" strokeWidth=".65"/></svg></button>
    </div>
    <div className="page-footer camera-toolbar">
      <button className="camera-fit" aria-label="Tout le circuit" aria-pressed={camera.mode==='all'} onClick={camera.fit}><span className="camera-full-label">Tout le circuit</span><span className="camera-short-label">Circuit</span></button>
      {race && <button aria-pressed={camera.mode==='turn'} onClick={()=>camera.focus()}>{canPlay?'Mon coup':own?.position?'Ma voiture':'Mon départ'}</button>}
      <div className="zoom"><button aria-label="Dézoomer" disabled={zoom<=100} onClick={()=>camera.zoom(1/1.35)}>−</button><span className="zoom-value" aria-label="Niveau de zoom">{zoom} %</span><button aria-label="Zoomer" disabled={camera.view.scale>=MAX_SCALE} onClick={()=>camera.zoom(1.35)}>+</button></div>
      <details className="camera-pan"><summary aria-label="Commandes de déplacement de la vue" title="Déplacer la vue">✥</summary><div><button aria-label="Vue vers le haut" onClick={()=>camera.pan(0,-100)}>↑</button><button aria-label="Vue vers la gauche" onClick={()=>camera.pan(-100,0)}>←</button><button aria-label="Vue vers la droite" onClick={()=>camera.pan(100,0)}>→</button><button aria-label="Vue vers le bas" onClick={()=>camera.pan(0,100)}>↓</button></div></details>
    </div>
  </section>;
}
