import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { clerkConfigured } from "@/lib/auth";
import { Logo } from "../../brand";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col bg-white px-6 py-6 sm:px-10">
        <Logo />
        <div className="flex flex-1 flex-col items-center justify-center py-10">
          {clerkConfigured() ? (
            <SignIn />
          ) : (
            <div className="max-w-sm rounded-2xl bg-sand p-6 text-center">
              <h1 className="text-xl font-black">Sign-in isn&apos;t set up yet</h1>
              <p className="mt-2 text-sm text-ink/75">Add the Clerk keys to the environment and redeploy.</p>
            </div>
          )}
          <p className="mt-8 max-w-sm text-center text-sm text-ink/60">
            Access is by invitation. Ask an admin to invite your email.
          </p>
        </div>
        <Link href="/" className="text-sm font-bold text-ink/70 hover:text-action">&larr; Back to home</Link>
      </section>

      <aside className="relative hidden lg:block" aria-hidden>
        <Image src="/images/hero.jpg" alt="" fill priority sizes="50vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-deep/85 via-ink-deep/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12 text-white">
          <p className="max-w-md text-4xl font-black leading-tight">Every guest in. Once.</p>
          <p className="mt-3 max-w-md text-lg text-white/85">Tickets, wallet passes and door check-in in one place.</p>
        </div>
      </aside>
    </main>
  );
}
