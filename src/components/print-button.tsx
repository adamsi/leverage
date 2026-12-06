"use client";
import { Button } from "./ui";

export function PrintButton({ label }: { label: string }) {
  return <Button variant="ghost" onClick={() => window.print()}>{label}</Button>;
}
