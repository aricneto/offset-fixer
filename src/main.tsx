/** Keep root ownership separate from hot-reloaded editor components. */
import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans/index.css";
import "./style.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
