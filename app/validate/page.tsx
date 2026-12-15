import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clerkConfigured, getAccess } from "@/lib/auth";
import { NoAccess } from "../no-access";
import { LogoMark } from "../brand";
import { getCurrentEvent, getStats } from "@/lib/event";
import { InstallPrompt } from "./install-prompt";
import { Scanner } from "./scanner";

export const dynamic = "force-dynamic";

export default async function ValidatePage() {
  if (!clerkConfigured()) {
    return <main className="p-8">Clerk is not configured. Add the keys to <code>.env.local</code> and restart.</main>;
  }
  const access = await getAccess();
  if (access.kind === "anon") redirect("/sign-in");
  if (access.kind === "denied") return <NoAccess email={access.email} />;
  const staff = access.staff;

  const event = await getCurrentEvent();
  if (!event) return <main className="p-8">No event has been set up yet. Ask an admin.</main>;
  const stats = await getStats(event.id);

  return (
    <main className="flex min-h-dvh flex-col bg-slate-900 text-white">
      <header className="flex items-center justify-between p-3">
        <div className="flex items-center gap-3">
          <LogoMark size={36} />
          <div>
            <p className="text-sm font-bold">{event.name}</p>
            <p className="text-xs text-slate-400">{staff.label}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {staff.role === "admin" && <Link href="/admin" className="text-xs underline">Admin</Link>}
          <UserButton />
        </div>
      </header>
      <InstallPrompt />
      <Scanner initial={stats} />
    </main>
  );
}
