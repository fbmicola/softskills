export function ContentPanel({ children }: { children: React.ReactNode }) {
  return <main className="flex-1 overflow-y-auto bg-surface p-6">{children}</main>;
}
