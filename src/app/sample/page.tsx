import type { Metadata } from "next";
import Link from "next/link";
import { Review } from "@/components/review";
import { loadSample, RECORDED_HINTS, SAMPLE_COMPANY } from "@/lib/sample";

export const metadata: Metadata = { title: "Sample company: Still Here" };

export default function SamplePage() {
  const { people, accounts } = loadSample(new Date().toISOString().slice(0, 10));
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Link href="/" className="font-display text-lg font-extrabold">
          Still Here
        </Link>
        <p className="text-sm text-muted">
          {SAMPLE_COMPANY}, a made-up company.{" "}
          <Link href="/play" className="font-semibold underline">
            Play as Sam
          </Link>
        </p>
      </div>
      <Review people={people} accounts={accounts} recorded={RECORDED_HINTS} />
    </main>
  );
}
