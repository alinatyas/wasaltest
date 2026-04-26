import AppProviders from "./app/AppProviders";
import AppRoutes from "./app/AppRoutes";
import { PhoneFrame } from "@/shared/components/layout";
import { AppErrorBoundary } from "@/components/system/AppErrorBoundary";

/**
 * Wasal — Mobile community prototype.
 * Top-level entry that wires providers, the phone-frame shell, and routes.
 */
const App = () => (
  <AppProviders>
    <PhoneFrame>
      <AppErrorBoundary>
        <AppRoutes />
      </AppErrorBoundary>
    </PhoneFrame>
  </AppProviders>
);

export default App;
