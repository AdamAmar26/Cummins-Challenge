import type { Meta, StoryObj } from '@storybook/react'
import { TopBar } from '../components/layout/TopBar'
import { MemoryRouter } from 'react-router-dom'

const meta: Meta<typeof TopBar> = {
  title: 'Layout/TopBar',
  component: TopBar,
  tags: ['autodocs'],
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
  argTypes: {
    variant: { control: 'select', options: ['field', 'supervisor'] },
    isDarkMode: { control: 'boolean' },
    isOnline: { control: 'boolean' },
    pendingSync: { control: { type: 'range', min: 0, max: 20, step: 1 } },
    notificationCount: { control: { type: 'range', min: 0, max: 15, step: 1 } },
  },
}

export default meta
type Story = StoryObj<typeof TopBar>

export const FieldTechOnline: Story = {
  args: { variant: 'field', userName: 'Alex Rivera', isOnline: true, pendingSync: 0 },
}

export const FieldTechOffline: Story = {
  args: { variant: 'field', userName: 'Jordan Chen', isOnline: false, pendingSync: 3 },
}

export const SupervisorWithNotifications: Story = {
  args: { variant: 'supervisor', userName: 'Morgan Blake', isOnline: true, notificationCount: 4 },
}

export const SupervisorDarkMode: Story = {
  args: { variant: 'supervisor', userName: 'Morgan Blake', isOnline: true, isDarkMode: true, notificationCount: 0 },
  decorators: [(S) => <div className="dark"><S /></div>],
}
