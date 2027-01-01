"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { importAws } from "@/lib/aws";
import { checkSize, type Columns, guessColumns, importAccounts, importStaff, type RowError, type Table, readCsv } from "@/lib/import";
import { sourceLabel } from "@/lib/display";
import type { Account, Person } from "@/lib/match";
import { Review } from "@/components/review";

const BUTTON = "min-h-11 rounded-md border border-ink px-4 font-semibold hover:bg-ink hover:text-white";
const CARD = "mt-4 rounded-lg border border-line bg-white p-5";
const PICKER = "min-h-11 rounded-md border border-ink bg-white px-3";

type ParseResult<T> = { items: T[]; errors: RowError[]; error?: string };

const FIELD_LABELS: Record<string, string> = {
  name: "Full name",
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  username: "Username",
  status: "Status",
  lastDay: "Last day",
  role: "Role",
  lastUsed: "Last used",
};

const STAFF_FIELDS = ["email", "status", "lastDay", "name", "firstName", "lastName"] as const;
const ACCOUNT_FIELDS = ["email", "username", "name", "firstName", "lastName", "status", "role", "lastUsed"] as const;

const SOURCE_HINTS: Record<string, string> = {
  code: "An org owner exports the member list as CSV. It has no email addresses, so matching goes by name.",
  email: "An admin downloads the user list as CSV.",
  chat: "A workspace admin exports the member list as CSV. Free plans can too.",
};

function RowErrorList({ errors }: { errors: RowError[] }) {
  return (
    <ul className="mt-2 text-sm text-alarm">
      {errors.slice(0, 20).map((e, i) => (
        <li key={i}>Row {e.row}: {e.message}</li>
      ))}
      {errors.length > 20 && <li>… and {errors.length - 20} more.</li>}
    </ul>
  );
}

function FilePick({ label, accept, onPick }: { label: string; accept: string; onPick: (file: File) => void }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-semibold">{label}</span>
      <input
        type="file"
        accept={accept}
        className="min-h-11 w-full rounded-md border border-ink bg-white px-3 py-2.5 file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-2 file:font-semibold file:text-white"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(file);
        }}
      />
    </label>
  );
}

function ColumnPickers({ headers, columns, fields, onSet }: {
  headers: string[];
  columns: Columns;
  fields: readonly (keyof Columns)[];
  onSet: (field: keyof Columns, index: number | undefined) => void;
}) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {fields.map((field) => (
        <label key={field} className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{FIELD_LABELS[field]}</span>
          <select
            aria-label={`Column for ${FIELD_LABELS[field]}`}
            className={PICKER}
            value={columns[field] ?? ""}
            onChange={(e) => onSet(field, e.target.value === "" ? undefined : Number(e.target.value))}
          >
            <option value="">Not in this file</option>
            {headers.map((header, i) => (
              <option key={i} value={i}>{header}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

/** One CSV with a column picker. The presets only pre-fill the picker, so a changed export still works. */
function CsvLoader({ kind, source, hint, fields, today, onResult }: {
  kind: "staff" | "accounts";
  source: string;
  hint: string;
  fields: readonly (keyof Columns)[];
  today: string;
  onResult: (result: ParseResult<Person | Account> | null, source: string) => void;
}) {
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<Table | null>(null);
  const [columns, setColumns] = useState<Columns>({});
  const [error, setError] = useState("");

  const result = useMemo((): ParseResult<Person | Account> | null => {
    if (!table) return null;
    try {
      const parsed = kind === "staff" ? importStaff(table, columns, today) : importAccounts(table, columns, source);
      return { items: parsed.items, errors: parsed.errors };
    } catch (e) {
      return { items: [], errors: [], error: (e as Error).message };
    }
  }, [table, columns, kind, source, today]);

  useEffect(() => {
    if (result) onResult(result, source);
  }, [result, onResult, source]);

  const pick = async (file: File) => {
    setError("");
    setTable(null);
    setFileName("");
    try {
      checkSize(file);
      const parsed = readCsv(await file.text());
      setFileName(file.name);
      setTable(parsed);
      setColumns(guessColumns(parsed.headers));
    } catch (e) {
      setError((e as Error).message);
      onResult({ items: [], errors: [] }, source);
    }
  };

  const setColumn = (field: keyof Columns, index: number | undefined) =>
    setColumns((old) => {
      const next = { ...old };
      if (index === undefined) delete next[field];
      else next[field] = index;
      return next;
    });

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  return (
    <div className={CARD}>
      <h3 className="font-display text-lg font-bold">{kind === "staff" ? "Your staff list" : sourceLabel(source)}</h3>
      <p className="mt-1 text-muted">{hint}</p>
      <div className="mt-3">
        <FilePick label="CSV file" accept=".csv,text/csv,text/plain" onPick={pick} />
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-alarm">{error}</p>}
      {table && (
        <>
          <ColumnPickers headers={table.headers} columns={columns} fields={fields} onSet={setColumn} />
          {result && (
            <p className="mt-3 text-sm text-muted" role="status">
              {result.error ? (
                <span className="font-semibold text-alarm">{result.error}</span>
              ) : (
                <>
                  {plural(result.items.length, kind === "staff" ? "person" : "account")} read from {fileName}.
                  {result.errors.length > 0 && ` ${plural(result.errors.length, "row")} rejected.`}
                </>
              )}
            </p>
          )}
          {result && result.errors.length > 0 && <RowErrorList errors={result.errors} />}
        </>
      )}
    </div>
  );
}

/** The cloud source: a credential report, plus an optional permissions file that proves full admin rights. */
function CloudLoader({ onResult }: { onResult: (result: ParseResult<Account> | null, source: string) => void }) {
  const [report, setReport] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string | null>(null);
  const [error, setError] = useState("");

  const result = useMemo((): ParseResult<Account> | null => {
    if (!report) return null;
    try {
      return { ...importAws(report, permissions ?? undefined), error: undefined };
    } catch (e) {
      return { items: [], errors: [], error: (e as Error).message };
    }
  }, [report, permissions]);

  useEffect(() => {
    if (result) onResult(result, "cloud");
  }, [result, onResult]);

  const pickReport = async (file: File) => {
    setError("");
    setReport(null);
    try {
      checkSize(file);
      setReport(await file.text());
    } catch (e) {
      setError((e as Error).message);
      onResult({ items: [], errors: [] }, "cloud");
    }
  };

  const pickPermissions = async (file: File) => {
    setError("");
    try {
      checkSize(file);
      setPermissions(await file.text());
    } catch (e) {
      setError((e as Error).message);
      setPermissions(null);
    }
  };

  return (
    <div className={CARD}>
      <h3 className="font-display text-lg font-bold">Cloud</h3>
      <p className="mt-1 text-muted">
        In the AWS console, open IAM, then Credential report, and download it (CSV). Optional: the JSON from
        get-account-authorization-details, which proves full admin rights.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <FilePick label="Credential report (CSV)" accept=".csv,text/csv,text/plain" onPick={pickReport} />
        <FilePick label="Permissions file (JSON, optional)" accept=".json,application/json" onPick={pickPermissions} />
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-alarm">{error}</p>}
      {report && result && (
        <p className="mt-3 text-sm text-muted" role="status">
          {result.error ? (
            <span className="font-semibold text-alarm">{result.error}</span>
          ) : (
            `${result.items.length} accounts read, ${result.items.filter((a) => a.access === "admin").length} proven full admins.`
          )}
        </p>
      )}
    </div>
  );
}

/** The whole flow for a real company: pick files, check the columns, see who is still in. */
export function Importer() {
  // The visitor's own date, read in the browser: this page is built once and served for weeks.
  const [today] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [staff, setStaff] = useState<ParseResult<Person> | null>(null);
  const [accounts, setAccounts] = useState<Record<string, ParseResult<Account>>>({});
  const [showResult, setShowResult] = useState(false);

  const onStaff = useCallback((result: ParseResult<Person | Account> | null) => setStaff(result as ParseResult<Person> | null), []);
  const onSource = useCallback(
    (result: ParseResult<Person | Account> | null, source: string) =>
      setAccounts((old) => {
        const next = { ...old };
        if (result && (result.items.length || result.errors.length || result.error)) next[source] = result as ParseResult<Account>;
        else delete next[source];
        return next;
      }),
    [],
  );

  const people = (staff?.items ?? []) as Person[];
  const allAccounts = Object.values(accounts).flatMap((r) => r.items) as Account[];
  const rejected = [staff, ...Object.values(accounts)].reduce((n, r) => n + (r?.errors.length ?? 0), 0);
  const ready = people.length > 0 && allAccounts.length > 0;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Link href="/" className="font-display text-lg font-extrabold">
          Still Here
        </Link>
        <p className="text-sm text-muted">Your own files</p>
      </div>
      {showResult && ready && (
        <>
          <Review people={people} accounts={allAccounts} />
          {rejected > 0 && (
            <p className="mt-4 font-semibold text-alarm">
              {rejected} {rejected === 1 ? "row was" : "rows were"} rejected and not checked. Go back to the files to see why.
            </p>
          )}
          <button type="button" className={`${BUTTON} mt-8`} onClick={() => setShowResult(false)}>
            Back to the files (clears your answers)
          </button>
        </>
      )}

      {/* Hidden, not removed, so the chosen files and columns are still there on the way back. */}
      <div hidden={showResult && ready}>
      <h1 className="mt-8 font-display text-3xl font-extrabold">Add your own files</h1>
      <p className="mt-2 max-w-xl text-lg text-muted">
        Your files are read here in the browser and never uploaded. Nobody else sees them.
      </p>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold">1. Your staff list</h2>
        <CsvLoader
          kind="staff"
          source="staff"
          hint="One CSV row per person: name, work email, and a last day like 2026-03-14 or a status (active or left). Include the people who left."
          fields={STAFF_FIELDS}
          today={today}
          onResult={onStaff}
        />
      </section>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold">2. Account lists from your tools</h2>
        <p className="mt-1 text-muted">Someone with admin rights in each tool exports the list. Add the ones you use.</p>
        <CloudLoader onResult={onSource} />
        {(["code", "email", "chat"] as const).map((source) => (
          <CsvLoader
            key={source}
            kind="accounts"
            source={source}
            hint={SOURCE_HINTS[source]}
            fields={ACCOUNT_FIELDS}
            today={today}
            onResult={onSource}
          />
        ))}
      </section>

      <div className="mt-10">
        <button
          type="button"
          className={`${BUTTON} ${ready ? "" : "opacity-50"}`}
          disabled={!ready}
          onClick={() => {
            setShowResult(true);
            window.scrollTo(0, 0);
          }}
        >
          See who is still in
        </button>
        {!ready && (
          <p className="mt-2 text-sm text-muted">Add a staff list and at least one account list first.</p>
        )}
      </div>
      </div>
    </main>
  );
}
