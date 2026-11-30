// Vercel entry point: every /api/* request is handled by the same code as `node server.js`.
// Static files (public/) are served by Vercel directly.
import { handler } from "../server.js";

export default handler;
