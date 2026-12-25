"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { callAction } from "@/lib/call-action";
import { resendAccess } from "./actions";

export function ResendAccessButton({ orderId, email }: { orderId: string; email: string }) {
  const [state, setState] = useState<ButtonState>("idle");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function send() {
    setState("loading");
    setMessage(null);
    const res = await callAction(resendAccess(orderId));
    if (res.ok) {
      setState("success");
      setMessage({ tone: "ok", text: `E-mail renvoyé à ${email}.` });
      setTimeout(() => setState("idle"), 2000);
    } else {
      setState("idle");
      setMessage({ tone: "error", text: res.error });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" state={state} onClick={() => void send()}>
        <Send aria-hidden strokeWidth={2} />
        Renvoyer l&apos;accès au client
      </Button>
      {message ? (
        <p role="status" className={message.tone === "ok" ? "text-[13px] text-brand-2" : "text-[13px] text-danger"}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
