import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import { mosqueService } from "@/services/mosque";
import { toast } from "@/hooks/use-toast";
import type { MosqueScheduleCategory } from "@/shared/types/database";

const CATEGORIES: Array<{ value: MosqueScheduleCategory; label: string }> = [
  { value: "class",           label: "Class / Lesson" },
  { value: "event",           label: "Event" },
  { value: "ramadan_special", label: "Ramadan special" },
  { value: "iftar",           label: "Iftar" },
  { value: "daily_prayer",    label: "Prayer override" },
];

const NewScheduleEntry = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const [category, setCategory] = useState<MosqueScheduleCategory>("class");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startAt, setStartAt] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!wasal || !user) return;
    if (wasal.gathering_point_type !== "mosque") {
      navigate(ROUTES.home, { replace: true });
      return;
    }
    membershipsService.getMyMembership(wasal.id, user.id).then((m) => {
      const ok = m?.role === "main_admin" || m?.role === "deputy_admin";
      if (!ok) navigate(ROUTES.mosqueSchedule, { replace: true });
      else setAllowed(true);
    });
  }, [wasal, user, navigate]);

  const submit = async () => {
    if (!user || !wasal || !title.trim()) return;
    setSubmitting(true);
    try {
      await mosqueService.createSchedule({
        wasal_id: wasal.id,
        category,
        title: title.trim(),
        description: description.trim() || null,
        start_at: startAt ? new Date(startAt).toISOString() : null,
        location: location.trim() || null,
        created_by: user.id,
      });
      toast({ title: "Entry added" });
      navigate(ROUTES.mosqueSchedule);
    } catch (e) {
      toast({ title: "Failed to add", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!allowed) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="New Entry" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="New Schedule Entry" showBack />
      <div className="flex-1 px-5 pt-5 space-y-4 overflow-y-auto pb-6">
        <div>
          <label className="text-sm font-medium block mb-1.5">Type</label>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.value}
                onClick={() => setCategory(c.value)}
                className={`p-2.5 rounded-xl text-xs font-medium border ${
                  category === c.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Title</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Tafsir lesson" className="rounded-xl h-12" />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">When</label>
          <Input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="rounded-xl h-12" />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Location (optional)</label>
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Main hall" className="rounded-xl h-12" />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Description (optional)</label>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-xl min-h-[100px]" />
        </div>
        <Button onClick={submit} disabled={!title.trim() || submitting} className="w-full py-6 rounded-xl text-base font-semibold">
          {submitting ? "Saving…" : "Add to schedule"}
        </Button>
      </div>
    </div>
  );
};

export default NewScheduleEntry;
