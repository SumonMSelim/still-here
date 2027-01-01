import Link from "next/link";

const STEPS = [
  ["Add your staff list", "Names, work emails and last days."],
  ["Add user lists from your tools", "Exports from your cloud, code, email and chat. No admin access for us."],
  ["See who is still in", "Worst first, with the steps to remove each account."],
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16">
      <p className="font-display text-lg font-extrabold">Still Here</p>
      <h1 className="mt-10 font-display text-4xl leading-tight font-extrabold text-balance sm:text-6xl">
        Sam left in March. <span className="text-alarm">Sam can still delete your production database.</span>
      </h1>
      <p className="mt-6 max-w-xl text-lg text-muted">
        People leave, their accounts stay. Find every account your former staff can still use, before someone else does.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/sample" className="inline-block rounded-md bg-ink px-6 py-3.5 font-semibold text-white hover:bg-ink/85">
          Try the sample company
        </Link>
        <Link href="/own" className="inline-block rounded-md border border-ink px-6 py-3.5 font-semibold hover:bg-ink hover:text-white">
          Add your own files
        </Link>
        <Link href="/play" className="inline-block rounded-md border border-ink px-6 py-3.5 font-semibold hover:bg-ink hover:text-white">
          Play as Sam
        </Link>
      </div>
      <ol className="mt-16 grid gap-6 border-t border-line pt-8 sm:grid-cols-3">
        {STEPS.map(([title, text], i) => (
          <li key={title}>
            <p className="font-semibold">
              {i + 1}. {title}
            </p>
            <p className="mt-1 text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
