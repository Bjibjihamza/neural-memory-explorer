import type { ReactNode } from "react";

/** Secondary explanations: closed at first, one click away. */
export const More = ({ label = "More about this", children }: { label?: string; children: ReactNode }) => (
  <details className="more"><summary>{label}</summary><div>{children}</div></details>
);
