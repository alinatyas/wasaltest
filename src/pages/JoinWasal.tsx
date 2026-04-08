import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AppHeader from "@/components/AppHeader";
import { CheckCircle2 } from "lucide-react";

const JoinWasal = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<"form" | "pending">("form");
  const [name, setName] = useState("");
  const [memberType, setMemberType] = useState("");

  const skills = ["Plumbing", "Electrical", "Medical", "Legal", "Teaching", "IT Support", "Cooking", "Carpentry"];
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  const toggleSkill = (s: string) =>
    setSelectedSkills((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  if (step === "pending") {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Request Sent" showBack />
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <div className="w-20 h-20 bg-accent/20 rounded-full flex items-center justify-center mb-4 animate-fade-in">
            <CheckCircle2 size={44} className="text-accent" />
          </div>
          <h2 className="text-xl font-bold mb-2">Request Submitted!</h2>
          <p className="text-muted-foreground text-sm mb-8">
            The admin will review your request. You'll be notified once approved.
          </p>
          <Button onClick={() => navigate("/home")} className="w-full py-6 rounded-xl text-base font-semibold">
            Go to Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Join Community" showBack />
      <div className="flex-1 px-5 pt-6 space-y-5">
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Full Name</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="rounded-xl h-12" />
        </div>
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Member Type</label>
          <div className="grid grid-cols-2 gap-2">
            {["Resident", "Business Owner", "Religious Leader", "Visitor"].map((type) => (
              <button
                key={type}
                onClick={() => setMemberType(type)}
                className={`p-3 rounded-xl border text-sm font-medium transition-all ${
                  memberType === type
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Your Skills (optional)</label>
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <button
                key={skill}
                onClick={() => toggleSkill(skill)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  selectedSkills.includes(skill)
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground"
                }`}
              >
                {skill}
              </button>
            ))}
          </div>
        </div>
        <Button
          onClick={() => setStep("pending")}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={!name || !memberType}
        >
          Submit Request
        </Button>
      </div>
    </div>
  );
};

export default JoinWasal;
