import type { Meta, StoryObj } from '@storybook/react'
import { StatusBadge } from '../components/StatusBadge'

const meta: Meta<typeof StatusBadge> = {
  title: 'Business/StatusBadge',
  component: StatusBadge,
  tags: ['autodocs'],
  argTypes: {
    status: {
      control: 'select',
      options: ['DRAFT', 'COLLECTING_EVIDENCE', 'TRIAGING', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS', 'RESOLVED'],
    },
  },
}

export default meta
type Story = StoryObj<typeof StatusBadge>

export const Draft: Story = { args: { status: 'DRAFT' } }
export const CollectingEvidence: Story = { args: { status: 'COLLECTING_EVIDENCE' } }
export const Triaging: Story = { args: { status: 'TRIAGING' } }
export const PendingApproval: Story = { args: { status: 'PENDING_APPROVAL' } }
export const Approved: Story = { args: { status: 'APPROVED' } }
export const InProgress: Story = { args: { status: 'IN_PROGRESS' } }
export const Resolved: Story = { args: { status: 'RESOLVED' } }

export const AllStatuses: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3 p-4">
      {['DRAFT', 'COLLECTING_EVIDENCE', 'TRIAGING', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS', 'RESOLVED'].map(s => (
        <StatusBadge key={s} status={s} />
      ))}
    </div>
  ),
}
