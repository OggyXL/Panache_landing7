import Link from "next/link";
import { Garment } from "@/components/garment";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-sky px-5 text-center">
      <div>
        <Garment type="sneakers" color="#ff6f2f" className="mx-auto w-52" />
        <h1 className="mt-2 text-4xl font-extrabold">This page has walked off</h1>
        <p className="mt-3">The address may be mistyped, or the thing it showed was deleted.</p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-wine px-6 font-semibold text-white">
          Back to WearWise
        </Link>
      </div>
    </main>
  );
}
