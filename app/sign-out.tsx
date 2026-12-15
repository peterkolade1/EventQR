import { SignOutButton } from "@clerk/nextjs";

/** Visible sign-out for staff pages. Sends people back to the sign-in screen afterwards. */
export function SignOut({ dark = false }: { dark?: boolean }) {
  return (
    <SignOutButton redirectUrl="/sign-in">
      <button
        className={
          dark
            ? "rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-800"
            : "rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold text-ink hover:bg-slate-100"
        }
      >
        Sign out
      </button>
    </SignOutButton>
  );
}
