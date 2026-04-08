import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X } from "lucide-react";
import AppHeader from "@/components/AppHeader";

const AdminPoll = () => {
  const navigate = useNavigate();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);

  const addOption = () => setOptions([...options, ""]);
  const removeOption = (i: number) => setOptions(options.filter((_, idx) => idx !== i));
  const updateOption = (i: number, val: string) => {
    const updated = [...options];
    updated[i] = val;
    setOptions(updated);
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Create Poll" showBack />
      <div className="flex-1 px-5 pt-6 space-y-4">
        <div>
          <label className="text-sm font-medium block mb-1.5">Question</label>
          <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask your community..." className="rounded-xl h-12" />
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
                {options.length > 2 && (
                  <button onClick={() => removeOption(i)} className="w-11 h-11 rounded-xl border border-border flex items-center justify-center text-muted-foreground">
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {options.length < 6 && (
            <button onClick={addOption} className="flex items-center gap-1 text-sm text-primary font-medium mt-2">
              <Plus size={14} /> Add Option
            </button>
          )}
        </div>
        <Button onClick={() => navigate("/admin")} className="w-full py-6 rounded-xl text-base font-semibold" disabled={!question || options.filter(Boolean).length < 2}>
          Create Poll
        </Button>
      </div>
    </div>
  );
};

export default AdminPoll;
