import { StrictMode, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { prefs } from "./i18n";
import "./styles/index.css";
import { applyTheme } from "./lib/prefs";
import { Shell } from "./shell/Shell";
import { screens } from "./router-data";
import { startMocks } from "./mocks/browser";

applyTheme(prefs.theme);

const routes = screens.map((s) => ({ ...s, Component: lazy(s.load) }));

// The mock API answers /api in the demo; wait for it so no screen fetches before the worker is ready.
await startMocks();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Shell initialTheme={prefs.theme} />}>
          {routes.map((r) => <Route key={r.slug} path={r.path} element={<r.Component />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
