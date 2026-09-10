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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Loader2 } from "lucide-react";
import { createWorkshop } from "@/app/actions/admin";
import { useToast } from "@/hooks/use-toast";

export function WorkshopFormDialog() {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    title: "",
    shortDescription: "",
    description: "",
    type: "workshop",
    locationType: "in-person",
    location: "",
    maxParticipants: "",
    pointsReward: "50",
    startsAt: "",
    endsAt: "",
    tags: "",
  });

  const resetForm = () => {
    setFormData({
      title: "",
      shortDescription: "",
      description: "",
      type: "workshop",
      locationType: "in-person",
      location: "",
      maxParticipants: "",
      pointsReward: "50",
      startsAt: "",
      endsAt: "",
      tags: "",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const form = new FormData();
    form.append("title", formData.title);
    form.append("shortDescription", formData.shortDescription);
    form.append("description", formData.description);
    form.append("type", formData.type);
    form.append("locationType", formData.locationType);
    form.append("location", formData.location);
    form.append("maxParticipants", formData.maxParticipants);
    form.append("pointsReward", formData.pointsReward);
    form.append("startsAt", formData.startsAt);
    form.append("endsAt", formData.endsAt);
    form.append("tags", formData.tags);

    const result = await createWorkshop(form);

    if (result.error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
    } else {
      toast({
        title: "Session Scheduled",
        description: "Community workshop scheduled and announced.",
      });
      setOpen(false);
      resetForm();
    }
    setIsLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-9 px-3.5">
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Schedule Workshop
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[560px] bg-[#232B25] border-[#333D35] text-[#EBE7DF] rounded-sm max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader className="border-b border-[#333D35] pb-3">
            <DialogTitle className="font-serif text-xl text-[#EBE7DF]">Program Community Workshop</DialogTitle>
            <DialogDescription className="text-xs text-[#9FA99D]">
              Schedule educational seminars, material upcycling clinics, or neighborhood cleanups.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-3">
            <div className="grid gap-1.5">
              <Label htmlFor="title" className="text-xs text-[#EBE7DF]">Session Title *</Label>
              <Input
                id="title"
                placeholder="e.g. Masterclass: Aerobic Micro-Composting"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                required
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="shortDescription" className="text-xs text-[#EBE7DF]">Brief Synopsis</Label>
              <Input
                id="shortDescription"
                placeholder="One sentence overview for directory preview"
                value={formData.shortDescription}
                onChange={(e) =>
                  setFormData({ ...formData, shortDescription: e.target.value })
                }
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="description" className="text-xs text-[#EBE7DF]">Full Curriculum / Agenda</Label>
              <Textarea
                id="description"
                placeholder="Instructor background, required tools, and syllabus breakdown..."
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs min-h-[70px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="type" className="text-xs text-[#EBE7DF]">Category *</Label>
                <Select
                  value={formData.type}
                  onValueChange={(val) =>
                    setFormData({ ...formData, type: val })
                  }
                >
                  <SelectTrigger className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#232B25] border-[#333D35] text-[#EBE7DF] rounded-sm">
                    <SelectItem value="workshop">Workshop</SelectItem>
                    <SelectItem value="campaign">Awareness Campaign</SelectItem>
                    <SelectItem value="training">Field Training</SelectItem>
                    <SelectItem value="event">Community Event</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="locationType" className="text-xs text-[#EBE7DF]">Format *</Label>
                <Select
                  value={formData.locationType}
                  onValueChange={(val) =>
                    setFormData({ ...formData, locationType: val })
                  }
                >
                  <SelectTrigger className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9">
                    <SelectValue placeholder="Select format" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#232B25] border-[#333D35] text-[#EBE7DF] rounded-sm">
                    <SelectItem value="in-person">In-Person Civic Center</SelectItem>
                    <SelectItem value="online">Online Broadcast</SelectItem>
                    <SelectItem value="hybrid">Hybrid Node</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="location" className="text-xs text-[#EBE7DF]">Venue Coordinates / URL</Label>
              <Input
                id="location"
                placeholder="Physical address or livestream link"
                value={formData.location}
                onChange={(e) =>
                  setFormData({ ...formData, location: e.target.value })
                }
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="startsAt" className="text-xs text-[#EBE7DF]">Commencement Date & Time *</Label>
                <Input
                  id="startsAt"
                  type="datetime-local"
                  value={formData.startsAt}
                  onChange={(e) =>
                    setFormData({ ...formData, startsAt: e.target.value })
                  }
                  required
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="endsAt" className="text-xs text-[#EBE7DF]">Conclusion Date & Time</Label>
                <Input
                  id="endsAt"
                  type="datetime-local"
                  value={formData.endsAt}
                  onChange={(e) =>
                    setFormData({ ...formData, endsAt: e.target.value })
                  }
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="maxParticipants" className="text-xs text-[#EBE7DF]">Capacity Ceiling</Label>
                <Input
                  id="maxParticipants"
                  type="number"
                  placeholder="Leave empty for open"
                  value={formData.maxParticipants}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maxParticipants: e.target.value,
                    })
                  }
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pointsReward" className="text-xs text-[#EBE7DF]">Civic Attendance Dividend</Label>
                <Input
                  id="pointsReward"
                  type="number"
                  value={formData.pointsReward}
                  onChange={(e) =>
                    setFormData({ ...formData, pointsReward: e.target.value })
                  }
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tags" className="text-xs text-[#EBE7DF]">Keywords / Tags (comma separated)</Label>
              <Input
                id="tags"
                placeholder="composting, organic, upcycling, zero-waste"
                value={formData.tags}
                onChange={(e) =>
                  setFormData({ ...formData, tags: e.target.value })
                }
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
              />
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
                  Scheduling...
                </>
              ) : (
                "Publish Session"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
