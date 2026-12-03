import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/lib/auth/session";
import AuthForm from "../_components/AuthForm";

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  if (await getCurrentUser()) redirect("/");

  return <AuthForm mode="sign-in" initialError={(await searchParams).error} />;
}
