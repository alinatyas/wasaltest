import { useParams, useNavigate } from "react-router-dom";
import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { mockMembers } from "@/data/mock";
import { toChatThread } from "@/shared/constants/routes";

const MemberProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const member = mockMembers.find((m) => m.id === id) ?? mockMembers[0];

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Profile" showBack />
      <div className="flex-1 px-5 pt-6">
        <div className="flex flex-col items-center mb-6">
          <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold text-2xl mb-3">
            {member.avatar}
          </div>
          <h2 className="text-lg font-bold text-foreground">{member.name}</h2>
          <p className="text-sm text-muted-foreground">{member.type} · {member.role}</p>
          <div className={`mt-2 px-3 py-1 rounded-full text-xs font-medium ${
            member.status === "active" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
          }`}>
            {member.status === "active" ? "● Active" : "○ Inactive"}
          </div>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border mb-4">
          <h3 className="text-sm font-semibold mb-3">Skills & Expertise</h3>
          <div className="flex flex-wrap gap-2">
            {member.skills.map((s) => (
              <span key={s} className="px-3 py-1.5 bg-secondary rounded-full text-xs font-medium text-secondary-foreground">
                {s}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border mb-6">
          <h3 className="text-sm font-semibold mb-3">Contact</h3>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone size={14} /> {member.phone}
          </div>
        </div>

        <div className="flex gap-3">
          <Button onClick={() => navigate(toChatThread("dm"))} className="flex-1 py-5 rounded-xl font-semibold gap-2">
            <MessageCircle size={16} /> Message
          </Button>
          <Button variant="outline" className="flex-1 py-5 rounded-xl font-semibold">
            Ask Publicly
          </Button>
        </div>
      </div>
    </div>
  );
};

export default MemberProfile;
