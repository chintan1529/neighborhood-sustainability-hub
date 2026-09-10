import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { MessageSquare, Search, FileText, HelpCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import type { ConversationType } from "@/types/database";
import { NewConversationDialog } from "@/components/messages/new-conversation-dialog";

const TYPE_CONFIG: Record<
  ConversationType,
  { label: string; icon: typeof MessageSquare; color: string }
> = {
  direct: {
    label: "Direct Message",
    icon: MessageSquare,
    color: "text-[#4A7A8C]",
  },
  report: {
    label: "Report Discussion",
    icon: FileText,
    color: "text-[#5B7B54]",
  },
  support: { label: "Support", icon: HelpCircle, color: "text-[#A89874]" },
};

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays < 7) return `${diffDays}d`;
  return date.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

function getInitials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface ConversationPreview {
  id: string;
  type: ConversationType;
  title: string | null;
  last_message_at: string;
  other_participant: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
  last_message: {
    content: string;
    sender_id: string;
  } | null;
  unread_count: number;
}

async function ConversationsContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Card className="text-center py-10 bg-[#232B25] border-[#333D35]">
        <CardContent>
          <p className="text-xs text-[#9FA99D]">
            Please authenticate to view dispatches.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Get all conversations the user is part of
  const { data: participations, error: partError } = await (
    supabase.from("conversation_participants") as any
  )
    .select("conversation_id, last_read_at")
    .eq("user_id", user.id);

  if (partError) {
    console.error("Error fetching conversations:", partError);
    return (
      <Card className="text-center py-10 bg-[#232B25] border-[#333D35]">
        <CardContent>
          <p className="text-xs text-[#9FA99D]">
            Error loading communications.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!participations || participations.length === 0) {
    return (
      <div className="text-center py-12 border border-[#333D35] bg-[#232B25]">
        <MessageSquare className="h-8 w-8 text-[#9FA99D] mx-auto mb-2 opacity-50" />
        <p className="font-serif text-base text-[#EBE7DF]">No Message Threads Yet</p>
        <p className="text-xs text-[#9FA99D] mt-1">
          Direct dialogue channels with logistics partners, collectors, and hub administrators will appear here.
        </p>
      </div>
    );
  }

  const conversationIds = participations.map(
    (p: { conversation_id: string }) => p.conversation_id,
  );

  // Fetch conversations details
  const { data: conversations } = await (
    supabase.from("conversations") as any
  )
    .select("id, type, title, last_message_at")
    .in("id", conversationIds)
    .order("last_message_at", { ascending: false });

  if (!conversations || conversations.length === 0) {
    return (
      <div className="text-center py-12 border border-[#333D35] bg-[#232B25]">
        <p className="text-xs text-[#9FA99D]">No active conversations found.</p>
      </div>
    );
  }

  // Fetch other participants for each conversation
  const { data: allParticipants } = await (
    supabase.from("conversation_participants") as any
  )
    .select("conversation_id, user_id, profiles(id, full_name, avatar_url)")
    .in("conversation_id", conversationIds)
    .neq("user_id", user.id);

  // Fetch last message for each conversation
  const previews: ConversationPreview[] = await Promise.all(
    conversations.map(async (conv: any) => {
      const { data: lastMsg } = await (supabase.from("messages") as any)
        .select("content, sender_id")
        .eq("conversation_id", conv.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      const otherPart = allParticipants?.find(
        (p: any) => p.conversation_id === conv.id,
      );

      const userPart = participations.find(
        (p: any) => p.conversation_id === conv.id,
      );
      const lastReadAt = userPart?.last_read_at || "1970-01-01";

      const { count } = await (supabase.from("messages") as any)
        .select("*", { count: "exact", head: true })
        .eq("conversation_id", conv.id)
        .gt("created_at", lastReadAt)
        .neq("sender_id", user.id);

      return {
        id: conv.id,
        type: conv.type,
        title: conv.title,
        last_message_at: conv.last_message_at,
        other_participant: otherPart?.profiles || null,
        last_message: lastMsg || null,
        unread_count: count || 0,
      };
    }),
  );

  return (
    <div className="space-y-2">
      {previews.map((conv) => {
        const typeConfig = TYPE_CONFIG[conv.type] || TYPE_CONFIG.direct;
        const displayName =
          conv.type === "direct"
            ? conv.other_participant?.full_name || "Facility Partner"
            : conv.title || `${typeConfig.label}`;

        return (
          <Link
            key={conv.id}
            href={`/recycler/messages/${conv.id}`}
            className="block"
          >
            <Card
              className={`bg-[#232B25] border-[#333D35] rounded-sm hover:border-[#9FA99D]/40 transition-colors ${
                conv.unread_count > 0 ? "border-[#4A7A8C]/50 bg-[#19211B]" : ""
              }`}
            >
              <CardContent className="py-3 px-4">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10 border border-[#333D35] rounded-sm">
                    <AvatarImage
                      src={conv.other_participant?.avatar_url || undefined}
                    />
                    <AvatarFallback className="bg-[#161D18] text-[#EBE7DF] rounded-sm text-xs">
                      {conv.type === "direct"
                        ? getInitials(conv.other_participant?.full_name || null)
                        : typeConfig.icon === FileText
                          ? "📋"
                          : "💬"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h4
                          className={`text-sm truncate ${
                            conv.unread_count > 0 ? "font-medium text-[#EBE7DF]" : "text-[#9FA99D]"
                          }`}
                        >
                          {displayName}
                        </h4>
                        {conv.type !== "direct" && (
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] ${typeConfig.color}`}
                          >
                            {typeConfig.label}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-[#9FA99D]">
                        {formatTimeAgo(conv.last_message_at)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <p
                        className={`text-xs truncate ${
                          conv.unread_count > 0 ? "text-[#EBE7DF]" : "text-[#9FA99D]"
                        }`}
                      >
                        {conv.last_message?.content || "No messages yet"}
                      </p>
                      {conv.unread_count > 0 && (
                        <span className="ml-2 bg-[#161D18] text-[#5B7B54] border border-[#5B7B54]/40 text-[10px] font-mono h-4 min-w-4 px-1 rounded-sm flex items-center justify-center">
                          {conv.unread_count > 9 ? "9+" : conv.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

export default function RecyclerMessagesPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#333D35]">
        <div>
          <h1 className="font-serif text-3xl text-[#EBE7DF]">
            Communications
          </h1>
          <p className="text-xs text-[#9FA99D] mt-1">
            Direct dialogue channels with logistics partners, collectors, and hub administrators
          </p>
        </div>
        <NewConversationDialog basePath="/recycler/messages" />
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9FA99D]" />
        <Input
          placeholder="Search communications..."
          className="pl-9 bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm placeholder:text-[#9FA99D]/60 focus-visible:ring-1 focus-visible:ring-[#9FA99D] h-9 text-xs"
          disabled
        />
      </div>

      <Suspense
        fallback={
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse bg-[#232B25] border-[#333D35] rounded-sm">
                <CardContent className="py-3 px-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-[#161D18] rounded-sm" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 bg-[#161D18] rounded w-32" />
                      <div className="h-3 bg-[#161D18] rounded w-48" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        }
      >
        <ConversationsContent />
      </Suspense>
    </div>
  );
}
