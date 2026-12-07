import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import { PrototypeLoginGate } from "./app/components/PrototypeLoginGate.tsx";
import { OutdatedPrototypeModal } from "./app/components/OutdatedPrototypeModal.tsx";
import "./styles/index.css";

createRoot(document.getElementById("root")!).render(
  <>
    <PrototypeLoginGate>
      <App />
    </PrototypeLoginGate>
    <OutdatedPrototypeModal />
  </>
);
