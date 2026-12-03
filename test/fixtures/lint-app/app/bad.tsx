import { Button } from "@/components/ui/button"
export default function Bad() {
  return (
    <div className="p-[13px] bg-[#6366f1] text-[var(--primary)]">
      <a href="#add">add</a>
      <button className="x">native</button>
      <div style={{ color: 'rgb(99, 102, 241)', background: 'hsl(var(--primary))' }} />
      {/* themedna-ignore-next-line */}
      <div className="bg-[#123456]" />
      <span style={{ color: 'var(--primry)' }} />
      <Button>ok</Button>
    </div>
  )
}