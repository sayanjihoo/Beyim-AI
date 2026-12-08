import * as React from "react";
import { createRoot } from "react-dom/client";
import { App } from "../src/components/App";
createRoot(document.getElementById("root")!).render(<App offline />);
