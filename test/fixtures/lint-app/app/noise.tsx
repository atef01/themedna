export default function Noise({ i }: { i: number }) {
  return (
    <div className="group-data-[state=open]:flex has-data-[slot=card]:p-2 lg:grid-cols-[1fr_300px] h-[calc(100vh-9rem)] transition-[width]">
      <p>Ticket #482 opened</p>
      <input type="file" />
      <span style={{ color: `var(--chart-${i})` }} />
      <span style={{ fontFamily: 'var(--font-custom)' }} />
    </div>
  )
}