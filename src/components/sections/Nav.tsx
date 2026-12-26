import Link from "next/link";
import { getAllPosts } from "@/lib/blog";

export default function Nav() {
  const links = [
    { href: "/#active", label: "Projects" },
    { href: "/#experience", label: "Experience" },
    ...(getAllPosts().length > 0 ? [{ href: "/blog/", label: "Research log" }] : []),
  ];
  return (
    <header className="personal-nav">
      <div className="personal-nav-inner">
        <Link href="/" className="personal-brand">Pravin Rajah</Link>
        <nav aria-label="Primary navigation">
          {links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
          <Link href="/resume/">Resume</Link>
        </nav>
      </div>
    </header>
  );
}
