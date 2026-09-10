import dynamic from "next/dynamic";

const PriorityQueueClient = dynamic(
  () => import("@/components/dashboard/priority-queue-client"),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-6">
        <div className="h-10 w-64 bg-[#232B25] border border-[#333D35] animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-20 bg-[#232B25] border border-[#333D35] animate-pulse" />
          ))}
        </div>
        <div className="h-10 w-full bg-[#232B25] border border-[#333D35] animate-pulse" />
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-[#232B25] border border-[#333D35] animate-pulse" />
          ))}
        </div>
      </div>
    ),
  },
);

import { PredictedHotspots } from "@/components/collector/predicted-hotspots";

export default function CollectorQueuePage() {
  return (
    <div className="space-y-8">
      <header className="border-b border-[#333D35] pb-5">
        <h1 className="font-serif text-3xl text-[#EBE7DF]">
          Collector Dispatch & Priority Queue
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1.5 leading-relaxed">
          Dynamic real-time collection priority ordering based on composite decay, volume scoring, and SLA triggers.
        </p>
      </header>

      {/* AI Proactive Recommendations Section */}
      <PredictedHotspots />

      <div className="bg-[#232B25] border border-[#333D35] p-6">
        <PriorityQueueClient />
      </div>
    </div>
  );
}
