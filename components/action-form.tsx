"use client";
import { startTransition, useActionState, useEffect } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/lib/actions/events";

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

export function ActionForm({ action, className, children }: {
  action: Action; className?: string; children: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});

  useEffect(() => {
    if (state.error) toast.error(state.error);
    if (state.ok) toast.success(state.ok);
  }, [state]);

  return (
    // onSubmit keeps what was typed if validation fails.
    <form className={className} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => run(data));
    }}>
      <fieldset disabled={pending} className="contents">{children}</fieldset>
    </form>
  );
}