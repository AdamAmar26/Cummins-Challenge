import type { Meta, StoryObj } from '@storybook/react'

const meta: Meta = {
  title: 'Brand/Design Tokens',
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj

const COLOR_SWATCHES = [
  { name: 'Primary (Cummins Red)', var: 'bg-primary', label: '#DA291C' },
  { name: 'Background', var: 'bg-background border', label: '#FFFFFF' },
  { name: 'Card', var: 'bg-card border', label: '#FFFFFF' },
  { name: 'Muted', var: 'bg-muted', label: '#F5F5F5' },
  { name: 'Destructive', var: 'bg-destructive', label: '#DC2626' },
  { name: 'Border', var: 'bg-border', label: '#E5E5E5' },
  { name: 'Foreground', var: 'bg-foreground', label: '#0A0A0A' },
]

export const ColorPalette: Story = {
  render: () => (
    <div className="p-6 space-y-4">
      <h2 className="text-xl font-bold">Cummins Color Tokens</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {COLOR_SWATCHES.map(({ name, var: cls, label }) => (
          <div key={name} className="space-y-2">
            <div className={`h-16 rounded-md ${cls}`} />
            <p className="text-xs font-semibold">{name}</p>
            <p className="text-[10px] font-mono text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <div className="pt-4">
        <h3 className="text-sm font-semibold mb-2">Typography: Helvetica Neue Stack</h3>
        <div className="space-y-1.5">
          {[
            { cls: 'text-3xl font-black', sample: 'Headline Black — Engine Critical' },
            { cls: 'text-2xl font-bold', sample: 'Heading Bold — Service Dashboard' },
            { cls: 'text-xl font-semibold', sample: 'Semibold — Ticket #CT-12345' },
            { cls: 'text-base font-medium', sample: 'Medium — Issue description text' },
            { cls: 'text-sm', sample: 'Regular — Standard body copy and labels' },
            { cls: 'text-xs text-muted-foreground', sample: 'Small muted — Timestamps and metadata' },
            { cls: 'text-[11px] uppercase tracking-wider font-semibold text-muted-foreground', sample: 'CATEGORY LABEL — UPPERCASE TRACKING' },
          ].map(({ cls, sample }) => (
            <p key={cls} className={cls}>{sample}</p>
          ))}
        </div>
      </div>
    </div>
  ),
}
