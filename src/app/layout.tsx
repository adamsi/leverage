import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Leverage — find the profit hiding in your business", template: "%s · Leverage" },
  description:
    "Leverage connects your sales, marketing, inventory and finance data to show where money is leaking and how much you could recover each month.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#0a6cf4",
          colorForeground: "#0b1530",
          fontFamily: "Inter Variable, system-ui, sans-serif",
          borderRadius: "0.75rem",
          fontSize: "1rem",
        },
      }}
    >
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
