/* eslint-disable react/prop-types -- Shared compact race controls. */
export default function RaceDock({player,winner,canPlay,phase,selected,moveCheck,disabled,onCommit,onDetails,busy,error,panelOpen}) {
  const message=error || (winner?`${winner.name} gagne !`:!canPlay?`À ${player.name} de jouer`:phase==='placement'?'Choisis ta place de départ':selected?(moveCheck?.valid?`Point ${selected.x} · ${selected.y}${moveCheck.crash?' · sortie de piste, quatre coups au ralenti':''}`:moveCheck?.reason):player.penalty?`Encore ${player.penalty} coup${player.penalty>1?'s':''} au ralenti : un carreau maximum.`:'Touche une intersection pour choisir ton coup.');
  return <div className="race-dock">
    <p role="status" className={error||moveCheck?.crash?'dock-warning':''}>{canPlay&&!winner&&!error&&<strong style={{color:player.color}}>{player.name} · </strong>}{message}</p>
    <div><button className="secondary" aria-expanded={panelOpen} aria-controls="race-options" onClick={onDetails}>Course et options</button>{canPlay&&!winner&&<button className="primary" style={{background:player.color}} disabled={disabled} onClick={onCommit}>{busy?'Enregistrement…':phase==='placement'?'Poser mon Bic':moveCheck?.crash?'Confirmer la sortie':'Confirmer mon coup'}</button>}</div>
  </div>;
}
