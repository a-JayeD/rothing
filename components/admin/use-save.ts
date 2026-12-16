"use client";

import { unstable_rethrow } from "next/navigation";
import { useTransition } from "react";
import { UploadError } from "@/lib/upload";

/** Runs a save in the background and turns an unexpected failure into a message the admin can act on. */
export function useSave(onFailure: (message: string) => void) {
  const [busy, start] = useTransition();
  const save = (work: () => Promise<void>) =>
    start(async () => {
      try {
        await work();
      } catch (error) {
        unstable_rethrow(error);
        onFailure(error instanceof UploadError ? error.message : "Something went wrong and nothing was changed. Please try again.");
      }
    });
  return [busy, save] as const;
}
