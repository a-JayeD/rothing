"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { signIn } from "@/app/admin/actions";
import { Button, inputClass, Notice } from "./ui";

export function LoginForm() {
  const [error, action, pending] = useActionState(signIn, null);
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);
  return (
    <form action={action} className="mt-6 space-y-5">
      <label className="block">
        <span className="text-sm font-medium">Email</span>
        <input name="email" type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Password</span>
        <span className="relative block">
          <input name="password" type={visible ? "text" : "password"} required autoComplete="current-password" className={`${inputClass} pr-12`} />
          <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"} className="absolute right-0.5 bottom-0.5 grid size-11 place-items-center text-ink-soft hover:text-forest">
            {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </span>
      </label>
      {error && <Notice tone="problem">{error}</Notice>}
      <Button type="submit" busy={pending} className="w-full">
        Sign in
      </Button>
    </form>
  );
}
