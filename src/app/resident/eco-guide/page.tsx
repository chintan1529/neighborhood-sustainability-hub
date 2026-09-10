import { Bot, Sparkles } from "lucide-react";
import { EcoGuideChat } from "@/components/eco-guide/eco-guide-chat";

export const metadata = {
  title: "Eco Guide — AI Waste Assistant",
  description:
    "Get instant AI-powered advice on waste disposal, recycling, and composting",
};

export default function EcoGuidePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 pb-2 border-b border-[#333D35]/50">
        <div className="w-10 h-10 rounded-sm bg-[#232B25] border border-[#333D35] flex items-center justify-center">
          <Bot className="h-5 w-5 text-[#9FA99D]" />
        </div>
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-tight flex items-center gap-2 text-[#EBE7DF]">
            Eco Guide
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D] text-[10px] font-mono">
              <Sparkles className="h-3 w-3" />
              AI
            </span>
          </h1>
          <p className="text-[#9FA99D] text-sm mt-1">
            Instant guidance on waste segregation, stream recycling, and local composting protocols.
          </p>
        </div>
      </div>

      <EcoGuideChat />
    </div>
  );
}
