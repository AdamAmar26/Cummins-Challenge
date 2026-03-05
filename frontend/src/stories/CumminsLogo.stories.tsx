import type { Meta, StoryObj } from '@storybook/react'
import { CumminsLogo } from '../components/brand/CumminsLogo'

const meta: Meta<typeof CumminsLogo> = {
  title: 'Brand/CumminsLogo',
  component: CumminsLogo,
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'select', options: ['dark', 'light'] },
    height: { control: { type: 'range', min: 16, max: 96, step: 4 } },
  },
}

export default meta
type Story = StoryObj<typeof CumminsLogo>

export const DarkOnLight: Story = {
  args: { variant: 'dark', height: 36 },
  parameters: { backgrounds: { default: 'light' } },
}

export const LightOnDark: Story = {
  args: { variant: 'light', height: 36 },
  parameters: { backgrounds: { default: 'dark' } },
  decorators: [(S) => <div className="bg-black p-8 rounded"><S /></div>],
}

export const SmallDark: Story = { args: { variant: 'dark', height: 20 } }
export const LargeDark: Story = { args: { variant: 'dark', height: 64 } }
