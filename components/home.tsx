"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import {
  ArrowDown, ArrowRight, CalendarDays, Check, Clock3, Crown, MapPin, Menu,
  Minus, Plus, ShieldCheck, Sparkles, Ticket, UtensilsCrossed, X,
} from "lucide-react";

type TicketType = { id: string; name: string; price: number; active?: boolean };
type EventInfo = { title: string; description: string; eventDate: string; location: string; contactPhone: string };
type Person = { firstName: string; lastName: string; phone: string };
const money = (value: number) => new Intl.NumberFormat("fr-FR").format(value);

function Countdown({ eventDate }: { eventDate: string }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const target = new Date(eventDate).getTime();
    const update = () => setRemaining(Math.max(0, target - Date.now()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [eventDate]);
  const chunks = useMemo(() => {
    if (remaining === null) return [0, 0, 0, 0];
    const seconds = Math.floor(remaining / 1000);
    return [Math.floor(seconds / 86400), Math.floor((seconds % 86400) / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
  }, [remaining]);
  return (
    <div className="flex items-center justify-center gap-2 sm:gap-3" aria-label="Compte à rebours avant l'événement">
      {chunks.map((value, index) => (
        <div key={index} className="glass-card w-[65px] rounded-xl px-2 py-2.5 text-center sm:w-[78px] sm:rounded-2xl sm:py-3">
          <div className="serif text-2xl font-bold text-[#f2d783] sm:text-3xl">{String(value).padStart(2, "0")}</div>
          <div className="mt-1 text-[9px] uppercase tracking-[.15em] text-slate-400 sm:text-[10px]">{["Jours", "Heures", "Min", "Sec"][index]}</div>
        </div>
      ))}
    </div>
  );
}

function Snow() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => (
        <span key={i} className="snowflake" style={{
          left: `${(i * 47 + 9) % 100}%`, fontSize: `${7 + (i % 5) * 2}px`,
          animationDuration: `${13 + (i % 8) * 2}s`, animationDelay: `${-i * 1.7}s`,
        }}>✦</span>
      ))}
    </div>
  );
}

export default function Home() {
  const reduce = useReducedMotion();
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>([]);
  const [configNotice, setConfigNotice] = useState("");
  const [eventInfo, setEventInfo] = useState<EventInfo>({
    title: "Noël des jeunes",
    description: "Le Noël des jeunes de la Paroisse Saint Joseph Ouvrier de Sibassor est un moment privilégié de rencontre, de fraternité, de joie et de partage. Venez vivre une soirée exceptionnelle dans une ambiance festive et conviviale.",
    eventDate: "2026-12-26T20:00:00.000Z",
    location: "Paroisse Saint Joseph Ouvrier de Sibassor",
    contactPhone: "",
  });
  const [selectedType, setSelectedType] = useState<string>("prevente");
  const [quantity, setQuantity] = useState(1);
  const [people, setPeople] = useState<Person[]>([{ firstName: "", lastName: "", phone: "" }]);
  const [buyer, setBuyer] = useState({ firstName: "", lastName: "", phone: "", email: "" });
  const [accepted, setAccepted] = useState(false);
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const activeType = ticketTypes.find((type) => type.id === selectedType) ?? ticketTypes[0];
  const total = (activeType?.price ?? 0) * quantity;

  useEffect(() => {
    fetch("/api/ticket-types")
      .then(async (response) => {
        if (!response.ok) throw new Error("Les tarifs en direct sont indisponibles.");
        const data = await response.json() as { ticketTypes: TicketType[] };
        setTicketTypes(data.ticketTypes);
        setSelectedType(data.ticketTypes[0]?.id ?? "");
        if (data.ticketTypes.length === 0) setConfigNotice("Aucune catégorie de ticket n’est actuellement ouverte.");
      })
      .catch(() => {
        setTicketTypes([]);
        setSelectedType("");
        setConfigNotice("Impossible de charger les catégories de tickets. Réessayez plus tard.");
      });
  }, []);
  useEffect(() => {
    fetch("/api/event")
      .then(async (response) => {
        if (!response.ok) throw new Error("Les paramètres de l’événement ne sont pas chargés.");
        setEventInfo(await response.json() as EventInfo);
      })
      .catch(() => setConfigNotice("Certaines informations sont celles de l’affiche initiale; la réservation vérifie toujours les paramètres officiels."));
  }, []);

  const eventDate = new Date(eventInfo.eventDate);
  const dateLabel = eventDate.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Africa/Dakar" });
  const timeLabel = eventDate.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dakar" });
  const locationShort = eventInfo.location;

  function openPurchase(typeId?: string) {
    const type = ticketTypes.find((ticketType) => ticketType.id === typeId) ?? ticketTypes[0];
    if (!type) {
      setConfigNotice("Aucune catégorie de ticket n’est actuellement disponible.");
      return;
    }
    setSelectedType(type.id);
    setError("");
    setModal(true);
  }

  function changeQuantity(next: number) {
    const safe = Math.min(8, Math.max(1, next));
    setQuantity(safe);
    setPeople((current) => Array.from({ length: safe }, (_, index) => current[index] ?? { firstName: "", lastName: "", phone: "" }));
  }

  async function submitPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accepted) {
      setError("Veuillez accepter les conditions d’achat pour continuer.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...buyer, ticketTypeId: selectedType, recipients: people, acceptedTerms: accepted }),
      });
      const result = await response.json() as { error?: string; orderUrl?: string };
      if (!response.ok || !result.orderUrl) throw new Error(result.error ?? "Impossible de démarrer le paiement.");
      window.location.assign(result.orderUrl);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Une erreur est survenue. Veuillez réessayer.");
      setBusy(false);
    }
  }

  const appear = reduce ? {} : { initial: { opacity: 0, y: 22 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.18 }, transition: { duration: .65 } };

  return (
    <main className="site-bg min-h-screen overflow-hidden">
      <section id="accueil" className="relative min-h-[720px] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(217,180,91,.13),transparent_35%)]" />
        <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-[#08152d]/70 to-transparent" />
        <Snow />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-around px-5 pt-4 opacity-80" aria-hidden="true">
          {Array.from({ length: 17 }, (_, i) => <span key={i} className="bulb h-2 w-2 rounded-full bg-[#f3d37b]" style={{ animationDelay: `${i * .17}s` }} />)}
        </div>
        <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:py-7">
          <a href="#accueil" className="flex items-center gap-3">
            <Image src="/image/WhatsApp%20Image%202026-12-03%20at%2009.56.35.jpeg" width={640} height={640} className="h-11 w-11 rounded-full border border-[#e8d08c]/70 object-cover sm:h-12 sm:w-12" alt="Logo de la Paroisse Saint Joseph Ouvrier de Sibassor" />
            <span className="hidden text-[11px] font-semibold leading-relaxed tracking-[.1em] text-slate-200 sm:block">PAROISSE SAINT JOSEPH<br /><span className="text-[#d9b45b]">OUVRIER DE SIBASSOR</span></span>
          </a>
          <nav className="hidden items-center gap-8 text-sm md:flex">
            <a className="nav-link" href="#evenement">L’événement</a><a className="nav-link" href="#saveurs">Restauration</a><a className="nav-link" href="#billetterie">Billetterie</a><a className="nav-link" href="#contact">Contact</a>
          </nav>
          <button onClick={() => openPurchase()} className="gold-button hidden rounded-full px-5 py-3 text-xs font-extrabold tracking-[.08em] md:block">ACHETER MON TICKET</button>
          <button aria-label="Ouvrir le menu" onClick={() => setMobileMenu((value) => !value)} className="rounded-lg border border-white/15 p-2 text-white md:hidden">{mobileMenu ? <X size={20} /> : <Menu size={20} />}</button>
          {mobileMenu && <div className="absolute left-4 right-4 top-[76px] grid gap-1 rounded-2xl border border-white/10 bg-[#071b39]/95 p-3 shadow-xl md:hidden">
            {["L’événement", "Restauration", "Billetterie", "Contact"].map((item, index) => <a key={item} className="rounded-lg px-3 py-3 text-sm text-slate-200" href={["#evenement", "#saveurs", "#billetterie", "#contact"][index]} onClick={() => setMobileMenu(false)}>{item}</a>)}
            <button onClick={() => { setMobileMenu(false); openPurchase(); }} className="gold-button mt-1 rounded-xl p-3 text-sm font-bold">Acheter mon ticket</button>
          </div>}
        </header>

        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-5 pb-20 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[1.05fr_.95fr] lg:gap-8 lg:pb-28 lg:pt-12">
          <motion.div {...appear} className="mx-auto max-w-2xl text-center lg:mx-0 lg:text-left">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#d9b45b]/30 bg-[#d9b45b]/[.07] px-4 py-2 text-[10px] font-bold uppercase tracking-[.22em] text-[#e9ce81] sm:text-xs">
              <Sparkles size={14} /> Joie · Partage · Fraternité
            </div>
            <h1 className="serif hero-glow text-5xl font-bold leading-[1.03] tracking-[.015em] sm:text-6xl md:text-7xl lg:text-[76px]">
              <span className="gold-text">{eventInfo.title.trim().split(/\s+/)[0]?.toLocaleUpperCase("fr-FR")}</span><br /><span className="text-white">{eventInfo.title.trim().split(/\s+/).slice(1).join(" ").toLocaleUpperCase("fr-FR")}</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8 lg:mx-0">
              Une soirée de joie, de partage, de fraternité et de célébration de Noël.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-xs text-slate-300 sm:text-sm lg:justify-start">
              <span className="inline-flex items-center gap-2"><CalendarDays size={16} className="text-[#d9b45b]" /> {dateLabel}</span>
              <span className="inline-flex items-center gap-2"><Clock3 size={16} className="text-[#d9b45b]" /> Dès {timeLabel}</span>
              <span className="inline-flex items-center gap-2"><MapPin size={16} className="text-[#d9b45b]" /> {locationShort}</span>
            </div>
            <div className="mt-9">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[.24em] text-slate-400">Le rendez-vous approche</p>
              <Countdown eventDate={eventInfo.eventDate} />
            </div>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <button onClick={() => openPurchase()} className="gold-button inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 text-xs font-extrabold tracking-[.12em]">RÉSERVER MON TICKET <ArrowRight size={16} /></button>
              <a href="#evenement" className="outline-button inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 text-xs font-bold tracking-[.1em] text-white">DÉCOUVRIR <ArrowDown size={15} /></a>
            </div>
            <p className="mt-5 text-xs text-slate-500">À {eventInfo.location}</p>
          </motion.div>

          <motion.div initial={reduce ? false : { opacity: 0, scale: .96, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: .8, delay: .12 }} className="relative mx-auto w-full max-w-[390px] lg:max-w-[440px]">
            <div className="absolute -inset-7 rounded-[2rem] bg-[#d9b45b]/10 blur-3xl" />
            <div className="relative rotate-[1deg] overflow-hidden rounded-[1.65rem] border border-[#e1c572]/40 shadow-[0_30px_90px_rgba(0,0,0,.55)]">
              <Image src="/image/WhatsApp%20Image%202026-12-02%20at%2021.22.29.jpeg" width={710} height={1184} alt="Affiche officielle du Noël des jeunes, plats et tarifs" className="block h-auto w-full" priority />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#06152c]/75 to-transparent px-5 pb-4 pt-12 text-center text-[10px] font-semibold uppercase tracking-[.18em] text-[#ffe9a8]">26 décembre · Sibassor</div>
            </div>
            <div className="twinkle absolute -right-4 top-14 text-3xl text-[#f3d781]">✦</div>
            <div className="twinkle absolute -left-5 bottom-32 text-2xl text-white" style={{ animationDelay: ".9s" }}>✧</div>
          </motion.div>
        </div>
        <div className="light-line absolute bottom-0 h-px w-full opacity-60" />
      </section>

      <section id="evenement" className="relative px-5 py-20 sm:px-8 sm:py-28">
        <motion.div {...appear} className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[.8fr_1.2fr]">
          <div className="relative mx-auto max-w-sm">
            <div className="absolute -inset-5 rounded-full bg-[#e6c46c]/10 blur-3xl" />
            <div className="glass-card relative overflow-hidden rounded-[2rem] p-5 sm:p-7">
              <Image src="/image/WhatsApp%20Image%202026-12-03%20at%2009.56.35.jpeg" width={640} height={640} alt="Emblème de la Paroisse Saint Joseph Ouvrier de Sibassor" className="mx-auto aspect-square w-full rounded-[1.5rem] object-cover" />
              <div className="serif mt-5 text-center text-xl text-[#f2d783]">Ensemble, célébrons Noël</div>
            </div>
          </div>
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[.25em] text-[#d9b45b]">Une fête qui nous rassemble</p>
            <h2 className="serif text-3xl font-bold leading-tight text-white sm:text-5xl">Célébrons Noël<br /><span className="gold-text">ensemble !</span></h2>
            <p className="mt-6 max-w-2xl text-[15px] leading-8 text-slate-300 sm:text-base">
              {eventInfo.description}
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {[["Joie", "Des sourires et de la musique"], ["Partage", "Un moment pour tous"], ["Fraternité", "La chaleur de notre communauté"]].map(([title, detail], i) => (
                <div key={title} className="rounded-2xl border border-white/[.08] bg-white/[.035] p-4">
                  <div className="mb-2 flex items-center gap-2 text-[#e9cf83]"><span className="text-sm">{["✦", "♡", "✧"][i]}</span><span className="text-sm font-bold">{title}</span></div>
                  <p className="text-xs leading-5 text-slate-400">{detail}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </section>

      <section id="saveurs" className="relative bg-[#04152e]/55 px-5 py-20 sm:px-8 sm:py-24">
        <motion.div {...appear} className="mx-auto max-w-6xl">
          <div className="text-center">
            <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.23em] text-[#d9b45b]"><UtensilsCrossed size={15} /> À savourer ensemble</div>
            <h2 className="serif text-3xl font-bold text-white sm:text-5xl">Les saveurs de la fête</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-400">Retrouvez les spécialités annoncées sur l’affiche de l’événement.</p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {[["Grillades de porc", "food-one", "Une belle soirée commence autour d’un bon repas."], ["Poulet rôti", "food-two", "Doré, généreux et prêt à partager."], ["Soupe de porc", "food-three", "Un plat chaleureux pour les fêtes."]].map(([name, image, detail]) => (
              <motion.article key={name} whileHover={reduce ? undefined : { y: -7, rotateX: 2 }} transition={{ duration: .22 }} className="glass-card group overflow-hidden rounded-3xl">
                <div className={`food-image h-56 transition-transform duration-500 group-hover:scale-[1.04] ${image}`} role="img" aria-label={name} />
                <div className="relative bg-[#091c39]/90 px-5 py-5">
                  <div className="mb-2 flex items-center gap-2 text-[#e4c56f]"><span className="h-px w-5 bg-[#d9b45b]" /><span className="text-[10px] font-bold uppercase tracking-[.2em]">Au menu</span></div>
                  <h3 className="serif text-xl font-bold text-white">{name}</h3>
                  <p className="mt-2 text-xs leading-5 text-slate-400">{detail}</p>
                </div>
              </motion.article>
            ))}
          </div>
        </motion.div>
      </section>

      <section id="billetterie" className="relative px-5 py-20 sm:px-8 sm:py-28">
        <motion.div {...appear} className="mx-auto max-w-6xl">
          <div className="text-center">
            <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.23em] text-[#d9b45b]"><Ticket size={15} /> Votre place vous attend</div>
            <h2 className="serif text-3xl font-bold text-white sm:text-5xl">Choisissez votre ticket</h2>
            <p className="mt-4 text-sm text-slate-400">Réservez en quelques instants et recevez un billet numérique personnel.</p>
          </div>
          <div className="mx-auto mt-11 grid max-w-4xl gap-5 md:grid-cols-2 md:gap-7">
            {ticketTypes.map((type, index) => (
              <motion.article key={type.id} whileHover={reduce ? undefined : { y: -6 }} className={`glass-card relative flex flex-col rounded-[1.7rem] p-6 sm:p-8 ${index === 0 ? "border-[#d9b45b]/55 shadow-[0_20px_65px_rgba(217,180,91,.11)]" : ""}`}>
                {index === 0 && <span className="absolute -top-3 left-7 inline-flex items-center gap-1.5 rounded-full bg-[#d9b45b] px-3.5 py-1.5 text-[9px] font-black tracking-[.1em] text-[#071b39]"><Crown size={12} /> MEILLEURE OFFRE</span>}
                <div className="mt-2 flex items-start justify-between">
                  <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-slate-400">Accès soirée</p><h3 className="serif mt-2 text-2xl font-bold text-white">{type.name}</h3></div>
                  <div className="rounded-2xl border border-[#e3c56f]/20 bg-[#d9b45b]/[.08] p-3 text-[#e9cc7b]"><Ticket size={22} /></div>
                </div>
                <div className="mt-6 flex items-baseline gap-2"><span className="serif text-4xl font-bold text-[#f1d582]">{money(type.price)}</span><span className="text-sm font-bold tracking-wide text-slate-300">FCFA</span></div>
                <div className="my-6 h-px bg-gradient-to-r from-[#d9b45b]/40 via-white/10 to-transparent" />
                <ul className="mb-7 grid gap-3 text-sm text-slate-300">
                  {["Accès à la soirée", "Ticket numérique PDF", "Numéro unique et QR personnel"].map((item) => <li key={item} className="flex items-center gap-2.5"><Check size={16} className="shrink-0 text-[#d9b45b]" />{item}</li>)}
                </ul>
                <button onClick={() => openPurchase(type.id)} className={`${index === 0 ? "gold-button" : "outline-button"} mt-auto w-full rounded-full px-5 py-4 text-xs font-extrabold tracking-[.1em]`}>ACHETER CE TICKET <ArrowRight size={15} className="ml-1 inline" /></button>
              </motion.article>
            ))}
          </div>
          <p className="mt-7 flex items-center justify-center gap-2 text-center text-xs text-slate-500"><ShieldCheck size={15} className="text-[#d9b45b]" /> Paiement sécurisé via Wave. Votre ticket est émis après confirmation réelle du paiement.</p>
          {configNotice && <p role="status" className="mx-auto mt-4 max-w-2xl rounded-xl border border-amber-300/20 bg-amber-300/[.06] px-4 py-3 text-xs leading-5 text-amber-100/80">{configNotice}</p>}
        </motion.div>
      </section>

      <section className="px-5 pb-20 sm:px-8">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-[#d9b45b]/25 bg-[radial-gradient(ellipse_at_80%_0%,rgba(217,180,91,.13),transparent_40%),linear-gradient(120deg,#0b2b55,#071b39)] p-7 sm:p-11">
          <div className="grid items-center gap-7 md:grid-cols-[1fr_auto]">
            <div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#d9b45b]">{dateLabel} · {timeLabel}</p><h2 className="serif mt-3 text-2xl font-bold text-white sm:text-4xl">Une soirée à vivre ensemble.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Rejoignez-nous à {eventInfo.location} pour célébrer Noël dans la joie.</p></div>
            <button onClick={() => openPurchase()} className="gold-button inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 text-xs font-extrabold tracking-[.1em]">JE RÉSERVE <ArrowRight size={16} /></button>
          </div>
        </div>
      </section>

      <footer id="contact" className="border-t border-white/[.08] bg-[#041329]/70 px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-7 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3"><Image src="/image/WhatsApp%20Image%202026-12-03%20at%2009.56.35.jpeg" alt="" width={640} height={640} className="h-11 w-11 rounded-full object-cover" /><div><p className="text-sm font-bold text-white">Paroisse Saint Joseph Ouvrier</p><p className="mt-1 text-xs text-slate-400">Sibassor · Kaolack · Sénégal</p></div></div>
          <div className="flex flex-col gap-3 sm:items-end"><p className="text-xs text-slate-400">Une question sur votre réservation ?</p><div className="flex flex-wrap gap-4"><a href={eventInfo.contactPhone ? `https://wa.me/${eventInfo.contactPhone.replace(/\D/g, "")}?text=${encodeURIComponent("Bonjour, j’ai une question sur le Noël des jeunes.")}` : "https://wa.me/?text=Bonjour%2C%20j%E2%80%99ai%20une%20question%20sur%20le%20No%C3%ABl%20des%20jeunes."} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-[#e9cf83] hover:text-white">WhatsApp <ArrowRight size={15} /></a>{eventInfo.contactPhone && <a href={`tel:${eventInfo.contactPhone}`} className="text-sm font-semibold text-[#e9cf83] hover:text-white">{eventInfo.contactPhone}</a>}<a href="/retrouver" className="text-sm text-slate-400 hover:text-white">Retrouver mon ticket</a></div></div>
        </div>
        <p className="mx-auto mt-8 max-w-6xl border-t border-white/[.07] pt-5 text-[10px] text-slate-600">© 2026 Noël des jeunes · Paroisse Saint Joseph Ouvrier de Sibassor · Site réalisé par Antoine Jacques Dioh · WhatsApp : <a href="https://wa.me/221764690028" target="_blank" rel="noreferrer" className="text-slate-400 hover:text-[#e9cf83]">+221 76 469 00 28</a></p>
      </footer>

      <AnimatePresence>
        {modal && <motion.div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setModal(false); }}>
          <motion.div initial={{ opacity: 0, y: 18, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12 }} className="my-auto w-full max-w-2xl overflow-hidden rounded-[1.6rem] border border-[#d9b45b]/25 bg-[#081b37] shadow-[0_30px_100px_rgba(0,0,0,.55)]">
            <div className="flex items-start justify-between border-b border-white/[.08] px-5 py-5 sm:px-7">
              <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#d9b45b]">Réservation sécurisée</p><h2 className="serif mt-1 text-2xl font-bold">Votre soirée commence ici</h2></div>
              <button aria-label="Fermer" disabled={busy} onClick={() => setModal(false)} className="rounded-full border border-white/10 p-2 text-slate-300 hover:bg-white/10"><X size={18} /></button>
            </div>
            <form onSubmit={submitPurchase} className="max-h-[78vh] overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-300">Prénom <input required autoComplete="given-name" maxLength={70} className="field mt-2" value={buyer.firstName} onChange={(e) => setBuyer({ ...buyer, firstName: e.target.value })} placeholder="Votre prénom" /></label>
                <label className="text-xs font-semibold text-slate-300">Nom <input required autoComplete="family-name" maxLength={70} className="field mt-2" value={buyer.lastName} onChange={(e) => setBuyer({ ...buyer, lastName: e.target.value })} placeholder="Votre nom" /></label>
                <label className="text-xs font-semibold text-slate-300">Téléphone <input required autoComplete="tel" inputMode="tel" maxLength={20} className="field mt-2" value={buyer.phone} onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })} placeholder="+221 77 000 00 00" /></label>
                <label className="text-xs font-semibold text-slate-300">E-mail <span className="font-normal text-slate-500">(facultatif)</span><input type="email" autoComplete="email" maxLength={150} className="field mt-2" value={buyer.email} onChange={(e) => setBuyer({ ...buyer, email: e.target.value })} placeholder="vous@exemple.com" /></label>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_180px]">
                <label className="text-xs font-semibold text-slate-300">Catégorie du ticket
                  <select className="field mt-2" value={selectedType} onChange={(e) => setSelectedType(e.target.value)}>{ticketTypes.map((type) => <option key={type.id} value={type.id}>{type.name} · {money(type.price)} FCFA</option>)}</select>
                </label>
                <div className="text-xs font-semibold text-slate-300">Quantité
                  <div className="mt-2 flex h-[50px] items-center justify-between rounded-xl border border-white/10 bg-[#04152e] px-3">
                    <button type="button" aria-label="Retirer un ticket" onClick={() => changeQuantity(quantity - 1)} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><Minus size={16} /></button>
                    <span className="text-base font-bold">{quantity}</span>
                    <button type="button" aria-label="Ajouter un ticket" onClick={() => changeQuantity(quantity + 1)} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><Plus size={16} /></button>
                  </div>
                </div>
              </div>
              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between"><p className="text-sm font-bold text-white">Bénéficiaire{quantity > 1 ? "s" : ""}</p><p className="text-xs text-slate-500">Un ticket nominatif par personne</p></div>
                <div className="grid gap-3">
                  {people.map((person, index) => <div key={index} className="grid gap-2 rounded-xl border border-white/[.07] bg-white/[.025] p-3 sm:grid-cols-[1fr_1fr_1fr]">
                    <input required maxLength={70} aria-label={`Prénom du bénéficiaire ${index + 1}`} className="field !py-2.5 text-sm" placeholder={`Prénom ${index + 1}`} value={person.firstName} onChange={(e) => setPeople(people.map((p, i) => i === index ? { ...p, firstName: e.target.value } : p))} />
                    <input required maxLength={70} aria-label={`Nom du bénéficiaire ${index + 1}`} className="field !py-2.5 text-sm" placeholder="Nom" value={person.lastName} onChange={(e) => setPeople(people.map((p, i) => i === index ? { ...p, lastName: e.target.value } : p))} />
                    <input required inputMode="tel" maxLength={20} aria-label={`Téléphone du bénéficiaire ${index + 1}`} className="field !py-2.5 text-sm" placeholder="Téléphone" value={person.phone} onChange={(e) => setPeople(people.map((p, i) => i === index ? { ...p, phone: e.target.value } : p))} />
                  </div>)}
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-xl border border-[#d9b45b]/20 bg-[#d9b45b]/[.05] px-4 py-3">
                <div className="text-xs text-slate-400"><span className="block font-semibold text-slate-200">{activeType?.name} · {quantity} ticket{quantity > 1 ? "s" : ""}</span><span>{money(activeType?.price ?? 0)} FCFA / ticket</span></div>
                <div className="text-right"><span className="block text-[10px] uppercase tracking-[.15em] text-slate-500">Total</span><span className="font-bold text-[#f0d384]">{money(total)} FCFA</span></div>
              </div>
              <label className="mt-5 flex cursor-pointer items-start gap-3 text-xs leading-5 text-slate-400">
                <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 accent-[#d9b45b]" />
                <span>J’accepte les <a href="/conditions" target="_blank" className="text-[#e9cf83] underline">conditions d’achat et d’utilisation</a> des tickets.</span>
              </label>
              {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[.08] px-4 py-3 text-sm text-red-200">{error}</p>}
              <button disabled={busy} type="submit" className="gold-button mt-5 flex w-full items-center justify-center gap-2 rounded-full px-5 py-4 text-xs font-extrabold tracking-[.1em] disabled:cursor-wait disabled:opacity-60">{busy ? "CONNEXION À WAVE…" : "CONTINUER VERS LE PAIEMENT"} <ArrowRight size={16} /></button>
              <p className="mt-3 text-center text-[10px] text-slate-500">Le montant sera à saisir sur Wave. Billet émis après vérification du paiement. Paiement en FCFA (XOF).</p>
            </form>
          </motion.div>
        </motion.div>}
      </AnimatePresence>
    </main>
  );
}
