import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { useAuth } from "@/features/auth/AuthProvider";
import { servicePostsService, type ServicePostType } from "@/services/servicePosts";
import { useToast } from "@/hooks/use-toast";

const POST_TYPES: { key: ServicePostType; label: string; hint: string }[] = [
  { key: "help_request", label: "Help",     hint: "Need a hand with something" },
  { key: "giveaway",     label: "Giveaway", hint: "Free items / food to share" },
  { key: "lend",         label: "Lend",     hint: "Item you can lend out" },
  { key: "borrow",       label: "Borrow",   hint: "Item you'd like to borrow" },
];

const URGENCY = ["low", "normal", "urgent"] as const;

const CreateService = () => {
  const navigate = useNavigate();
  const { wasal } = useActiveWasal();
  const { user } = useAuth();
  const { toast } = useToast();

  const [type, setType] = useState<ServicePostType | "">("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [locationNote, setLocationNote] = useState("");
  const [urgency, setUrgency] = useState<typeof URGENCY[number]>("normal");
  const [submitting, setSubmitting] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const canSubmit = !!type && title.trim().length > 0 && !!wasal && !!user && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit || !wasal || !user || !type) return;
    setSubmitting(true);
    try {
      await servicePostsService.create({
        wasal_id: wasal.id,
        created_by: user.id,
        type,
        title,
        description,
        category,
        location_note: locationNote,
        urgency: type === "help_request" ? urgency : null,
      });
      toast({ title: "Post created" });
      navigate(ROUTES.services);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't create post";
      toast({
        title: "Couldn't create post",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="New Post" showBack />
      <div className="flex-1 overflow-y-auto px-5 pt-5 pb-8 space-y-4 scrollbar-hide">
        <div>
          <label className="text-sm font-medium block mb-1.5">Type</label>
          <div className="grid grid-cols-2 gap-2">
            {POST_TYPES.map((t) => (
              <button
                key={t.key}
                onClick={() => setType(t.key)}
                className={`p-3 rounded-xl border text-left ${
                  type === t.key
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card"
                }`}
              >
                <p className={`text-xs font-semibold ${type === t.key ? "text-primary" : "text-foreground"}`}>
                  {t.label}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{t.hint}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Title</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What do you need or have to share?"
            className="rounded-xl h-12"
            maxLength={120}
          />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Description</label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add details so neighbors know how they can help."
            className="rounded-xl min-h-[100px]"
            maxLength={1000}
          />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Category (optional)</label>
          <Input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. ride, tool, furniture, advice"
            className="rounded-xl h-11"
            maxLength={40}
          />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Location note (optional)</label>
          <Input
            value={locationNote}
            onChange={(e) => setLocationNote(e.target.value)}
            placeholder="e.g. Block 3, near the mosque"
            className="rounded-xl h-11"
            maxLength={120}
          />
        </div>

        {type === "help_request" && (
          <div>
            <label className="text-sm font-medium block mb-1.5">Urgency</label>
            <div className="grid grid-cols-3 gap-2">
              {URGENCY.map((u) => (
                <button
                  key={u}
                  onClick={() => setUrgency(u)}
                  className={`p-2 rounded-xl border text-xs font-medium capitalize ${
                    urgency === u
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        )}

        <Button
          onClick={handleSubmit}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={!canSubmit}
        >
          {submitting ? "Posting…" : "Post"}
        </Button>
      </div>
    </div>
  );
};

export default CreateService;
