"use client";
export default function SettingsError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 p-6">
      <p>Settings could not be loaded. / ဆက်တင်များ ရယူ၍မရပါ။</p>
      <button onClick={reset} className="mt-4 rounded-xl border px-4 py-2">
        Try again / ပြန်ကြိုးစားရန်
      </button>
    </div>
  );
}
