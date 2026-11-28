import type { AnchorHTMLAttributes, ReactNode } from "react";

/** Stand-in for next/link: routes with the URL hash so it works inside a single page. */
export function toHash(href: string): string {
  const name = href.replace(/^\//, "");
  return name ? `#${name}` : "#dashboard";
}

export default function Link({
  href,
  children,
  ...rest
}: { href: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a href={toHash(href)} {...rest}>
      {children}
    </a>
  );
}
