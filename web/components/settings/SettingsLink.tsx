import Link from 'next/link'

export default function SettingsLink({ href, title, desc }: { href: string; title: string; desc: string }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-3 hover:border-jobby-accent">
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-gray-500">{desc}</span>
      </span>
      <span className="text-gray-400">›</span>
    </Link>
  )
}
