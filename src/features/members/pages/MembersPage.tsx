import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { membershipsService, type MemberWithProfile } from "@/services/memberships";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { toMemberProfile } from "@/shared/constants/routes";

const initials = (name?: string | null) =>
  (name ?? "?").split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

const MembersPage = () => {
  const navigate = useNavigate();
  const { wasal } = useActiveWasal();
  const [search, setSearch] = useState("");
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!wasal) return;
    let cancelled = false;
    membershipsService.listApprovedMembers(wasal.id).then((rows) => {
      if (cancelled) return;
      setMembers(rows);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [wasal]);

  const filtered = members.filter((m) =>
    (m.profile?.display_name ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title={wasal ? `${wasal.name} — Members` : "Members"} />

      <div className="px-4 pt-3">
        <div className="relative mb-3">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl h-10"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 space-y-2 scrollbar-hide pb-4">
        {loading && <p className="text-sm text-muted-foreground py-6 text-center">Loading…</p>}
        {!loading && filtered.length === 0 && (
          <p className="text-sm text-muted-foreground py-6 text-center">No members found.</p>
        )}
        {filtered.map((m) => (
          <button
            key={m.id}
            onClick={() => m.profile && navigate(toMemberProfile(m.profile.id))}
            className="w-full bg-card rounded-xl p-3 flex items-center gap-3 shadow-sm border border-border text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-11 h-11 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-semibold text-sm flex-shrink-0">
              {initials(m.profile?.display_name)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">{m.profile?.display_name ?? "Member"}</p>
              <p className="text-xs text-muted-foreground truncate">
                {m.role === "main_admin" ? "Main Admin · " : m.role === "deputy_admin" ? "Deputy Admin · " : ""}
                {(m.profile?.skills ?? []).slice(0, 3).join(", ") || (m.profile?.account_type ?? "Member")}
              </p>
            </div>
          </button>
        ))}
      </div>

      <BottomNav />
    </div>
  );
};

export default MembersPage;
