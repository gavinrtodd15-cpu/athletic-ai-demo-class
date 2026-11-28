import { useEffect, useState } from "react";

/** Stand-in for next/navigation: the current "page" comes from the URL hash. */
export function currentPath(): string {
  const h = window.location.hash.replace(/^#/, "");
  return !h || h === "dashboard" ? "/" : `/${h}`;
}

export function usePathname(): string {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const on = () => setPath(currentPath());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return path;
}
