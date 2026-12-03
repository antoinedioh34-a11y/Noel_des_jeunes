import Link from "next/link";

export default function ConditionsPage() {
  return (
    <main className="site-bg min-h-screen px-5 py-14 text-slate-200">
      <article className="glass-card mx-auto max-w-3xl rounded-3xl p-6 sm:p-10">
        <Link href="/" className="text-sm text-[#e9cf83]">← Retour à l’accueil</Link>
        <h1 className="serif mt-7 text-3xl font-bold text-white">Conditions d’achat et d’utilisation</h1>
        <div className="mt-6 space-y-4 text-sm leading-7 text-slate-300">
          <p>Chaque ticket donne droit à une entrée à la soirée Noël des jeunes du 26 décembre à 20h, à la Paroisse Saint Joseph Ouvrier de Sibassor.</p>
          <p>Un ticket est nominatif et ne peut être utilisé qu’une seule fois. Le QR code est vérifié à l’entrée. Le détenteur doit pouvoir présenter son ticket numérique ou imprimé.</p>
          <p>Le montant de la commande est affiché avant l’ouverture du lien marchand Wave. La commande reste en attente jusqu’à vérification effective du paiement. Une redirection ou une capture d’écran ne constitue pas une preuve de paiement. Les tickets ne sont générés qu’après confirmation.</p>
          <p>En cas de difficulté, contactez les organisateurs de la paroisse. Les informations personnelles collectées sont utilisées pour traiter la commande et vérifier l’accès à l’événement.</p>
        </div>
      </article>
    </main>
  );
}
