import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtected = createRouteMatcher(["/admin(.*)", "/validate(.*)", "/api/scan(.*)"]);

const configured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

// Without Clerk keys the public ticket pages still work; staff routes fail closed
// (getStaff() returns null, so pages show "not configured" and the API returns 401).
const handler = configured
  ? clerkMiddleware(async (auth, req) => {
      if (!isProtected(req)) return;
      // API callers (the scanner's fetch) need a real 401, not a redirect to an HTML sign-in page.
      if (req.nextUrl.pathname.startsWith("/api/")) {
        if (!(await auth()).userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
        return;
      }
      await auth.protect();
    })
  : () => NextResponse.next();

export default handler;

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
