import Papa from "papaparse";
import type { Account, Person } from "./match.ts";

export const MAX_ROWS = 20_000;
export const MAX_BYTES = 5_000_000;

/** Refused before the file is read: a real export is far smaller. */
export function checkSize(file: { name: string; size: number }) {
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is larger than 5 MB. Export fewer rows and try again.`);
}

export type Table = { headers: string[]; rows: string[][] };
export type RowError = { row: number; message: string };
export type Imported<T> = { items: T[]; errors: RowError[] };

const HEADER_NAMES = {
  name: ["name", "full name", "fullname", "display name", "displayname", "real name", "employee name"],
  firstName: ["first name", "given name"],
  lastName: ["last name", "family name", "surname"],
  email: ["email", "e-mail", "email address", "work email", "primary email"],
  username: ["username", "user name", "login", "user", "handle"],
  status: ["status", "account status", "employment status", "state"],
  lastDay: ["last day", "end date", "leave date", "termination date", "last working day"],
  role: ["role", "org role", "user role", "account type"],
  lastUsed: ["last used", "last sign in", "last login", "last active", "last activity"],
} as const;

/** The column number for each field, or undefined when the file has no such column. */
export type Columns = Partial<Record<keyof typeof HEADER_NAMES, number>>;

export function readCsv(text: string): Table {
  const { data, errors } = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""));
  const badQuotes = errors.find((e) => e.type === "Quotes");
  if (badQuotes) throw new Error(`This file has a broken quote near row ${(badQuotes.row ?? 0) + 1}.`);
  if (data.length - 1 > MAX_ROWS) throw new Error(`This file has more than ${MAX_ROWS} rows.`);
  const [headers = [], ...rows] = data;
  return { headers: headers.map((h) => h.trim()), rows };
}

export function guessColumns(headers: string[]): Columns {
  // Some exports add notes to headers, such as "Status [READ ONLY]".
  const clean = headers.map((h) => h.toLowerCase().replace(/\[.*?\]/g, "").replace(/[_\s]+/g, " ").trim());
  const columns: Columns = {};
  for (const [field, names] of Object.entries(HEADER_NAMES)) {
    const index = clean.findIndex((h) => (names as readonly string[]).includes(h));
    if (index >= 0) columns[field as keyof Columns] = index;
  }
  return columns;
}

function readRows<T>(table: Table, columns: Columns, read: (cell: (f: keyof Columns) => string, row: number) => T): Imported<T> {
  const items: T[] = [];
  const errors: RowError[] = [];
  table.rows.forEach((cells, i) => {
    if (cells.every((c) => !c.trim())) return;
    const row = i + 2; // As a spreadsheet shows it: row 1 is the header.
    try {
      items.push(read((field) => cells[columns[field] ?? -1]?.trim() ?? "", row));
    } catch (error) {
      errors.push({ row, message: (error as Error).message });
    }
  });
  return { items, errors };
}

function fullName(cell: (f: keyof Columns) => string) {
  return cell("name") || `${cell("firstName")} ${cell("lastName")}`.trim();
}

function isDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function staffStatus(status: string, lastDay: string, today: string): Person["status"] {
  if (lastDay) {
    if (!isDate(lastDay)) throw new Error(`"${lastDay}" is not a date like 2026-03-14.`);
    return lastDay < today ? "left" : "current";
  }
  if (/^(left|leaver|terminated|inactive|former|offboarded|resigned|dismissed)$/i.test(status)) return "left";
  if (/^(|active|current|employed)$/i.test(status)) return "current";
  throw new Error(`Status "${status}" is not known. Use "active" or "left".`);
}

export function importStaff(table: Table, columns: Columns, today: string): Imported<Person> {
  if (columns.email === undefined) throw new Error("Choose the column with the work email.");
  const seen = new Set<string>();
  return readRows(table, columns, (cell, row) => {
    const email = cell("email").toLowerCase();
    if (!email) throw new Error("This person has no work email.");
    if (seen.has(email)) throw new Error(`${email} is listed twice. Keep only the latest row.`);
    const lastDay = cell("lastDay");
    const status = staffStatus(cell("status"), lastDay, today);
    seen.add(email);
    return { id: `staff-${row}`, name: fullName(cell) || email, email, status, lastDay: lastDay || undefined };
  });
}

export function importAccounts(table: Table, columns: Columns, source: string): Imported<Account> {
  if ([columns.name, columns.firstName, columns.lastName, columns.email, columns.username].every((c) => c === undefined)) {
    throw new Error("Choose at least one name, email or username column.");
  }
  return readRows(table, columns, (cell, row) => {
    const name = fullName(cell);
    const username = cell("username");
    const email = cell("email") || (username.includes("@") ? username : "");
    if (!name && !username && !email) throw new Error("This row has no name, email or username.");
    const role = cell("role");
    const status = cell("status");
    // Some exports have no role column and put "Admin" in the status.
    const isAdmin = [role, status].some((r) => /^((super|primary|workspace|org|organization) )*(owner|admin|administrator)$/i.test(r));
    return {
      id: `${source}-${row}`,
      source,
      name: name || undefined,
      username: username || undefined,
      email: email || undefined,
      // An unknown status counts as live, so a leftover account is never hidden.
      live: !/^(suspended|deactivated|inactive|disabled|archived|deleted)$/i.test(status),
      access: isAdmin ? "admin" : role ? "member" : "unknown",
      lastUsed: cell("lastUsed").replaceAll("/", "-").match(/^\d{4}-\d{2}-\d{2}/)?.[0],
    };
  });
}
