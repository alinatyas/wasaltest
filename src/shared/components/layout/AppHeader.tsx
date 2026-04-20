import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { ReactNode } from "react";

interface AppHeaderProps {
  title: string;
  showBack?: boolean;
  rightAction?: ReactNode;
}

/**
 * Sticky header with optional back button and right-side action slot.
 * Used at the top of every screen for consistent navigation.
 */
const AppHeader = ({ title, showBack = false, rightAction }: AppHeaderProps) => {
  const navigate = useNavigate();
  return (
    <div className="sticky top-0 bg-primary text-primary-foreground px-4 py-3 flex items-center gap-3 z-20">
      {showBack && (
        <button onClick={() => navigate(-1)} className="p-1 -ml-1" aria-label="Go back">
          <ArrowLeft size={20} />
        </button>
      )}
      <h1 className="text-base font-semibold flex-1">{title}</h1>
      {rightAction}
    </div>
  );
};

export default AppHeader;
