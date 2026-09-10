"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Loader2 } from "lucide-react";
import { createChallenge } from "@/app/actions/admin";
import { useToast } from "@/hooks/use-toast";

export function ChallengeFormDialog() {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    targetCount: "10",
    rewardPoints: "50",
    startsAt: new Date().toISOString().split("T")[0],
    endsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0],
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const form = new FormData();
    form.append("title", formData.title);
    form.append("description", formData.description);
    form.append("targetCount", formData.targetCount);
    form.append("rewardPoints", formData.rewardPoints);
    form.append("startsAt", formData.startsAt);
    form.append("endsAt", formData.endsAt);

    const result = await createChallenge(form);

    if (result.error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
    } else {
      toast({
        title: "Challenge Initiated",
        description: "Community challenge created and queued.",
      });
      setOpen(false);
      // Reset form
      setFormData({
        title: "",
        description: "",
        targetCount: "10",
        rewardPoints: "50",
        startsAt: new Date().toISOString().split("T")[0],
        endsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
      });
    }
    setIsLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-9 px-3.5">
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Initiate Challenge
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px] bg-[#232B25] border-[#333D35] text-[#EBE7DF] rounded-sm">
        <form onSubmit={handleSubmit}>
          <DialogHeader className="border-b border-[#333D35] pb-3">
            <DialogTitle className="font-serif text-xl text-[#EBE7DF]">Design Community Challenge</DialogTitle>
            <DialogDescription className="text-xs text-[#9FA99D]">
              Configure participatory neighborhood targets, point rewards, and activation dates.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-3">
            <div className="grid gap-1.5">
              <Label htmlFor="title" className="text-xs text-[#EBE7DF]">Challenge Title *</Label>
              <Input
                id="title"
                placeholder="e.g. Ward Polymer Divergence Drive"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                required
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="description" className="text-xs text-[#EBE7DF]">Objective Description</Label>
              <Textarea
                id="description"
                placeholder="Detail the behavioral criteria and eligible sorting actions..."
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs min-h-[70px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="targetCount" className="text-xs text-[#EBE7DF]">Target Submissions *</Label>
                <Input
                  id="targetCount"
                  type="number"
                  min="1"
                  value={formData.targetCount}
                  onChange={(e) =>
                    setFormData({ ...formData, targetCount: e.target.value })
                  }
                  required
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="rewardPoints" className="text-xs text-[#EBE7DF]">Incentive Points *</Label>
                <Input
                  id="rewardPoints"
                  type="number"
                  min="0"
                  value={formData.rewardPoints}
                  onChange={(e) =>
                    setFormData({ ...formData, rewardPoints: e.target.value })
                  }
                  required
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="startsAt" className="text-xs text-[#EBE7DF]">Start Date *</Label>
                <Input
                  id="startsAt"
                  type="date"
                  value={formData.startsAt}
                  onChange={(e) =>
                    setFormData({ ...formData, startsAt: e.target.value })
                  }
                  required
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="endsAt" className="text-xs text-[#EBE7DF]">Conclusion Date *</Label>
                <Input
                  id="endsAt"
                  type="date"
                  value={formData.endsAt}
                  onChange={(e) =>
                    setFormData({ ...formData, endsAt: e.target.value })
                  }
                  required
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="border-t border-[#333D35] pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="bg-[#161D18] border-[#333D35] text-[#9FA99D] hover:text-[#EBE7DF] rounded-sm text-xs h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-9"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                  Publishing...
                </>
              ) : (
                "Publish Challenge"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
