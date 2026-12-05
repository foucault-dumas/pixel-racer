/* eslint-disable react/prop-types -- Internal callback. */
import { useState } from 'react';
import { parsePersonalLink } from '../lib/online';
export default function RecoverCourse({onRecover}) {
  const [link,setLink]=useState(''),[error,setError]=useState('');
  return <details className="recover-course"><summary>Retrouver ma course avec mon lien personnel</summary><form onSubmit={e=>{e.preventDefault();try {onRecover(parsePersonalLink(link));}catch(e){setError(e.message);}}}><label className="online-name">Mon lien personnel<input value={link} onChange={e=>setLink(e.target.value)} required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Colle le lien que tu as gardé"/></label><button className="secondary" disabled={!link.trim()}>Retrouver mon Bic ↗</button>{error&&<p role="alert">{error}</p>}</form></details>;
}
