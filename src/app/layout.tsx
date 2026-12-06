import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { heIL } from "@clerk/localizations";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter";
import "@fontsource-variable/heebo";
import "@fontsource-variable/rubik";
import "./globals.css";
import { getI18n } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { dirOf } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getI18n();
  return locale === "he"
    ? {
        title: { default: "Leverage — מוצאים את הרווח שמסתתר בעסק שלך", template: "%s · Leverage" },
        description: "Leverage מחבר את נתוני המכירות, השיווק, המלאי והכספים שלך, מראה איפה הכסף דולף וכמה אפשר להחזיר בכל חודש.",
      }
    : {
        title: { default: "Leverage — find the profit hiding in your business", template: "%s · Leverage" },
        description:
          "Leverage connects your sales, marketing, inventory and finance data to show where money is leaking and how much you could recover each month.",
      };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getI18n();
  return (
    <ClerkProvider
      localization={locale === "he" ? heIL : undefined}
      appearance={{
        variables: {
          colorPrimary: "#0a6cf4",
          colorForeground: "#0b1530",
          fontFamily: "Inter Variable, Heebo Variable, system-ui, sans-serif",
          borderRadius: "0.75rem",
          fontSize: "1rem",
        },
      }}
    >
      <html lang={locale} dir={dirOf(locale)}>
        <body>
          <I18nProvider locale={locale}>{children}</I18nProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
