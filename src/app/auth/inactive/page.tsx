import Link from "next/link";
import { ShieldAlert } from "lucide-react";

import { signout } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";

export default function AccountUnavailablePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#333D35] bg-[#19211B]">
          <ShieldAlert className="h-5 w-5 text-[#A89874]" />
        </div>
        <div className="space-y-1">
          <h1 className="font-serif text-2xl text-[#EBE7DF]">
            Account unavailable
          </h1>
          <p className="text-sm leading-relaxed text-[#9FA99D]">
            Your session is valid, but this account is inactive or no longer has
            access to the requested area. Contact a neighborhood administrator
            if you believe this is a mistake.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-[#333D35]/60 pt-6 sm:flex-row sm:items-center">
        <form action={signout}>
          <Button
            type="submit"
            className="w-full bg-[#EBE7DF] text-[#161D18] hover:bg-[#d8d3c8] sm:w-auto"
          >
            Sign out
          </Button>
        </form>
        <Button
          asChild
          variant="outline"
          className="w-full border-[#333D35] bg-transparent text-[#EBE7DF] hover:bg-[#19211B] sm:w-auto"
        >
          <Link href="/">Return home</Link>
        </Button>
      </div>
    </div>
  );
}
