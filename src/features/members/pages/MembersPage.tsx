import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { mockMembers } from "@/data/mock";
import { toMemberProfile } from "@/shared/constants/routes";

const SKILL_FILTERS = ["All", "Medical", "Legal", "Trades", "Teaching", "IT Support"] as const;

const MembersPage = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("All");

  const filtered = mockMembers.filter((m) => {
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase());
    const matchesSkill =
      activeFilter === "All" ||
      m.skills.some((s) => s.toLowerCase().includes(activeFilter.toLowerCase()));
    return matchesSearch && matchesSkill;
  });

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Members" rightAction={<Filter size={18} />} />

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
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-3">
          {SKILL_FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setActiveFilter(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                activeFilter === f
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 space-y-2 scrollbar-hide">
        {filtered.map((member) => (
          <button
            key={member.id}
            onClick={() => navigate(toMemberProfile(member.id))}
            className="w-full bg-card rounded-xl p-3 flex items-center gap-3 shadow-sm border border-border text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-11 h-11 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-semibold text-sm flex-shrink-0">
              {member.avatar}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">{member.name}</p>
              <p className="text-xs text-muted-foreground">
                {member.type} · {member.skills.join(", ")}
              </p>
            </div>
            <div
              className={`w-2.5 h-2.5 rounded-full ${
                member.status === "active" ? "bg-primary" : "bg-muted-foreground/40"
              }`}
            />
          </button>
        ))}
      </div>

      <BottomNav />
    </div>
  );
};

export default MembersPage;
