"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useRef,
  useState,
  useTransition,
  ViewTransition,
  type FormEvent,
} from "react";
import { authClient } from "@/app/lib/auth/client";
import LoadingScreen from "@/app/components/feedback/LoadingScreen";
import TextInput from "@/app/components/forms/TextInput";
import { fieldLabelClass } from "@/app/components/forms/field-styles";

export default function AuthForm({ mode, initialError }: {
  mode: "sign-in" | "sign-up";
  initialError?: string | string[];
}) {
  const router = useRouter();
  const submitting = useRef(false);
  const [authPending, setAuthPending] = useState(false);
  const [redirecting, startNavigation] = useTransition();
  const signingUp = mode === "sign-up";
  const failureMessage = signingUp
    ? "We could not create your account. Check your details, or sign in if you already have an account."
    : "Unable to sign in. Check your email and password. If you have not registered yet, create an account first.";
  const rateLimitMessage = "Too many attempts. Please wait a moment and try again.";
  const mismatchMessage = "Your passwords do not match.";
  const [error, setError] = useState(() => {
    if (initialError === "rate-limit") return rateLimitMessage;
    if (initialError === "mismatch" && signingUp) return mismatchMessage;
    return initialError === "failed" ? failureMessage : "";
  });
  const pending = authPending || redirecting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting.current || pending) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();

    setError("");

    if (signingUp && !name) {
      setError("Enter your name.");
      return;
    }

    if (signingUp && password !== formData.get("confirmPassword")) {
      setError(mismatchMessage);
      return;
    }

    submitting.current = true;
    setAuthPending(true);

    try {
      let result;

      if (signingUp) {
        result = await authClient.signUp.email({
          name,
          email,
          password,
          callbackURL: "/",
        });
      } else {
        result = await authClient.signIn.email({
          email,
          password,
          callbackURL: "/",
        });
      }

      if (result.error) {
        setError(result.error.status === 429 ? rateLimitMessage : failureMessage);

        return;
      }

      // Track navigation separately so loading continues after the auth response.
      startNavigation(() => {
        router.replace("/");
        router.refresh();
      });
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      submitting.current = false;
      setAuthPending(false);
    }
  }

  let loadingMessage: string;

  if (redirecting) {
    loadingMessage = "Opening your overview...";
  } else if (signingUp) {
    loadingMessage = "Creating your account...";
  } else {
    loadingMessage = "Signing in...";
  }

  return (
    <ViewTransition
      key={mode}
      name="auth-page"
      share="auth-page-fade"
      enter="auth-page-fade"
      default="none"
    >
      <main className="flex min-h-screen items-center justify-center bg-gray-950 px-6 py-12 text-white">
        <section
          inert={pending}
          aria-hidden={pending}
          className="w-full max-w-md rounded-2xl border border-gray-800 bg-gray-900 p-6 sm:p-8"
          aria-labelledby="auth-title"
        >
          <p className="mb-8 text-xl font-bold tracking-tight">
            Red<span className="text-red-400">Tally</span>
          </p>

          <h1 id="auth-title" className="text-2xl font-semibold">
            {signingUp ? "Create your account" : "Sign in to RedTally"}
          </h1>

          <p className="mt-2 text-sm text-gray-400">
            {signingUp
              ? "Keep your expense groups and spending in one private place."
              : "Use the email and password you registered with."}
          </p>

          <form method="post" action="/auth-submit" onSubmit={handleSubmit} className="mt-8 space-y-5" aria-busy={pending}>
            <input type="hidden" name="mode" value={mode} />
            <fieldset disabled={pending} className="space-y-4">
              {signingUp && (
                <div>
                  <label htmlFor="name" className={fieldLabelClass}>
                    Name
                  </label>
                  <TextInput
                    id="name"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={100}
                  />
                </div>
              )}

              <div>
                <label htmlFor="email" className={fieldLabelClass}>
                  Email
                </label>
                <TextInput
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </div>

              <div>
                <label htmlFor="password" className={fieldLabelClass}>
                  Password
                </label>
                <TextInput
                  id="password"
                  name="password"
                  type="password"
                  autoComplete={signingUp ? "new-password" : "current-password"}
                  required
                  minLength={signingUp ? 12 : undefined}
                  maxLength={128}
                  aria-describedby={signingUp ? "password-help" : undefined}
                />
                {signingUp && (
                  <p id="password-help" className="mt-2 text-xs text-gray-400">
                    Use 12 to 128 characters.
                  </p>
                )}
              </div>

              {signingUp && (
                <div>
                  <label htmlFor="confirm-password" className={fieldLabelClass}>
                    Confirm password
                  </label>
                  <TextInput
                    id="confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={128}
                  />
                </div>
              )}
            </fieldset>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-500 px-4 py-3 font-medium text-white transition-colors hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400 disabled:cursor-wait disabled:opacity-60"
            >
              {signingUp ? "Create account" : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-400">
            {signingUp ? "Already have an account? " : "Don't have an account? "}
            <Link
              href={signingUp ? "/sign-in" : "/sign-up"}
              aria-disabled={pending}
              tabIndex={pending ? -1 : undefined}
              onClick={(event) => {
                if (pending) event.preventDefault();
              }}
              className="font-medium text-red-400 underline-offset-4 hover:underline aria-disabled:pointer-events-none aria-disabled:opacity-50"
            >
              {signingUp ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </section>
        {pending && <LoadingScreen message={loadingMessage} />}
      </main>
    </ViewTransition>
  );
}
