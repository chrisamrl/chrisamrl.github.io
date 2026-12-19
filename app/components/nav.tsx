import Link from "next/link";
import { ThemeSwitch } from "./theme-switch";

export function Navbar() {
  return (
    <nav className="site-nav" aria-label="Main navigation">
      <Link href="/">Home</Link>
      <Link href="/#work">Work</Link>
      <Link href="/#life">About</Link>
      <Link href="/resume" prefetch>Résumé</Link>
      <ThemeSwitch />
    </nav>
  );
}
