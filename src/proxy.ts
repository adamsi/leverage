import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { LOCALE_HEADER } from "@/i18n/config";

const isPublic = createRouteMatcher(["/", "/join", "/sign-in(.*)", "/sign-up(.*)", "/api/health", "/api/cron(.*)"]);

/** The marketing address serves only the landing page; the app lives on its own address, with no links between the two. */
const LANDING_HOST = "leverage-brand.vercel.app";

/** The landing page is for the international campaign, so it is always in English, whatever the language cookie says. */
function inEnglish(req: Request) {
  const headers = new Headers(req.headers);
  headers.set(LOCALE_HEADER, "en");
  return { request: { headers } };
}

export default clerkMiddleware(async (auth, req) => {
  const host = req.headers.get("host") ?? "";
  const { pathname } = req.nextUrl;
  if (host === LANDING_HOST) {
    if (pathname === "/") return NextResponse.rewrite(new URL("/join", req.url), inEnglish(req));
    if (!pathname.startsWith("/api/")) return NextResponse.redirect(new URL("/", req.url)); // the app is not served on this address
  } else if (pathname === "/join" && !host.startsWith("localhost")) {
    return NextResponse.redirect(new URL("/", req.url)); // the landing page is not served on the app's address (local runs keep it for development and tests)
  } else if (pathname === "/join") {
    return NextResponse.next(inEnglish(req));
  }
  if (!isPublic(req)) await auth.protect();
});

export const config = {
  matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|mp4|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)", "/(api|trpc)(.*)"],
};
