import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  Calendar,
  MapPin,
  Users,
  Clock,
  Award,
  Video,
  Building,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";
import type { Workshop, WorkshopType, LocationType } from "@/types/database";

const TYPE_CONFIG: Record<
  WorkshopType,
  { label: string; color: string; icon: string }
> = {
  workshop: { label: "Workshop", color: "bg-[#161D18] border border-[#4A7A8C]/40 text-[#4A7A8C]", icon: "🛠️" },
  campaign: { label: "Campaign", color: "bg-[#161D18] border border-[#8A6D7C]/40 text-[#8A6D7C]", icon: "📢" },
  training: { label: "Training", color: "bg-[#161D18] border border-[#5B7B54]/40 text-[#5B7B54]", icon: "📚" },
  event: { label: "Event", color: "bg-[#161D18] border border-[#A89874]/40 text-[#A89874]", icon: "🎉" },
};

const LOCATION_CONFIG: Record<
  LocationType,
  { label: string; icon: typeof MapPin }
> = {
  "in-person": { label: "In-Person", icon: Building },
  online: { label: "Online", icon: Video },
  hybrid: { label: "Hybrid", icon: Users },
};

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTimeUntil(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = date.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return "Ended";
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays <= 7) return `In ${diffDays} days`;
  return `In ${Math.ceil(diffDays / 7)} weeks`;
}

interface WorkshopCardProps {
  workshop: Workshop & { registrations_count?: number };
  isRegistered?: boolean;
}

function WorkshopCard({ workshop, isRegistered }: WorkshopCardProps) {
  const typeConfig = TYPE_CONFIG[workshop.type];
  const locationConfig = LOCATION_CONFIG[workshop.location_type];
  const LocationIcon = locationConfig.icon;

  return (
    <Card className="bg-[#232B25] border-[#333D35] rounded-sm hover:border-[#9FA99D]/40 transition-colors flex flex-col">
      <CardHeader className="pb-3 border-b border-[#333D35]/50">
        <div className="flex items-start justify-between mb-2">
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-sm ${typeConfig.color}`}>
            {typeConfig.icon} {typeConfig.label}
          </span>
          <span className="text-xs font-mono text-[#9FA99D]">
            {getTimeUntil(workshop.starts_at)}
          </span>
        </div>
        <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF] line-clamp-2">
          {workshop.title}
        </CardTitle>
        <CardDescription className="text-xs text-[#9FA99D] line-clamp-2 mt-1 leading-relaxed">
          {workshop.short_description}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 pt-4 flex-1 flex flex-col justify-between">
        <div className="space-y-2">
          {/* Date & Time */}
          <div className="flex items-center gap-2 text-xs text-[#9FA99D]">
            <Calendar className="h-3.5 w-3.5" />
            <span>
              {formatDate(workshop.starts_at)} at {formatTime(workshop.starts_at)}
            </span>
          </div>

          {/* Location */}
          <div className="flex items-center gap-2 text-xs text-[#9FA99D]">
            <LocationIcon className="h-3.5 w-3.5" />
            <span>{locationConfig.label}</span>
            {workshop.location && (
              <span className="text-[11px] truncate">• {workshop.location}</span>
            )}
          </div>
        </div>

        {/* Stats Row */}
        <div className="pt-3 border-t border-[#333D35]/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {workshop.max_participants && (
              <div className="flex items-center gap-1 text-xs text-[#9FA99D] font-mono">
                <Users className="h-3.5 w-3.5" />
                <span>
                  {workshop.registrations_count || 0}/
                  {workshop.max_participants}
                </span>
              </div>
            )}
            <div className="flex items-center gap-1 text-xs text-[#A89874] font-mono">
              <Award className="h-3.5 w-3.5" />
              <span>+{workshop.points_reward} pts</span>
            </div>
          </div>

          <Link href={`/resident/workshops/${workshop.id}`}>
            <Button
              size="sm"
              className={`rounded-sm text-xs font-medium ${
                isRegistered
                  ? "bg-[#161D18] text-[#5B7B54] border border-[#5B7B54]/40 hover:bg-[#161D18]"
                  : "bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 shadow-none"
              }`}
            >
              {isRegistered ? "Registered ✓" : "Details"}
            </Button>
          </Link>
        </div>

        {/* Tags */}
        {workshop.tags && workshop.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {workshop.tags.slice(0, 3).map((tag, i) => (
              <span key={i} className="text-[10px] font-mono px-1.5 py-0.5 rounded-sm bg-[#161D18] border border-[#333D35] text-[#9FA99D]">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

async function WorkshopsContent() {
  const supabase = await createClient();

  // Get current user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Fetch all workshops
  const { data: workshops, error } = await supabase
    .from("workshops")
    .select("*")
    .in("status", ["upcoming", "ongoing", "completed"])
    .order("starts_at", { ascending: true });

  if (error) {
    console.error("Error fetching workshops:", error);
    return (
      <div className="text-center py-10">
        <p className="text-muted-foreground">
          Unable to load workshops. Please try again later.
        </p>
      </div>
    );
  }

  // Get user's registrations if logged in
  let registeredIds: string[] = [];
  if (user) {
    const { data: registrations } = await supabase
      .from("workshop_registrations")
      .select("workshop_id")
      .eq("user_id", user.id)
      .eq("status", "registered");

    registeredIds = registrations?.map((r) => r.workshop_id) || [];
  }

  // Get registration counts
  const { data: counts } = await supabase
    .from("workshop_registrations")
    .select("workshop_id")
    .eq("status", "registered");

  const countMap: Record<string, number> = {};
  counts?.forEach((c) => {
    countMap[c.workshop_id] = (countMap[c.workshop_id] || 0) + 1;
  });

  // Split by time
  const now = new Date();
  const upcomingWorkshops =
    workshops?.filter((w) => new Date(w.starts_at) > now) || [];
  const ongoingWorkshops =
    workshops?.filter((w) => {
      const start = new Date(w.starts_at);
      const end = w.ends_at
        ? new Date(w.ends_at)
        : new Date(start.getTime() + 2 * 60 * 60 * 1000);
      return start <= now && now <= end;
    }) || [];
  const pastWorkshops =
    workshops?.filter((w) => {
      const end = w.ends_at
        ? new Date(w.ends_at)
        : new Date(new Date(w.starts_at).getTime() + 2 * 60 * 60 * 1000);
      return end < now;
    }) || [];

  const myWorkshops =
    workshops?.filter((w) => registeredIds.includes(w.id)) || [];

  return (
    <Tabs defaultValue="upcoming" className="space-y-6">
      <TabsList>
        <TabsTrigger value="upcoming">
          Upcoming ({upcomingWorkshops.length})
        </TabsTrigger>
        {ongoingWorkshops.length > 0 && (
          <TabsTrigger value="ongoing">
            Happening Now ({ongoingWorkshops.length})
          </TabsTrigger>
        )}
        <TabsTrigger value="my">
          My Registrations ({myWorkshops.length})
        </TabsTrigger>
        <TabsTrigger value="past">Past ({pastWorkshops.length})</TabsTrigger>
      </TabsList>

      <TabsContent value="upcoming">
        {upcomingWorkshops.length === 0 ? (
          <Card className="text-center py-10">
            <CardContent>
              <Sparkles className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">
                No upcoming workshops at the moment.
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Check back soon for new events!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcomingWorkshops.map((workshop) => (
              <WorkshopCard
                key={workshop.id}
                workshop={{
                  ...workshop,
                  registrations_count: countMap[workshop.id] || 0,
                }}
                isRegistered={registeredIds.includes(workshop.id)}
              />
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="ongoing">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ongoingWorkshops.map((workshop) => (
            <WorkshopCard
              key={workshop.id}
              workshop={{
                ...workshop,
                registrations_count: countMap[workshop.id] || 0,
              }}
              isRegistered={registeredIds.includes(workshop.id)}
            />
          ))}
        </div>
      </TabsContent>

      <TabsContent value="my">
        {myWorkshops.length === 0 ? (
          <Card className="text-center py-10">
            <CardContent>
              <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">
                You haven&apos;t registered for any workshops yet.
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Browse upcoming workshops and join one!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {myWorkshops.map((workshop) => (
              <WorkshopCard
                key={workshop.id}
                workshop={{
                  ...workshop,
                  registrations_count: countMap[workshop.id] || 0,
                }}
                isRegistered={true}
              />
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="past">
        {pastWorkshops.length === 0 ? (
          <Card className="text-center py-10 bg-[#232B25] border-[#333D35] rounded-sm">
            <CardContent>
              <Clock className="h-8 w-8 mx-auto mb-3 text-[#9FA99D]" />
              <p className="text-xs text-[#9FA99D]">
                No past workshops to show.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 opacity-75">
            {pastWorkshops.map((workshop) => (
              <WorkshopCard
                key={workshop.id}
                workshop={{
                  ...workshop,
                  registrations_count: countMap[workshop.id] || 0,
                }}
                isRegistered={registeredIds.includes(workshop.id)}
              />
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}

export default function WorkshopsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-2 border-b border-[#333D35]/50">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">Workshops & Events</h1>
        <p className="text-sm text-[#9FA99D] mt-1">
          Join neighborhood workshops, learn upcycling crafts, and earn verified points.
        </p>
      </div>

      {/* Quick Stream Badges */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="py-3 px-4 flex items-center justify-between">
            <span className="text-xs text-[#EBE7DF] font-medium">Workshops</span>
            <span className="text-sm">🛠️</span>
          </CardContent>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="py-3 px-4 flex items-center justify-between">
            <span className="text-xs text-[#EBE7DF] font-medium">Campaigns</span>
            <span className="text-sm">📢</span>
          </CardContent>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="py-3 px-4 flex items-center justify-between">
            <span className="text-xs text-[#EBE7DF] font-medium">Trainings</span>
            <span className="text-sm">📚</span>
          </CardContent>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="py-3 px-4 flex items-center justify-between">
            <span className="text-xs text-[#EBE7DF] font-medium">Community</span>
            <span className="text-sm">🎉</span>
          </CardContent>
        </Card>
      </div>

      {/* Workshops List */}
      <Suspense
        fallback={
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse bg-[#232B25] border-[#333D35] rounded-sm">
                <CardHeader>
                  <div className="h-5 bg-[#161D18] rounded w-20 mb-2" />
                  <div className="h-5 bg-[#161D18] rounded w-3/4" />
                  <div className="h-3 bg-[#161D18] rounded w-full mt-2" />
                </CardHeader>
                <CardContent>
                  <div className="h-3 bg-[#161D18] rounded w-2/3 mb-2" />
                  <div className="h-3 bg-[#161D18] rounded w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        }
      >
        <WorkshopsContent />
      </Suspense>
    </div>
  );
}
