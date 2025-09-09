import * as React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { MainRoot, SubRoot, ContextMapper } from "./App.tsx";

createRoot(document.getElementById("root")!).render(<MainRoot />);

createRoot(document.getElementById("root2")!).render(
  <React.Suspense fallback={"Loading..."}>
    <ContextMapper>
      <SubRoot />
    </ContextMapper>
  </React.Suspense>
);
