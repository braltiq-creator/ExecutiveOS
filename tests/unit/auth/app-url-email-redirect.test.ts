import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("getAppOrigin / getAuthEmailRedirectTo", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const originalVercelUrl = process.env.VERCEL_URL;

  beforeEach(() => {
    vi.resetModules();
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL_URL;
  });

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }

    if (originalVercelUrl === undefined) {
      delete process.env.VERCEL_URL;
    } else {
      process.env.VERCEL_URL = originalVercelUrl;
    }

    vi.resetModules();
  });

  it("prefers NEXT_PUBLIC_APP_URL and strips trailing slash", async () => {
    process.env.NEXT_PUBLIC_APP_URL =
      "https://executive-os-braltiq.vercel.app/";
    process.env.VERCEL_URL = "ignored.example";

    const { getAppOrigin, getAuthEmailRedirectTo } = await import(
      "@/lib/app-url"
    );

    expect(getAppOrigin()).toBe("https://executive-os-braltiq.vercel.app");
    expect(getAuthEmailRedirectTo()).toBe(
      "https://executive-os-braltiq.vercel.app/auth/callback",
    );
  });

  it("prefixes https for bare VERCEL_URL when APP_URL is unset", async () => {
    process.env.VERCEL_URL = "executive-os-braltiq.vercel.app";

    const { getAppOrigin, getAuthEmailRedirectTo } = await import(
      "@/lib/app-url"
    );

    expect(getAppOrigin()).toBe("https://executive-os-braltiq.vercel.app");
    expect(getAuthEmailRedirectTo()).toBe(
      "https://executive-os-braltiq.vercel.app/auth/callback",
    );
  });

  it("falls back to localhost for development when unset", async () => {
    const { getAppOrigin, getAuthEmailRedirectTo } = await import(
      "@/lib/app-url"
    );

    expect(getAppOrigin()).toBe("http://localhost:3000");
    expect(getAuthEmailRedirectTo()).toBe(
      "http://localhost:3000/auth/callback",
    );
  });
});

describe("signUp emailRedirectTo", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("passes Production /auth/callback as emailRedirectTo", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://executive-os-braltiq.vercel.app";

    const signUpMock = vi.fn().mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Signup blocked for test" },
    });

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn(async () => ({
        auth: { signUp: signUpMock },
      })),
    }));

    vi.resetModules();
    const { signUp } = await import("@/lib/auth/actions");

    const formData = new FormData();
    formData.set("email", "pilot@example.com");
    formData.set("password", "password123");

    await signUp({ error: null, success: null }, formData);

    expect(signUpMock).toHaveBeenCalledWith({
      email: "pilot@example.com",
      password: "password123",
      options: {
        emailRedirectTo:
          "https://executive-os-braltiq.vercel.app/auth/callback",
      },
    });
  });

  it("passes localhost /auth/callback when APP_URL is unset", async () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL_URL;

    const signUpMock = vi.fn().mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Signup blocked for test" },
    });

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn(async () => ({
        auth: { signUp: signUpMock },
      })),
    }));

    vi.resetModules();
    const { signUp } = await import("@/lib/auth/actions");

    const formData = new FormData();
    formData.set("email", "dev@example.com");
    formData.set("password", "password123");

    await signUp({ error: null, success: null }, formData);

    expect(signUpMock).toHaveBeenCalledWith({
      email: "dev@example.com",
      password: "password123",
      options: {
        emailRedirectTo: "http://localhost:3000/auth/callback",
      },
    });
  });
});

describe("auth callback PKCE exchange preserved", () => {
  it("keeps exchangeCodeForSession on /auth/callback", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const source = readFileSync(
      resolve(process.cwd(), "src/app/auth/callback/route.ts"),
      "utf8",
    );

    expect(source).toMatch(/exchangeCodeForSession/);
    expect(source).toMatch(/searchParams\.get\("code"\)/);
  });
});
