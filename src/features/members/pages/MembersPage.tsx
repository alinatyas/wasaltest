import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X, Sparkles, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { membershipsService, type MemberWithProfile } from "@/services/memberships";
import { skillsService } from "@/services/skills";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { useAuth } from "@/features/auth/AuthProvider";
import { toMemberProfile } from "@/shared/constants/routes";
import { resolveVisibleIdentity } from "@/features/members/utils/visibility";
import type { Skill } from "@/shared/types/database";

const MembersPage = () => {
  const navigate = useNavigate();
  const { wasal } = useActiveWasal();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<Skill[]>([]);
  const [activeSkills, setActiveSkills] = useState<string[]>([]);
  const [expertsOnly, setExpertsOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    skillsService.list().then(setCatalog).catch(() => setCatalog([]));
  }, []);

  useEffect(() => {
    if (!wasal || !user) {
      setMembers([]);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    membershipsService.listApprovedMembers(wasal.id, user.id)
      .then((rows) => {
        if (cancelled) return;
        setMembers(rows);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setMembers([]);
        setError(err.message || "Couldn't load members right now.");
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [wasal, user]);

  const availableSkills = useMemo(() => {
    const inUse = new Set<string>();
    members.forEach((m) => (m.profile?.skills ?? []).forEach((s) => inUse.add(s)));
    return catalog.filter((s) => inUse.has(s.name));
  }, [catalog, members]);

  const toggleSkill = (name: string) =>
    setActiveSkills((prev) => prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return members.filter((m) => {
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return members.filter((m) => {
      // Search against the *visible* name only — never leak hidden display_name.
      const visible = resolveVisibleIdentity(m.profile, user?.id);
      const matchesSearch = !q || visible.display_name.toLowerCase().includes(q);
      const memberSkills = m.profile?.skills ?? [];
      const matchesSkills = activeSkills.every((s) => memberSkills.includes(s));
      const isExpert = m.is_expert || m.role === "main_admin" || m.role === "deputy_admin";
      const matchesExpert = !expertsOnly || isExpert;
      return matchesSearch && matchesSkills && matchesExpert;
    });
  }, [members, search, activeSkills, expertsOnly, user?.id]);
      const memberSkills = m.profile?.skills ?? [];
      const matchesSkills = activeSkills.every((s) => memberSkills.includes(s));
      const isExpert = m.is_expert || m.role === "main_admin" || m.role === "deputy_admin";
      const matchesExpert = !expertsOnly || isExpert;
      return matchesSearch && matchesSkills && matchesExpert;
    });
  }, [members, search, activeSkills, expertsOnly]);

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

        <button
          onClick={() => setExpertsOnly((v) => !v)}
          className={`mb-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
            expertsOnly
              ? "bg-accent text-accent-foreground border-accent"
              : "bg-card text-foreground border-border"
          }`}
        >
          <Sparkles size={12} /> Experts only
        </button>

        {availableSkills.length > 0 && (
          <div className="mb-3">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Filter by skill</p>
              {activeSkills.length > 0 && (
                <button
                  onClick={() => setActiveSkills([])}
                  className="text-[11px] text-primary font-medium flex items-center gap-1"
                >
                  <X size={11} /> Reset
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableSkills.map((s) => {
                const active = activeSkills.includes(s.name);
                return (
                  <button
                    key={s.id}
                    onClick={() => toggleSkill(s.name)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-foreground border-border"
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 space-y-2 scrollbar-hide pb-4">
        {loading && <p className="text-sm text-muted-foreground py-6 text-center">Loading…</p>}
        {!loading && error && (
          <div className="py-10 text-center">
            <p className="text-sm text-destructive">Couldn't load members.</p>
            <p className="text-xs text-muted-foreground mt-2 break-words">{error}</p>
          </div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">
              {members.length === 0 ? "No members yet." : "No members match those filters."}
            </p>
            {activeSkills.length > 0 && (
              <button onClick={() => setActiveSkills([])} className="text-xs text-primary mt-2 font-medium">
                Clear filters
              </button>
            )}
          </div>
        )}
        {filtered.map((m) => {
          const skills = m.profile?.skills ?? [];
          const offer = m.profile?.bio?.trim();
          const locLabel =
            m.profile?.is_location_visible
              ? m.profile?.street_label ?? m.profile?.zone_label ?? null
              : null;
          return (
            <button
              key={m.id}
              onClick={() => m.profile && navigate(toMemberProfile(m.profile.id))}
              className="w-full bg-card rounded-xl p-3 flex items-start gap-3 shadow-sm border border-border text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-11 h-11 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-semibold text-sm flex-shrink-0">
                {initials(m.profile?.display_name)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {m.profile?.display_name ?? "Member"}
                  </p>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {m.is_expert && m.role === "member" && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/15 text-accent font-medium uppercase flex items-center gap-0.5">
                        <Sparkles size={9} /> Expert
                      </span>
                    )}
                    {m.role !== "member" && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium uppercase">
                        {m.role === "main_admin" ? "Admin" : "Deputy"}
                      </span>
                    )}
                  </div>
                </div>
                {m.expert_title && (
                  <p className="text-[10px] text-accent font-medium mt-0.5">{m.expert_title}</p>
                )}
                {skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {skills.slice(0, 3).map((s) => (
                      <span
                        key={s}
                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                          activeSkills.includes(s)
                            ? "bg-primary/15 text-primary"
                            : "bg-secondary text-secondary-foreground"
                        }`}
                      >
                        {s}
                      </span>
                    ))}
                    {skills.length > 3 && (
                      <span className="text-[10px] text-muted-foreground">+{skills.length - 3}</span>
                    )}
                  </div>
                )}
                {offer && (
                  <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">{offer}</p>
                )}
                {locLabel && (
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">📍 {locLabel}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <BottomNav />
    </div>
  );
};

export default MembersPage;
