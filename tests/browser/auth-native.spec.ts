import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false, extraHTTPHeaders: { "x-real-ip": "2001:db8:42::1" } });

test("sign-up and sign-in submit credentials only in POST bodies without JavaScript", async ({ page, context }) => {
  const email = "native-form@example.test";
  const password = "NativeFormPassword42";
  const navigationUrls: string[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest()) navigationUrls.push(request.url());
  });

  await page.goto("/sign-up");
  async function submit(signUp: boolean, valid: boolean) {
    if (signUp) {
      await page.getByLabel("Name", { exact: true }).fill("Native Form");
      await page.getByLabel("Confirm password").fill(valid ? password : password + "typo");
    }
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(signUp || valid ? password : password + "typo");
    const submitted = page.waitForRequest((request) => request.isNavigationRequest());
    await page.getByRole("button", { name: signUp ? "Create account" : "Sign in" }).click();
    expect((await submitted).method()).toBe("POST");
  }
  await submit(true, false);
  await expect(page.getByRole("alert")).toHaveText("Your passwords do not match.");
  await submit(true, true);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  await context.clearCookies();
  await page.goto("/sign-in");
  await submit(false, false);
  await expect(page.getByRole("alert")).toContainText("Unable to sign in.");
  await submit(false, true);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  for (const url of navigationUrls) {
    expect(decodeURIComponent(url)).not.toContain(email);
    expect(decodeURIComponent(url)).not.toContain(password);
  }
});
