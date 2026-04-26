import AppProviders from "./app/AppProviders";
import AppRoutes from "./app/AppRoutes";
import { PhoneFrame } from "@/shared/components/layout";

/**
 * Wasal — Mobile community prototype.
 * Top-level entry that wires providers, the phone-frame shell, and routes.
 */
const App = () => (
  <AppProviders>
    <PhoneFrame>
      <AppRoutes />
    </PhoneFrame>
  </AppProviders>
);

export default App;
