export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.VERCEL) {
    try {
      const dns = await import("node:dns");
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    } catch {
      // Ignore if DNS override is not permitted
    }
  }
}
