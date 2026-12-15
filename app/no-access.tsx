import { SignOutButton } from "@clerk/nextjs";

/** Shown to someone who is signed in but not allowed here. Redirecting to /sign-in would loop. */
export function NoAccess({ email }: { email: string | null }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">No access</h1>
      <p className="text-sm text-slate-600">
        You&apos;re signed in{email ? <> as <b>{email}</b></> : null}, but this account hasn&apos;t been given access.
        Ask an admin to invite this email, or sign in with a different account.
      </p>
      <SignOutButton redirectUrl="/sign-in">
        <button className="rounded-xl bg-slate-900 px-4 py-3 font-medium text-white">Sign out</button>
      </SignOutButton>
    </main>
  );
}
