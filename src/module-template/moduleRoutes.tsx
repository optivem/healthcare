import type { ReactNode } from "react";
import { Route, Routes } from "react-router-dom";

/**
 * The routes of one module: the screen at the index and any extra pages, e.g. `{ ":id": <PatientRecord /> }`
 * for `/patients/:id`. The module is mounted at `/<slug>/*` (src/router-data.ts).
 */
export function moduleRoutes(_slug: string, index: ReactNode, extra: Record<string, ReactNode> = {}) {
  return (
    <Routes>
      <Route index element={index} />
      {Object.entries(extra).map(([path, element]) => <Route key={path} path={path} element={element} />)}
    </Routes>
  );
}
