import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

const AdminPoll = () => {
  const navigate = useNavigate();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);

  const addOption = () => setOptions((prev) => [...prev, ""]);
  const removeOption = (i: number) => setOptions((prev) => prev.filter((_, idx) => idx !== i));
  const updateOption = (i: number, value: string) => {
    setOptions((prev) => prev.map((opt, idx) => (idx === i ? value : opt)));
  };

  const validOptionsCount = options.filter(Boolean).length;
  const canSubmit = !!question && validOptionsCount >= MIN_OPTIONS;

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Create Poll" showBack />
      <div className="flex-1 px-5 pt-6 space-y-4">
        <div>
          <label className="text-sm font-medium block mb-1.5">Question</label>
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask your community..."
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
          onClick={() => navigate(ROUTES.admin)}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={!canSubmit}
        >
          Create Poll
        </Button>
      </div>
    </div>
  );
};

export default AdminPoll;
