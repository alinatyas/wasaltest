import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";

const EVENT_TYPES = ["Community", "Religious", "Sports", "Social"] as const;

const CreateEvent = () => {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Create Event" showBack />
      <div className="flex-1 px-5 pt-6 space-y-4">
        <div>
          <label className="text-sm font-medium block mb-1.5">Event Title</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What's happening?"
            className="rounded-xl h-12"
          />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Type</label>
          <div className="grid grid-cols-2 gap-2">
            {EVENT_TYPES.map((t) => (
              <button
                key={t}
                className="p-3 rounded-xl border border-border bg-card text-sm font-medium active:border-primary active:bg-primary/10"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium block mb-1.5">Date</label>
            <Input type="date" className="rounded-xl h-12" />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Time</label>
            <Input type="time" className="rounded-xl h-12" />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Location</label>
          <Input placeholder="Where?" className="rounded-xl h-12" />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Description</label>
          <Textarea placeholder="Tell people what to expect..." className="rounded-xl min-h-[80px]" />
        </div>
        <Button
          onClick={() => navigate(ROUTES.events)}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={!title}
        >
          Create Event
        </Button>
      </div>
    </div>
  );
};

export default CreateEvent;
