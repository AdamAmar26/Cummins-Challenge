import type { Meta, StoryObj } from '@storybook/react'
import { ConfidenceMeter } from '../components/ConfidenceMeter'

const meta: Meta<typeof ConfidenceMeter> = {
  title: 'Business/ConfidenceMeter',
  component: ConfidenceMeter,
  tags: ['autodocs'],
  argTypes: {
    confidence: { control: { type: 'range', min: 0, max: 1, step: 0.01 } },
    showLabel: { control: 'boolean' },
  },
}

export default meta
type Story = StoryObj<typeof ConfidenceMeter>

export const AboveThreshold: Story = { args: { confidence: 0.92, showLabel: true } }
export const AtThreshold: Story = { args: { confidence: 0.80, showLabel: true } }
export const BelowThreshold: Story = { args: { confidence: 0.65, showLabel: true } }
export const Critical: Story = { args: { confidence: 0.25, showLabel: true } }
export const NoLabel: Story = { args: { confidence: 0.72, showLabel: false } }
export const Perfect: Story = { args: { confidence: 1.0, showLabel: true } }
export const Zero: Story = { args: { confidence: 0.0, showLabel: true } }
