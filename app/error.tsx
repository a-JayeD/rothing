"use client";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="grid min-h-svh place-items-center bg-cream px-6 py-16 text-center">
      <div>
        <h1 className="display text-4xl text-forest sm:text-5xl">পাতাটি খোলা গেল না</h1>
        <p className="mt-3 text-lg text-ink-soft">সাময়িক একটি সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।</p>
        <button type="button" onClick={retry} className="mt-8 inline-flex min-h-13 items-center rounded-full bg-forest px-8 text-lg font-semibold text-paper transition-colors hover:bg-leaf">
          আবার চেষ্টা করি
        </button>
      </div>
    </main>
  );
}
