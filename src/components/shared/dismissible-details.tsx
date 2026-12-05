"use client";

import { useEffect, useRef, type ReactNode } from "react";

function DismissibleDetails({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const details = detailsRef.current;
    if (!details) return;
    const node = details;

    function close() {
      if (!node.open) return;
      node.open = false;
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !node.contains(event.target)) {
        close();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || !node.open) return;
      event.preventDefault();
      close();
      node.querySelector("summary")?.focus();
    }

    function handleClick(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest("a, [data-menu-dismiss]")) {
        close();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    node.addEventListener("click", handleClick);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      node.removeEventListener("click", handleClick);
    };
  }, []);

  return <details ref={detailsRef} className={className}>{children}</details>;
}

export { DismissibleDetails };
