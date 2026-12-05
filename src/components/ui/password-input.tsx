"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, "type"> & {
  visibilityLabel: string;
};

function PasswordInput({ visibilityLabel, className, id, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <span className="relative block">
      <Input
        {...props}
        id={id}
        type={visible ? "text" : "password"}
        className={`pr-11 ${className ?? ""}`}
      />
      <button
        type="button"
        aria-label={`${visible ? "Hide" : "Show"} ${visibilityLabel}`}
        aria-pressed={visible}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
        className="absolute inset-y-0 right-1.5 my-auto grid size-8 place-items-center rounded-md text-surface-500 transition-colors hover:bg-surface-100 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
      >
        {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
      </button>
    </span>
  );
}

export { PasswordInput };
