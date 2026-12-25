"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-[70dvh] place-items-center px-5 text-center">
      <div>
        <h1 className="text-3xl font-extrabold">Something went wrong</h1>
        <p className="mt-3 text-mute">Your wardrobe is safe. Try loading this page again.</p>
        <button type="button" onClick={reset} className="mt-6 min-h-11 rounded-full bg-wine px-6 font-semibold text-white">
          Try again
        </button>
      </div>
    </main>
  );
}
