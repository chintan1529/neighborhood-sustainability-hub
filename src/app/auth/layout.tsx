import Link from "next/link";
import Image from "next/image";
import { Camera, Route, Factory } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#161D18] text-[#EBE7DF] font-sans selection:bg-[#232B25] selection:text-[#EBE7DF] flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Panel — Editorial Documentary & Mission (lg+ screens) */}
      <div className="relative hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between p-12 bg-[#121714] border-r border-[#333D35]/60 overflow-hidden">
        {/* Low-opacity documentary photography backdrop */}
        <div className="absolute inset-0 z-0">
          <Image
            src="https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1600&q=80"
            alt="Community waste management and recycling sorting"
            fill
            sizes="45vw"
            className="object-cover opacity-20 filter saturate-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121714] via-[#121714]/80 to-[#121714]/60" />
        </div>

        {/* Top: Wordmark */}
        <div className="relative z-10">
          <Link
            href="/"
            className="group inline-flex flex-col focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EBE7DF]"
          >
            <span className="font-serif text-xl tracking-tight text-[#EBE7DF]">
              Neighborhood Sustainability Hub
            </span>
            <span className="text-[10px] tracking-widest text-[#9FA99D] uppercase">
              Civic Waste Platform
            </span>
          </Link>
        </div>

        {/* Middle: Editorial Narrative & Stakeholder Triangle */}
        <div className="relative z-10 my-auto py-12 space-y-8">
          <div className="space-y-3">
            <h2 className="font-serif text-3xl xl:text-4xl text-[#EBE7DF] leading-tight">
              Hyperlocal waste stewardship, verified from street to sorter.
            </h2>
            <p className="text-sm text-[#9FA99D] leading-relaxed">
              Every login connects directly to Bengaluru ward operations, empowering
              citizens, informal collectors, and certified recyclers.
            </p>
          </div>

          <div className="space-y-4 pt-2 border-t border-[#333D35]/60">
            {[
              {
                icon: Camera,
                title: "Residents",
                desc: "Instant camera reporting & verified civic karma",
              },
              {
                icon: Route,
                title: "Collectors",
                desc: "Algorithmic route dispatch & fair salvage pay",
              },
              {
                icon: Factory,
                title: "Recyclers",
                desc: "Certified digital intake & open municipal traceability",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded bg-[#19211B] border border-[#333D35] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Icon className="h-4 w-4 text-[#EBE7DF]" />
                  </div>
                  <div className="text-xs">
                    <div className="text-[#EBE7DF] font-medium">{item.title}</div>
                    <div className="text-[#9FA99D]">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom: Quiet Pull-quote */}
        <div className="relative z-10 pt-6 border-t border-[#333D35]/50">
          <blockquote className="space-y-2">
            <p className="font-serif italic text-xs text-[#EBE7DF]/80 leading-relaxed">
              “When waste collection is treated as shared civic infrastructure,
              entire neighborhoods transform.”
            </p>
            <footer className="text-[11px] text-[#9FA99D]">
              Bengaluru Civic Forum · BBMP Ward Network
            </footer>
          </blockquote>
        </div>
      </div>

      {/* Right Panel — Centered Form Container */}
      <div className="flex-1 lg:col-span-7 xl:col-span-7 flex items-center justify-center p-6 sm:p-12 lg:p-16 relative">
        {/* Subtle top bar for mobile back to home */}
        <div className="lg:hidden absolute top-6 left-6">
          <Link
            href="/"
            className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
          >
            ← Home
          </Link>
        </div>

        <div className="w-full max-w-md my-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
