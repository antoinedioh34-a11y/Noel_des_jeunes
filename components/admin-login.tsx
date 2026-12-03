"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LockKeyhole, ShieldCheck } from "lucide-react";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json() as { error?: string; role?: string };
      if (!response.ok) throw new Error(result.error ?? "Connexion impossible.");
      router.replace(result.role === "CHECK_IN" ? "/controle" : "/admin");
      router.refresh();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Connexion impossible.");
      setBusy(false);
    }
  }

  return (
    <main className="site-bg flex min-h-screen items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="glass-card w-full max-w-md rounded-[1.8rem] p-7 sm:p-9">
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d9b45b]/25 bg-[#d9b45b]/[.07] text-[#e9cf83]"><ShieldCheck size={26} /></div>
        <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#d9b45b]">Espace réservé</p>
        <h1 className="serif mt-2 text-3xl font-bold text-white">Administration</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">Connectez-vous avec votre compte organisateur, ou laissez l’e-mail vide pour utiliser le mot de passe principal configuré sur Vercel.</p>
        <label className="mt-7 block text-xs font-semibold text-slate-300">Adresse e-mail <span className="text-slate-500">(facultatif avec le mot de passe principal)</span><input type="email" autoComplete="username" className="field mt-2" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@paroisse.sn" /></label>
        <label className="mt-4 block text-xs font-semibold text-slate-300">Mot de passe<input required type="password" autoComplete="current-password" className="field mt-2" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mot de passe du compte ou ADMIN_PASSWORD" /></label>
        {error && <p role="alert" className="mt-4 rounded-xl border border-red-300/20 bg-red-300/[.06] p-3 text-xs text-red-200">{error}</p>}
        <button disabled={busy} className="gold-button mt-6 flex w-full items-center justify-center gap-2 rounded-full px-5 py-4 text-xs font-extrabold tracking-[.1em] disabled:opacity-60"><LockKeyhole size={15} />{busy ? "CONNEXION…" : "SE CONNECTER"}</button>
        <Link href="/" className="mt-6 block text-center text-xs text-slate-500 hover:text-white">← Retour au site</Link>
      </form>
    </main>
  );
}
