import { SignIn } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth";

export default function Page() {
  if (!clerkConfigured()) {
    return <main className="p-8 text-center">Clerk is not configured. Add the keys to .env.local.</main>;
  }
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <SignIn />
    </main>
  );
}
