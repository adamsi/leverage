import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublic = createRouteMatcher(["/", "/join", "/sign-in(.*)", "/sign-up(.*)", "/api/health", "/api/cron(.*)"]);

/** The marketing address serves only the landing page; the app lives on its own address, with no links between the two. */
const LANDING_HOST = "leverage-brand.vercel.app";

export default clerkMiddleware(async (auth, req) => {
  const host = req.headers.get("host") ?? "";
  const { pathname } = req.nextUrl;
  if (host === LANDING_HOST) {
    if (pathname === "/") return NextResponse.rewrite(new URL("/join", req.url));
    if (!pathname.startsWith("/api/")) return NextResponse.redirect(new URL("/", req.url)); // the app is not served on this address
  } else if (pathname === "/join" && !host.startsWith("localhost")) {
    return NextResponse.redirect(new URL("/", req.url)); // the landing page is not served on the app's address (local runs keep it for development and tests)
  }
  if (!isPublic(req)) await auth.protect();
});

export const config = {
  matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|mp4|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)", "/(api|trpc)(.*)"],
};
