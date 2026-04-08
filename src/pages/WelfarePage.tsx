import { Heart, AlertTriangle, CheckCircle2 } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { mockWelfareAlerts } from "@/data/mockData";

const WelfarePage = () => {
  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Welfare Check" showBack />
      <div className="flex-1 px-4 pt-6 space-y-4">
        {/* Status */}
        <div className="bg-primary/10 rounded-xl p-5 text-center border border-primary/20">
          <div className="w-14 h-14 bg-primary rounded-full flex items-center justify-center mx-auto mb-3">
            <Heart size={28} className="text-primary-foreground" />
          </div>
          <h3 className="font-bold text-foreground mb-1">You're checked in today!</h3>
          <p className="text-xs text-muted-foreground">Last check-in: Today 8:30 AM</p>
        </div>

        {/* Admin alerts */}
        <div>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle size={16} className="text-destructive" />
            Welfare Alerts
          </h3>
          <div className="space-y-3">
            {mockWelfareAlerts.map((alert) => (
              <div key={alert.id} className="bg-card rounded-xl p-4 border border-border">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-foreground">{alert.member}</h4>
                  <span className="text-[10px] bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-medium">
                    No Response
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mb-3">Last active: {alert.lastActive}</p>
                <div className="flex gap-2">
                  <Button size="sm" className="flex-1 rounded-xl text-xs">Message</Button>
                  <Button size="sm" variant="outline" className="flex-1 rounded-xl text-xs">Notify Neighbor</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WelfarePage;
