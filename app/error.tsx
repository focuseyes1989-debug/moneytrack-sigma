"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main role="alert" className="mx-auto mt-16 max-w-lg space-y-5 rounded-2xl border bg-white p-8">
      <h1 className="text-xl font-semibold">MoneyTrack</h1>
      <p className="leading-loose">ယာယီဖွင့်၍မရပါ။ ခဏကြာမှ ပြန်ကြိုးစားပါ။</p>
      <p className="text-sm text-slate-500">
        Temporarily unavailable. Please try again in a moment.
      </p>
      <button onClick={reset} className="rounded-xl bg-emerald-800 px-5 py-3 text-white">
        ပြန်ကြိုးစားရန် / Try again
      </button>
    </main>
  );
}
