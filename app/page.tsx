import Image from "next/image";
import Link from "next/link";
import { BRAND, Icon, Logo } from "./brand";

const btnPrimary =
  "inline-flex items-center justify-center rounded-lg bg-action px-6 py-3.5 text-base font-bold text-white transition hover:bg-action-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";
const btnSecondary =
  "inline-flex items-center justify-center rounded-lg border-2 border-ink px-6 py-3 text-base font-bold text-ink transition hover:bg-ink hover:text-white";

const STEPS = [
  { icon: "upload", title: "Upload your guest list", body: "Drop in a CSV with name, email and phone. Duplicates are skipped and bad rows are reported, so nothing slips through." },
  { icon: "send", title: "Send every guest a ticket", body: "Share a personal ticket link by WhatsApp in one tap, or email the whole list at once. Guests need no account and no app." },
  { icon: "scan", title: "Scan them in at the door", body: "Validators scan from their own phone. Green means go. A ticket can only be used once, so a forwarded screenshot never gets a second entry." },
] as const;

const FEATURES = [
  { icon: "shield", title: "One ticket, one entry", body: "Every scan is checked against the server in a single step. Two doors scanning the same ticket at the same moment cannot both let it in." },
  { icon: "chat", title: "Share via WhatsApp", body: "Open a pre-written message for each guest and send it from your own WhatsApp. No messaging fees or approvals." },
  { icon: "wallet", title: "Apple and Google Wallet", body: "Guests add their ticket to their phone wallet, or download a PDF. All three carry the same QR code." },
  { icon: "users", title: "Invite your door team", body: "Add validators by email. They only see the scanner, and you can remove their access at any time." },
  { icon: "phone", title: "Installs like an app", body: "The scanner adds to the home screen on iPhone and Android and opens full screen, ready for the queue." },
  { icon: "chart", title: "Live check-in count", body: "See who has arrived, who has not, and a log of every scan with the validator who made it." },
] as const;

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-8 text-[15px] font-medium md:flex">
            <a href="#how" className="hover:text-action">How it works</a>
            <a href="#wallet" className="hover:text-action">Tickets</a>
            <a href="#door" className="hover:text-action">At the door</a>
            <a href="#features" className="hover:text-action">Features</a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/sign-in" className="px-2 py-2 text-[15px] font-bold hover:text-action">Log in</Link>
            <Link href="/validate" className="rounded-lg bg-action px-4 py-2.5 text-[15px] font-bold text-white transition hover:bg-action-dark">
              Open scanner
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-white">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pb-24 lg:pt-16">
            <div>
              <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-sm font-bold text-action">
                <Icon name="scan" className="h-4 w-4" /> QR check-in for guest-list events
              </p>
              <h1 className="text-[2.75rem] font-black leading-[1.02] text-ink sm:text-6xl lg:text-7xl">
                Send every guest a ticket. Let each one in <span className="text-brand">once.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink/80 sm:text-xl">
                Import your guest list, share QR tickets by WhatsApp or email, and check people in at the door from any phone. No double entries, no spreadsheets.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/admin" className={btnPrimary}>Open the admin</Link>
                <Link href="/validate" className={btnSecondary}>Open the scanner</Link>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-ink/70">
                {["No app needed for guests", "Apple and Google Wallet", "Works on any phone"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-action" />{t}</li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] shadow-2xl shadow-ink/20 sm:aspect-[5/6]">
                <Image
                  src="/images/hero.jpg"
                  alt="Guests in a circle dancing under hanging disco balls at an evening wedding"
                  fill
                  priority
                  sizes="(min-width: 1024px) 45vw, 90vw"
                  className="object-cover"
                />
              </div>
              <div className="absolute -bottom-5 left-4 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-xl sm:-left-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white"><Icon name="check" /></span>
                <div>
                  <p className="text-sm font-black leading-tight">Valid. Let them in</p>
                  <p className="text-xs text-ink/60">Sample scan result</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 bg-sand py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 className="max-w-2xl text-4xl font-black sm:text-5xl">From guest list to guest in the door in three steps</h2>
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="lift rounded-3xl bg-white p-7 ring-1 ring-black/5">
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-action"><Icon name={s.icon} /></span>
                    <span className="text-5xl font-black text-ink/10" aria-hidden>{i + 1}</span>
                  </div>
                  <h3 className="mt-6 text-xl font-black">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink/75">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Tickets guests keep */}
        <section id="wallet" className="scroll-mt-20 bg-white py-20 sm:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20">
            <div className="relative aspect-[3/2] overflow-hidden rounded-[2rem] shadow-xl shadow-ink/10">
              <Image src="/images/toast.jpg" alt="Three friends laughing and toasting with sparkling drinks" fill sizes="(min-width: 1024px) 45vw, 92vw" className="object-cover" />
            </div>
            <div>
              <h2 className="text-4xl font-black sm:text-5xl">A ticket your guests will actually find</h2>
              <p className="mt-4 text-lg leading-relaxed text-ink/75">
                No hunting through old emails at the door. Each guest gets a personal link they can open, save and show.
              </p>
              <ul className="mt-8 space-y-5">
                {[
                  ["chat", "WhatsApp or email", "Send from your own WhatsApp in one tap, or email everyone at once."],
                  ["wallet", "Add to Apple or Google Wallet", "The ticket sits next to their cards and boarding passes, one tap from the lock screen."],
                  ["send", "PDF download", "A clean printable ticket for anyone who prefers paper."],
                ].map(([icon, t, b]) => (
                  <li key={t} className="flex gap-4">
                    <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-action"><Icon name={icon as "chat"} /></span>
                    <div><p className="font-black">{t}</p><p className="text-ink/70">{b}</p></div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* At the door */}
        <section id="door" className="scroll-mt-20 bg-ink-deep py-20 text-white sm:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_0.8fr] lg:gap-20">
            <div>
              <h2 className="text-4xl font-black sm:text-5xl">Built for a busy door</h2>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/80">
                Point the camera, read the colour. The scanner shows the guest&apos;s name so your team can spot a ticket that has been passed around.
              </p>
              <div className="mt-8 grid max-w-xl gap-3 sm:grid-cols-3">
                {[
                  ["bg-emerald-600", "Valid", "Let them in"],
                  ["bg-amber-500", "Already used", "Shows when and by whom"],
                  ["bg-red-600", "Not valid", "Cancelled or unknown"],
                ].map(([bg, t, b]) => (
                  <div key={t} className={`${bg} rounded-2xl p-4`}>
                    <p className="font-black">{t}</p>
                    <p className="mt-1 text-sm text-white/90">{b}</p>
                  </div>
                ))}
              </div>
              <Link href="/validate" className="mt-10 inline-flex rounded-lg bg-brand px-6 py-3.5 text-base font-bold text-ink-deep transition hover:bg-white">
                Open the scanner
              </Link>
            </div>
            <div className="relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-[2rem]">
              <Image src="/images/dance.jpg" alt="A guest dancing with her arm in the air at an outdoor event" fill sizes="(min-width: 1024px) 30vw, 80vw" className="object-cover" />
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 bg-sand py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 className="max-w-2xl text-4xl font-black sm:text-5xl">Everything you need to run the door</h2>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="lift rounded-3xl bg-white p-7 ring-1 ring-black/5">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-action"><Icon name={f.icon} /></span>
                  <h3 className="mt-5 text-lg font-black">{f.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink/75">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="bg-brand">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 py-16 sm:px-6 md:flex-row md:items-center">
            <h2 className="max-w-xl text-4xl font-black text-ink-deep sm:text-5xl">Ready for your next event?</h2>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/admin" className="inline-flex items-center justify-center rounded-lg bg-ink-deep px-6 py-3.5 text-base font-bold text-white transition hover:bg-black">Open the admin</Link>
              <Link href="/validate" className="inline-flex items-center justify-center rounded-lg border-2 border-ink-deep px-6 py-3 text-base font-bold text-ink-deep transition hover:bg-ink-deep hover:text-white">Open the scanner</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-ink-deep text-white/80">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center">
          <Logo light />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-2 text-sm font-medium">
            <Link href="/sign-in" className="hover:text-white">Log in</Link>
            <Link href="/admin" className="hover:text-white">Admin</Link>
            <Link href="/validate" className="hover:text-white">Scanner</Link>
          </nav>
          <p className="text-sm text-white/50">&copy; {new Date().getFullYear()} {BRAND}</p>
        </div>
      </footer>
    </>
  );
}
