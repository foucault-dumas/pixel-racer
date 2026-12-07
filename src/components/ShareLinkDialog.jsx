/* eslint-disable react/prop-types -- Internal sharing dialog. */
import { useEffect,useRef,useState } from 'react';

export default function ShareLinkDialog({kind,link,onClose,onKeep}) {
  const dialog=useRef(null),input=useRef(null);
  const [copied,setCopied]=useState(false),[error,setError]=useState('');
  const personal=kind==='player';
  useEffect(()=>{
    const element=dialog.current;
    element.showModal();
    return ()=>element.close();
  },[]);
  async function copy() {
    setError('');
    try {await navigator.clipboard.writeText(link);setCopied(true);}
    catch {
      input.current.focus();input.current.select();
      setError('Copie automatique indisponible. Le lien est sélectionné : maintiens le doigt dessus puis choisis Copier, ou utilise Ctrl+C sur ordinateur.');
    }
  }
  return <dialog ref={dialog} className="paper-dialog link-dialog" aria-labelledby="share-link-title" onCancel={onClose}>
    <button className="dialog-close" aria-label="Fermer le lien" onClick={onClose}>×</button>
    <h2 id="share-link-title">{personal?'Ton lien personnel':'Inviter les copains'}</h2>
    <p>{personal?'Copie ce lien dans tes notes ou tes favoris pour retrouver ton Bic, même sur un autre appareil. Il est privé : ne l’envoie pas aux autres joueurs.':'Envoie ce lien aux copains pour qu’ils rejoignent la course avant le départ.'}</p>
    <label>{personal?'Lien personnel privé':'Lien d’invitation'}<input ref={input} readOnly value={link} onFocus={e=>e.target.select()}/></label>
    <button className="secondary" onClick={copy}>{copied?'Lien copié ✓':'Copier le lien'}</button>
    {copied&&<p role="status">{personal?'Lien copié. Colle-le maintenant dans tes notes ou tes favoris.':'Lien copié. Tu peux l’envoyer aux copains.'}</p>}
    {error&&<p className="editor-error" role="alert">{error}</p>}
    {personal&&<button className="secondary" onClick={onKeep}>J’ai gardé mon lien</button>}
    <button className="text-button" onClick={onClose}>Revenir à la course</button>
  </dialog>;
}
