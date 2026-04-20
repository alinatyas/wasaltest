import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";

const POST_TYPES = ["Help Request", "Giveaway", "Exchange"] as const;

const CreateService = () => {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<string>("");

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="New Post" showBack />
      <div className="flex-1 px-5 pt-6 space-y-4">
        <div>
          <label className="text-sm font-medium block mb-1.5">Type</label>
          <div className="grid grid-cols-3 gap-2">
            {POST_TYPES.map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`p-3 rounded-xl border text-xs font-medium ${
                  type === t ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Title</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What do you need?"
            className="rounded-xl h-12"
          />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Description</label>
          <Textarea placeholder="Describe in detail..." className="rounded-xl min-h-[100px]" />
        </div>
        <Button
          onClick={() => navigate(ROUTES.services)}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={!title || !type}
        >
          Post
        </Button>
      </div>
    </div>
  );
};

export default CreateService;
