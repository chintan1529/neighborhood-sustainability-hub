import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Bell, Check, Trash2, Settings } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";
import type { Notification, NotificationType } from "@/types/database";
import { revalidatePath } from "next/cache";

const TYPE_LABELS: Record<
  NotificationType,
  { label: string; icon: string; color: string }
> = {
  report_status: {
    label: "Report Updates",
    icon: "📋",
    color: "bg-[#161D18] border border-[#4A7A8C]/40 text-[#4A7A8C]",
  },
  message: {
    label: "Messages",
    icon: "💬",
    color: "bg-[#161D18] border border-[#5B7B54]/40 text-[#5B7B54]",
  },
  workshop: {
    label: "Workshops",
    icon: "📅",
    color: "bg-[#161D18] border border-[#8A6D7C]/40 text-[#8A6D7C]",
  },
  challenge: {
    label: "Challenges",
    icon: "🏆",
    color: "bg-[#161D18] border border-[#A89874]/40 text-[#A89874]",
  },
  points: {
    label: "Points",
    icon: "⭐",
    color: "bg-[#161D18] border border-[#A89874]/40 text-[#A89874]",
  },
  badge: { label: "Badges", icon: "🏅", color: "bg-[#161D18] border border-[#A89874]/40 text-[#A89874]" },
  system: { label: "System", icon: "⚙️", color: "bg-[#161D18] border border-[#333D35] text-[#9FA99D]" },
  new_offer: {
    label: "New Offer",
    icon: "🔔",
    color: "bg-[#161D18] border border-[#4A7A8C]/40 text-[#4A7A8C]",
  },
  offer_accepted: {
    label: "Offer Accepted",
    icon: "✅",
    color: "bg-[#161D18] border border-[#5B7B54]/40 text-[#5B7B54]",
  },
  pickup_scheduled: {
    label: "Pickup Scheduled",
    icon: "📅",
    color: "bg-[#161D18] border border-[#8A6D7C]/40 text-[#8A6D7C]",
  },
  transaction_completed: {
    label: "Transaction Completed",
    icon: "✅",
    color: "bg-[#161D18] border border-[#5B7B54]/40 text-[#5B7B54]",
  },
};

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Server actions
async function markAsRead(formData: FormData) {
  "use server";
  const notificationId = formData.get("notificationId") as string;
  const supabase = await createClient();

  await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", notificationId);

  revalidatePath("/resident/notifications");
}

async function markAllAsRead() {
  "use server";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    await supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("is_read", false);
  }

  revalidatePath("/resident/notifications");
}

async function deleteNotification(formData: FormData) {
  "use server";
  const notificationId = formData.get("notificationId") as string;
  const supabase = await createClient();

  await supabase.from("notifications").delete().eq("id", notificationId);

  revalidatePath("/resident/notifications");
}

async function clearAllRead() {
  "use server";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    await supabase
      .from("notifications")
      .delete()
      .eq("user_id", user.id)
      .eq("is_read", true);
  }

  revalidatePath("/resident/notifications");
}

async function NotificationsContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Card className="text-center py-10">
        <CardContent>
          <p className="text-muted-foreground">
            Please log in to view notifications.
          </p>
        </CardContent>
      </Card>
    );
  }

  const { data: notifications, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching notifications:", error);
    return (
      <Card className="text-center py-10">
        <CardContent>
          <p className="text-muted-foreground">Unable to load notifications.</p>
        </CardContent>
      </Card>
    );
  }

  const allNotifications = (notifications as Notification[]) || [];
  const unreadNotifications = allNotifications.filter((n) => !n.is_read);
  const readNotifications = allNotifications.filter((n) => n.is_read);

  if (allNotifications.length === 0) {
    return (
      <Card className="text-center py-16 bg-[#232B25] border-[#333D35] rounded-sm">
        <CardContent>
          <Bell className="h-10 w-10 mx-auto mb-4 text-[#9FA99D]" />
          <h3 className="font-serif text-lg font-normal text-[#EBE7DF] mb-2">No notifications</h3>
          <p className="text-sm text-[#9FA99D]">
            You&apos;re all caught up! Check back later for system updates.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Action Buttons */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2 py-0.5 rounded-sm border border-[#4A7A8C]/40 bg-[#161D18] text-[#4A7A8C]">
            {unreadNotifications.length} unread
          </span>
          <span className="px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D]">
            {allNotifications.length} total
          </span>
        </div>
        <div className="flex items-center gap-2">
          {unreadNotifications.length > 0 && (
            <form action={markAllAsRead}>
              <Button type="submit" variant="outline" size="sm" className="bg-[#161D18] border-[#333D35] text-xs text-[#EBE7DF] hover:bg-[#232B25] rounded-sm">
                <Check className="h-3.5 w-3.5 mr-1 text-[#9FA99D]" />
                Mark all read
              </Button>
            </form>
          )}
          {readNotifications.length > 0 && (
            <form action={clearAllRead}>
              <Button type="submit" variant="outline" size="sm" className="bg-[#161D18] border-[#333D35] text-xs text-[#9FA99D] hover:text-[#EBE7DF] hover:bg-[#232B25] rounded-sm">
                <Trash2 className="h-3.5 w-3.5 mr-1" />
                Clear read
              </Button>
            </form>
          )}
        </div>
      </div>

      {/* Notifications Tabs */}
      <Tabs defaultValue="all">
        <TabsList className="bg-[#161D18] border border-[#333D35] rounded-sm p-0.5">
          <TabsTrigger value="all" className="rounded-sm text-xs data-[state=active]:bg-[#232B25] data-[state=active]:text-[#EBE7DF] text-[#9FA99D]">
            All ({allNotifications.length})
          </TabsTrigger>
          <TabsTrigger value="unread" className="rounded-sm text-xs data-[state=active]:bg-[#232B25] data-[state=active]:text-[#EBE7DF] text-[#9FA99D]">
            Unread ({unreadNotifications.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-3 mt-4">
          {allNotifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
            />
          ))}
        </TabsContent>

        <TabsContent value="unread" className="space-y-3 mt-4">
          {unreadNotifications.length === 0 ? (
            <Card className="text-center py-8 bg-[#232B25] border-[#333D35] rounded-sm">
              <CardContent>
                <Check className="h-6 w-6 mx-auto mb-2 text-[#5B7B54]" />
                <p className="text-xs text-[#9FA99D]">All caught up!</p>
              </CardContent>
            </Card>
          ) : (
            unreadNotifications.map((notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
              />
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NotificationCard({ notification }: { notification: Notification }) {
  const typeInfo = TYPE_LABELS[notification.type] || TYPE_LABELS.system;

  return (
    <Card
      className={`rounded-sm transition-colors ${
        !notification.is_read
          ? "border-[#4A7A8C]/40 bg-[#19211B]"
          : "border-[#333D35] bg-[#232B25]"
      }`}
    >
      <CardContent className="py-4">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 text-2xl">{typeInfo.icon}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className={`inline-block text-[10px] font-mono px-2 py-0.5 rounded-sm mb-1.5 ${typeInfo.color}`}
                >
                  {typeInfo.label}
                </span>
                <h4
                  className={`text-sm ${!notification.is_read ? "font-medium text-[#EBE7DF]" : "text-[#9FA99D]"}`}
                >
                  {notification.title}
                </h4>
              </div>
              <span className="text-[11px] font-mono text-[#9FA99D] whitespace-nowrap">
                {formatDate(notification.created_at)}
              </span>
            </div>
            {notification.body && (
              <p className="text-xs text-[#9FA99D] mt-1 leading-relaxed">
                {notification.body}
              </p>
            )}
            <div className="flex items-center gap-2 mt-3">
              {notification.action_url && (
                <Link href={notification.action_url}>
                  <Button size="sm" variant="outline" className="h-7 text-xs bg-[#161D18] border-[#333D35] text-[#EBE7DF] hover:bg-[#232B25] rounded-sm">
                    View Details
                  </Button>
                </Link>
              )}
              {!notification.is_read && (
                <form action={markAsRead}>
                  <input
                    type="hidden"
                    name="notificationId"
                    value={notification.id}
                  />
                  <Button type="submit" size="sm" variant="ghost" className="h-7 text-xs text-[#9FA99D] hover:text-[#EBE7DF] hover:bg-[#161D18]">
                    <Check className="h-3.5 w-3.5 mr-1" />
                    Mark read
                  </Button>
                </form>
              )}
              <form action={deleteNotification}>
                <input
                  type="hidden"
                  name="notificationId"
                  value={notification.id}
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0 text-[#9FA99D] hover:text-red-400 hover:bg-[#161D18]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </form>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[#333D35]/50">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">Notifications</h1>
          <p className="text-sm text-[#9FA99D] mt-1">
            Activity feed, status updates, and community alerts.
          </p>
        </div>
        <Link href="/resident/settings/notifications">
          <Button variant="outline" className="bg-[#161D18] border-[#333D35] text-xs text-[#EBE7DF] hover:bg-[#232B25] rounded-sm">
            <Settings className="h-3.5 w-3.5 mr-2 text-[#9FA99D]" />
            Preferences
          </Button>
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse bg-[#232B25] border-[#333D35] rounded-sm">
                <CardContent className="py-4">
                  <div className="flex items-start gap-4">
                    <div className="h-8 w-8 bg-[#161D18] rounded-sm" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-[#161D18] rounded w-24" />
                      <div className="h-4 bg-[#161D18] rounded w-3/4" />
                      <div className="h-3 bg-[#161D18] rounded w-1/2" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        }
      >
        <NotificationsContent />
      </Suspense>
    </div>
  );
}
