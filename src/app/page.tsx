import { SurfVideoGenerator } from "@/components/SurfVideoGenerator";

export default function Home() {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 py-20 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.25),_transparent_55%)]" />
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col items-center px-6">
        <SurfVideoGenerator />
      </main>
    </div>
  );
}
