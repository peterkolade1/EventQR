import Papa from "papaparse";
import { z } from "zod";

export type GuestRow = { name: string; email: string | null; phone: string | null };
export type CsvParseResult = { guests: GuestRow[]; errors: { line: number; reason: string }[] };

const ALIASES: Record<string, "name" | "email" | "phone"> = {
  name: "name", fullname: "name", guest: "name", guestname: "name", attendee: "name",
  email: "email", emailaddress: "email", mail: "email",
  phone: "phone", phonenumber: "phone", mobile: "phone", whatsapp: "phone", tel: "phone", telephone: "phone",
};
const norm = (h: string) => h.toLowerCase().replace(/[^a-z]/g, "");
const emailSchema = z.string().email();

export function parseGuestCsv(text: string): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => ALIASES[norm(h)] ?? h,
  });
  const guests: GuestRow[] = [];
  const errors: CsvParseResult["errors"] = [];
  const fields = parsed.meta.fields ?? [];
  if (!fields.includes("name")) {
    return { guests, errors: [{ line: 1, reason: "Missing a Name column (expected: name, email, phone)" }] };
  }
  parsed.data.forEach((row, i) => {
    const line = i + 2;
    const name = (row.name ?? "").trim();
    const email = (row.email ?? "").trim().toLowerCase();
    const phone = (row.phone ?? "").trim();
    if (!name) return void errors.push({ line, reason: "Missing name" });
    if (!email && !phone) return void errors.push({ line, reason: `${name}: needs an email or phone` });
    if (email && !emailSchema.safeParse(email).success) {
      return void errors.push({ line, reason: `${name}: invalid email "${email}"` });
    }
    guests.push({ name, email: email || null, phone: phone || null });
  });
  return { guests, errors };
}
