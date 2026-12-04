/* eslint-disable react/prop-types -- Internal callback only. */
export default function Rules({close}) {
  return <>
    <button className="dialog-close" aria-label="Fermer les règles" onClick={close}>×</button><p className="eyebrow">À RECOPIER DANS LA MARGE</p><h2>La règle du dernier trait.</h2>
    <p>Chacun son Bic, chacun son tour. Le premier à faire un tour complet et franchir l’arrivée dans le sens de la flèche gagne.</p>
    <ol className="rules-list">
      <li><strong>Place-toi et joue dans la foulée.</strong>Chacun choisit un point de départ différent, même si le précédent a déjà avancé. Puis joue immédiatement ton premier coup : un carreau maximum, diagonales comprises. Ensuite seulement, passe le Bic au suivant.</li>
      <li><strong>Ensuite, reporte ton dernier trait.</strong>Prolonge ton déplacement à l’identique : c’est le point d’inertie. Choisis ce point ou l’un de ses huit voisins. Clique, puis confirme ton trait.</li>
      <li><strong>Les traits se croisent, les points non.</strong>Tu peux traverser une ancienne trajectoire, mais pas finir sur une voiture. Le point au centre de ta voiture indique ta position exacte ; le petit cercle vide marque ta position précédente.</li>
      <li><strong>Le bord ? Quatre coups au ralenti.</strong>Le bord de la feuille peut servir de mur extérieur. Toucher ou traverser un bord te replace dans la piste, juste avant la sortie. Tu repars à l’arrêt, puis avances d’un carreau maximum pendant tes quatre prochains coups.</li>
      <li><strong>Un vrai tour, dans le bon sens.</strong>Repasser le départ tout de suite ou couper par l’intérieur ne compte pas. Tu dois dépasser la ligne, pas simplement t’y arrêter.</li>
    </ol>
    <p className="small-note">Pince ou utilise la molette pour zoomer ; glisse pour déplacer la vue. « Mon coup » cadre ta voiture et le coup à préparer ; « Tout le circuit » retrouve la vue d’ensemble. Touche un prénom pour regarder sa voiture, sans changer le tour. Un toucher choisit un point : confirme ensuite pour jouer.</p>
    <p className="small-note">Dans l’éditeur, choisis « Tracer » pour dessiner ou « Déplacer la vue » pour naviguer. Deux doigts déplacent et zooment toujours, sans tracer.</p>
    <p className="small-note">Clavier, quand le cahier a le focus : + et − pour zoomer, 0 pour tout voir, F pour mon coup, Maj + flèches pour déplacer la vue. Les flèches seules choisissent un point, Entrée confirme et Échap annule la sélection.</p><button className="primary" onClick={close}>J’ai retrouvé le coup de main ↗</button>
  </>;
}
