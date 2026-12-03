import { auth } from "@/app/lib/auth/server";

export async function POST(request: Request) {
  const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
  if (request.headers.get("origin") !== origin) {
    return new Response("Invalid origin", { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return new Response("Expected a form submission", { status: 415 });
  }

  const form = await request.formData();
  const mode = form.get("mode");
  if (mode !== "sign-in" && mode !== "sign-up") return new Response("Invalid form", { status: 400 });
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (mode === "sign-up" && password !== form.get("confirmPassword")) {
    return Response.redirect(new URL("/sign-up?error=mismatch", origin), 303);
  }

  // Go through the HTTP handler so native submissions share the normal rate limits.
  const headers = new Headers({ origin, "content-type": "application/json" });
  for (const key of ["cookie", "x-real-ip"]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  const result = await auth.handler(new Request(new URL(`/api/auth/${mode}/email`, origin), {
    method: "POST", headers,
    body: JSON.stringify({ email, password, ...(mode === "sign-up" && { name }) }),
  }));
  if (!result.ok) {
    const error = result.status === 429 ? "rate-limit" : "failed";
    return Response.redirect(new URL(`/${mode}?error=${error}`, origin), 303);
  }
  const responseHeaders = new Headers({ Location: "/", "Cache-Control": "no-store" });
  for (const cookie of result.headers.getSetCookie()) responseHeaders.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers: responseHeaders });
}
