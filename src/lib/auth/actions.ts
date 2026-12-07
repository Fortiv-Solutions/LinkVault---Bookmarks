"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionToken,
  readAuthConfig,
  REMEMBER_SECONDS,
  safeEqual,
  safeNext,
  SESSION_COOKIE,
  SHORT_SECONDS,
} from "./session";

export interface LoginState {
  error?: string;
  username?: string;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function login(_prev: LoginState | undefined, form: FormData): Promise<LoginState> {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const remember = form.get("remember") === "on";
  const next = safeNext(form.get("next"));

  const cfg = readAuthConfig();
  if (!cfg) {
    return {
      error: "Sign-in isn't set up yet. Add AUTH_USERNAME and AUTH_PASSWORD to the server's environment variables.",
      username,
    };
  }
  if (!username || !password) {
    return { error: "Enter your username and password.", username };
  }

  // Compare both fields every time so timing doesn't reveal which one was wrong.
  const [userOk, passOk] = await Promise.all([safeEqual(username, cfg.username), safeEqual(password, cfg.password)]);
  if (!userOk || !passOk) {
    await pause(700); // slows down password guessing
    return { error: "That username and password don't match.", username };
  }

  const maxAge = remember ? REMEMBER_SECONDS : SHORT_SECONDS;
  const token = await createSessionToken(cfg, maxAge);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // Without "keep me signed in", the cookie ends with the browser session.
    ...(remember ? { maxAge } : {}),
  });
  redirect(next);
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
