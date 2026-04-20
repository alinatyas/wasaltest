import type { ReactNode } from "react";

interface PhoneFrameProps {
  children: ReactNode;
}

/**
 * Visual phone-shaped frame for the prototype.
 * Wraps the entire app to simulate a 375x812 mobile viewport.
 */
const PhoneFrame = ({ children }: PhoneFrameProps) => {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-muted to-secondary p-4">
      <div className="relative w-[375px] h-[812px] bg-foreground rounded-[3rem] shadow-2xl p-3 flex-shrink-0">
        {/* Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[120px] h-[30px] bg-foreground rounded-b-2xl z-50" />

        {/* Screen */}
        <div className="w-full h-full rounded-[2.2rem] overflow-hidden bg-background relative">
          <StatusBar />
          <div className="h-[calc(100%-3rem)] overflow-y-auto scrollbar-hide">{children}</div>
        </div>

        {/* Home indicator */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[134px] h-[5px] bg-muted-foreground/30 rounded-full" />
      </div>
    </div>
  );
};

const StatusBar = () => (
  <div className="h-12 bg-primary flex items-end justify-between px-6 pb-1 text-primary-foreground text-xs font-medium z-40 relative">
    <span>9:41</span>
    <div className="flex gap-1 items-center">
      <div className="w-4 h-2.5 border border-primary-foreground rounded-sm relative">
        <div className="absolute inset-0.5 bg-primary-foreground rounded-[1px]" style={{ width: "70%" }} />
      </div>
    </div>
  </div>
);

export default PhoneFrame;
