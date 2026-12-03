import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/lib/auth/session";
import AuthForm from "../_components/AuthForm";

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  if (await getCurrentUser()) redirect("/");

  return <AuthForm mode="sign-up" initialError={(await searchParams).error} />;
}
