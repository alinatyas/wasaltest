import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppHeader } from "@/shared/components/layout";
import RequireWasalRole from "@/features/auth/RequireWasalRole";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { pollsService } from "@/services/polls";
import { ROUTES } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

const AdminPollInner = () => {
  const navigate = useNavigate();
  const { wasal } = useActiveWasal();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [submitting, setSubmitting] = useState(false);

  const addOption = () => setOptions((prev) => [...prev, ""]);
  const removeOption = (i: number) =>
    setOptions((prev) => prev.filter((_, idx) => idx !== i));
  const updateOption = (i: number, value: string) =>
    setOptions((prev) => prev.map((opt, idx) => (idx === i ? value : opt)));

  const valid = options.map((o) => o.trim()).filter(Boolean);
  const canSubmit = !!question.trim() && valid.length >= MIN_OPTIONS;

  const submit = async () => {
    if (!wasal || !canSubmit) return;
    setSubmitting(true);
    try {
      await pollsService.create({
        wasal_id: wasal.id,
        question: question.trim(),
        options: valid,
      });
      toast({ title: "Poll created" });
      navigate(ROUTES.pollsList, { replace: true });
    } catch (e) {
      toast({ title: "Couldn't create poll", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Create Poll" showBack />
      <div className="flex-1 px-5 pt-6 space-y-4 overflow-y-auto">
        <div>
          <label className="text-sm font-medium block mb-1.5">Question</label>
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask your community..."
            maxLength={200}
            className="rounded-xl h-12"
          />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Options</label>
          <div className="space-y-2">
            {options.map((opt, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  value={opt}
                  onChange={(e) => updateOption(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                  maxLength={80}
                  className="rounded-xl h-11 flex-1"
                />
                {options.length > MIN_OPTIONS && (
                  <button
                    onClick={() => removeOption(i)}
                    className="w-11 h-11 rounded-xl border border-border flex items-center justify-center text-muted-foreground"
                    aria-label={`Remove option ${i + 1}`}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {options.length < MAX_OPTIONS && (
            <button
              onClick={addOption}
              className="flex items-center gap-1 text-sm text-primary font-medium mt-2"
            >
              <Plus size={14} /> Add Option
            </button>
          )}
        </div>

        <Button
          onClick={submit}
          disabled={!canSubmit || submitting}
          className="w-full py-6 rounded-xl text-base font-semibold"
        >
          {submitting ? "Creating…" : "Create Poll"}
        </Button>
      </div>
    </div>
  );
};

const AdminPoll = () => (
  <RequireWasalRole level="admin" title="Create Poll">
    <AdminPollInner />
  </RequireWasalRole>
);

export default AdminPoll;
