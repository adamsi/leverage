import type { Locale } from "./config";
import { common } from "./common";
import { app } from "./app";
import { landing } from "./landing";
import { onboarding } from "./onboarding";

const build = (l: Locale) => ({ common: common[l], app: app[l], landing: landing[l], onboarding: onboarding[l] });

export const DICTIONARIES = { en: build("en"), he: build("he") };
export type Dictionary = ReturnType<typeof build>;
