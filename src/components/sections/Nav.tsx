import Link from "next/link";
import { FileText } from "lucide-react";
import { getAllPosts } from "@/lib/blog";

export default function Nav() {
  const links = [
    { href: "/#active", label: "Active" },
    { href: "/#experience", label: "Experience" },
    { href: "/#projects", label: "Projects" },
    // The research log link appears once there's at least one post to show.
    ...(getAllPosts().length > 0 ? [{ href: "/blog/", label: "Research log" }] : []),
    { href: "/#leadership", label: "Leadership" },
    { href: "/#contact", label: "Contact" },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#fafafa]/85 backdrop-blur-md border-b border-black/10">
      <div className="mx-auto max-w-3xl px-6 py-3.5 flex items-center justify-between">
        <Link href="/" className="font-display font-semibold text-black tracking-tight">
          Pravin Rajah
        </Link>
        <nav className="hidden md:flex gap-6 text-sm text-neutral-400">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="hover:text-black transition-colors">
              {l.label}
            </a>
          ))}
        </nav>
        <a
          href="/Resume.pdf"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-black transition-colors"
        >
          <FileText size={15} />
          Resume
        </a>
      </div>
    </header>
  );
}
