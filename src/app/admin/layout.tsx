import { requirePageAuth } from "@/lib/page-auth";
import { Sidebar } from "@/components/layout/sidebar";
import Header from "@/components/layout/header";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await requirePageAuth(["admin"]);

  const userData = {
    full_name: profile.full_name,
    email: user.email,
    avatar_url: profile.avatar_url,
  };

  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-[#161D18] text-[#EBE7DF]">
      <div className="hidden border-r border-[#333D35] bg-[#121714] md:block md:w-60 lg:w-64 shrink-0">
        <Sidebar role="admin" className="h-screen sticky top-0" />
      </div>
      <div className="flex-1 flex flex-col min-w-0">
        <Header role="admin" user={userData} />
        <main className="flex-1 p-6 md:p-8 bg-[#161D18]">{children}</main>
      </div>
    </div>
  );
}
