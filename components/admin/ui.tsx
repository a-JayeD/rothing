"use client";

import { CheckCircle2, ImagePlus, LoaderCircle, TriangleAlert } from "lucide-react";
import { useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

export const inputClass =
  "mt-1.5 block min-h-12 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-ink transition-colors placeholder:text-ink-soft/60 hover:border-paddy";

const looks = {
  primary: "bg-forest text-paper hover:bg-leaf",
  quiet: "border border-line bg-white text-ink hover:border-paddy hover:bg-cream",
  danger: "bg-danger text-white hover:bg-danger/90",
};

export function Button({ look = "primary", busy = false, className = "", children, disabled, type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof looks; busy?: boolean }) {
  return (
    <button type={type} disabled={disabled || busy} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-colors disabled:opacity-60 ${looks[look]} ${className}`} {...rest}>
      {busy && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

/** A file chooser for one picture that looks like the other buttons. */
export function FileButton({ onFile, disabled = false, className = "", children }: { onFile: (file: File) => void; disabled?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-river ${disabled ? "opacity-60" : "cursor-pointer hover:border-paddy hover:bg-cream"} ${className}`}>
      <ImagePlus className="size-4.5" />
      {children}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}

export function Notice({ tone, children }: { tone: "good" | "problem"; children: ReactNode }) {
  const Icon = tone === "good" ? CheckCircle2 : TriangleAlert;
  return (
    <div role={tone === "good" ? "status" : "alert"} className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-[0.95rem] leading-snug ${tone === "good" ? "bg-paddy-soft text-forest" : "bg-[#f8e7e2] text-danger"}`}>
      <Icon className="mt-px size-5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Asks before doing something that cannot be undone. */
export function ConfirmButton({ question, detail, confirm, onConfirm, trigger, label, className }: { question: string; detail: string; confirm: string; onConfirm: () => void; trigger: ReactNode; label: string; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-label={label} title={label} onClick={() => dialog.current?.showModal()} className={className}>
        {trigger}
      </button>
      <dialog ref={dialog} onClick={(event) => event.target === event.currentTarget && dialog.current?.close()} className="w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-paper p-0 text-ink backdrop:bg-forest-dark/60">
        <div className="p-6">
          <h2 className="text-lg font-semibold">{question}</h2>
          <p className="mt-2 text-ink-soft">{detail}</p>
          <div className="mt-6 flex justify-end gap-3">
            <Button look="quiet" autoFocus onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Button
              look="danger"
              onClick={() => {
                dialog.current?.close();
                onConfirm();
              }}
            >
              {confirm}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
