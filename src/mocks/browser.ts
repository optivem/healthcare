import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

/** Starts the mock API in the browser; resolves when the worker controls the page, so no fetch races it. */
export async function startMocks(): Promise<void> {
  try {
    await setupWorker(...handlers).start({
      quiet: true,
      onUnhandledFrame: "bypass", // assets and other non-/api requests pass through silently; /api is covered by a catch-all handler
      serviceWorker: { url: "/mockServiceWorker.js" },
    });
  } catch (e) {
    console.error("The mock API could not start (service workers need https or localhost).", e);
  }
}
