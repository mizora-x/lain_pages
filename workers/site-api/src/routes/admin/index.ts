import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { requireAccess } from "../../access";
import bookRoutes from "./books";
import postRoutes from "./posts";

const admin = new Hono<{ Bindings: Env }>();
// Access first: an unauthenticated request never reaches any admin handler.
// csrf() then requires state-changing requests to come from this same origin.
admin.use("*", requireAccess, csrf());
admin.route("/", postRoutes);
admin.route("/", bookRoutes);

export default admin;
