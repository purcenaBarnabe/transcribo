import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./app";
import "./styles.css";
import "./transcript.css";

const root = document.getElementById("root")!;
if (root.firstElementChild) {
  hydrateRoot(root, <App />);
} else {
  createRoot(root).render(<App />);
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js").catch(() => {});
}
