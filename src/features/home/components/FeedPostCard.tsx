import {
  Megaphone,
  Calendar,
  Sparkles,
  HelpCircle,
  Pin,
  MessageSquare,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { FeedPostType } from "@/shared/types/database";
import type { FeedPostWithAuthor } from "@/services/feed";

interface TypeMeta {
  label: string;
  icon: LucideIcon;
  classes: string;
  cardClasses: string;
}

const TYPE_META: Record<FeedPostType, TypeMeta> = {
  announcement: {
    label: "Announcement",
    icon: Megaphone,
    classes: "bg-primary/15 text-primary",
    cardClasses: "bg-primary/5 border-primary/30",
  },
  update: {
    label: "Update",
    icon: Calendar,
    classes: "bg-secondary text-foreground",
    cardClasses: "bg-card border-border",
  },
  welcome: {
    label: "New member",
    icon: Sparkles,
    classes: "bg-accent/20 text-accent-foreground",
    cardClasses: "bg-accent/5 border-accent/30",
  },
  question: {
    label: "Question",
    icon: HelpCircle,
    classes: "bg-accent text-accent-foreground",
    cardClasses: "bg-accent/5 border-accent/30",
  },
  system: {
    label: "System",
    icon: Sparkles,
    classes: "bg-muted text-muted-foreground",
    cardClasses: "bg-card border-border",
  },
};

interface FeedPostCardProps {
  post: FeedPostWithAuthor;
  onClick: () => void;
}

const FeedPostCard = ({ post, onClick }: FeedPostCardProps) => {
  const meta = TYPE_META[post.type] ?? TYPE_META.announcement;
  const TypeIcon = meta.icon;
  return (
    <article
      onClick={onClick}
      className={`rounded-xl p-4 shadow-sm border cursor-pointer active:scale-[0.99] transition-transform ${meta.cardClasses}`}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 ${meta.classes}`}>
          <TypeIcon size={10} /> {meta.label}
        </span>
        {post.pinned && (
          <span className="text-[10px] bg-accent/20 text-accent px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
            <Pin size={10} /> Pinned
          </span>
        )}
      </div>
      {post.title && <h4 className="text-sm font-semibold text-foreground mt-1.5">{post.title}</h4>}
      <p className="text-xs text-foreground/90 mt-1 whitespace-pre-line line-clamp-4">{post.body}</p>
      <div className="flex items-center justify-between mt-2">
        <p className="text-[10px] text-muted-foreground">
          {post.author?.display_name ?? "Member"} · {new Date(post.created_at).toLocaleDateString()}
        </p>
        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
          <MessageSquare size={10} /> {post.comment_count ?? 0}
        </span>
      </div>
    </article>
  );
};

export default FeedPostCard;
