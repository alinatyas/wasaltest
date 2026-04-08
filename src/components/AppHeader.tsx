import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface AppHeaderProps {
  title: string;
  showBack?: boolean;
  rightAction?: React.ReactNode;
}

const AppHeader = ({ title, showBack = false, rightAction }: AppHeaderProps) => {
  const navigate = useNavigate();
  return (
    <div className="sticky top-0 bg-primary text-primary-foreground px-4 py-3 flex items-center gap-3 z-20">
      {showBack && (
        <button onClick={() => navigate(-1)} className="p-1 -ml-1">
          <ArrowLeft size={20} />
        </button>
      )}
      <h1 className="text-base font-semibold flex-1">{title}</h1>
      {rightAction}
    </div>
  );
};

export default AppHeader;
