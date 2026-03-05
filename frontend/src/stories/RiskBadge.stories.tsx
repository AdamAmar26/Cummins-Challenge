import type { Meta, StoryObj } from '@storybook/react'
import { RiskBadge } from '../components/RiskBadge'

const meta: Meta<typeof RiskBadge> = {
  title: 'Business/RiskBadge',
  component: RiskBadge,
  tags: ['autodocs'],
  argTypes: {
    level: { control: 'select', options: ['low', 'medium', 'high', 'unknown'] },
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
  },
}

export default meta
type Story = StoryObj<typeof RiskBadge>

export const Low: Story = { args: { level: 'low', size: 'md' } }
export const Medium: Story = { args: { level: 'medium', size: 'md' } }
export const High: Story = { args: { level: 'high', size: 'md' } }
export const Unknown: Story = { args: { level: 'unknown', size: 'md' } }
export const SmallHigh: Story = { args: { level: 'high', size: 'sm' } }
export const LargeHigh: Story = { args: { level: 'high', size: 'lg' } }

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3 p-4">
      {(['low', 'medium', 'high', 'unknown'] as const).map(level =>
        (['sm', 'md', 'lg'] as const).map(size => (
          <RiskBadge key={`${level}-${size}`} level={level} size={size} />
        ))
      )}
    </div>
  ),
}
