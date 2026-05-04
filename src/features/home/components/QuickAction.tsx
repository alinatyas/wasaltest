import type { LucideIcon } from "lucide-react";

interface QuickActionProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}

const QuickAction = ({ icon: Icon, label, onClick }: QuickActionProps) => (
  <button
    onClick={onClick}
    className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-card border border-border shadow-sm active:scale-95 transition-transform"
  >
    <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 text-primary">
      <Icon size={20} />
    </div>
    <span className="text-[10px] font-medium text-foreground">{label}</span>
  </button>
);

export default QuickAction;
