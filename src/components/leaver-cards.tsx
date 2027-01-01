import { formatDate, plural } from "@/lib/display";
import type { LeaverCard } from "@/lib/match";

const STAMP = {
  "still here": "border-alarm text-alarm",
  "not sure": "border-ink text-ink",
  gone: "border-safe text-safe",
};

const TEXT = {
  "not sure": "One account may still be theirs.",
  gone: "All known accounts marked as removed.",
};

/** Each leaver's card, with a stamp that changes as their accounts are removed. */
export function LeaverCards({ cards }: { cards: LeaverCard[] }) {
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2" aria-label="People who left">
      {cards.map(({ person, open, stamp }) => (
        <li key={person.id} className="relative flex min-h-36 flex-col rounded-lg border border-line bg-white p-5">
          <p className="font-display text-xl font-bold break-words">{person.name}</p>
          <p className="text-muted">{person.lastDay ? `Last day ${formatDate(person.lastDay)}` : "Has left"}</p>
          <p className="mt-1">{stamp === "still here" ? `${plural(open, "account")} still open` : TEXT[stamp]}</p>
          <p key={stamp} className={`stamp mt-3 self-end rounded border-4 px-3 py-1 font-display text-xl font-extrabold uppercase ${STAMP[stamp]}`}>
            {stamp}
          </p>
        </li>
      ))}
    </ul>
  );
}
