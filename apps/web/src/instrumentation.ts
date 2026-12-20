export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logEvent } = await import("./lib/logger");
    logEvent({ event: "server_started" });
  }
}
