import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

/** The app's front door: the dashboard when signed in, otherwise the sign-in card. The landing page is /join. */
export default async function Home() {
  const { userId } = await auth();
  redirect(userId ? "/dashboard" : "/sign-in");
}
