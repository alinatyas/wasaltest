import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import AppHeader from "@/components/AppHeader";

const AdminAnnounce = () => {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [pinned, setPinned] = useState(false);

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="New Announcement" showBack />
      <div className="flex-1 px-5 pt-6 space-y-4">
        <div>
          <label className="text-sm font-medium block mb-1.5">Title</label>
          <input className="w-full h-12 px-4 rounded-xl border border-input bg-card text-sm" placeholder="Announcement title" />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Message</label>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your announcement..." className="rounded-xl min-h-[120px]" />
        </div>
        <label className="flex items-center gap-3 cursor-pointer">
          <div className={`w-10 h-6 rounded-full relative transition-colors ${pinned ? "bg-primary" : "bg-border"}`} onClick={() => setPinned(!pinned)}>
            <div className={`absolute top-0.5 w-5 h-5 bg-card rounded-full shadow transition-transform ${pinned ? "left-[18px]" : "left-0.5"}`} />
          </div>
          <span className="text-sm font-medium">Pin to top</span>
        </label>
        <Button onClick={() => navigate("/admin")} className="w-full py-6 rounded-xl text-base font-semibold">
          Publish
        </Button>
      </div>
    </div>
  );
};

export default AdminAnnounce;
