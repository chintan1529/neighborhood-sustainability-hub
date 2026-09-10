import { ReportWizard } from "@/components/report/report-wizard";

export default function NewReportPage() {
  return (
    <div className="space-y-6">
      <div className="pb-2 border-b border-[#333D35]/50">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">Submit Waste Stream</h1>
        <p className="text-sm text-[#9FA99D] mt-1">
          Capture segregated waste, verify AI classification, and schedule collection.
        </p>
      </div>
      <ReportWizard />
    </div>
  );
}
