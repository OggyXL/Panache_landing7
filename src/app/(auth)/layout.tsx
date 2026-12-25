import Link from "next/link";
import { Garment } from "@/components/garment";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <Link href="/" className="self-start text-wine" aria-label="WearWise home">
          <Logo />
        </Link>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</main>
      </div>
      <div className="relative hidden overflow-hidden bg-wine md:block" aria-hidden="true">
        <Garment type="coat" color="#cde5f5" className="absolute -top-[4%] left-[18%] w-[86%]" />
        <Garment type="skirt" color="#ff6f2f" className="absolute bottom-[-6%] left-[-10%] w-[68%] -rotate-6" />
        <Garment type="boots" color="#f3c9d3" className="absolute right-[2%] bottom-[2%] w-[36%]" />
      </div>
    </div>
  );
}
