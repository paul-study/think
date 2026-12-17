export type ItemType = 'insight' | 'action' | 'mental-model' | 'book' | 'skill' | 'concept'
export type Difficulty = 'Easy' | 'Medium' | 'Stretch'

export interface SmartItem {
  id: string
  title: string
  type: ItemType
  category: string
  tags: string[]
  summary: string
  keyTakeaway: string
  actionSteps: string[]
  timeMinutes: 2 | 5 | 10 | 15 | 30 | 60
  difficulty: Difficulty
  sourceName: string
  sourceUrl?: string
  isUserCreated?: boolean
}

export interface Stash {
  id: string
  name: string
  description: string
  emoji: string
  itemIds: string[]
  createdAt: string
}

export interface ActionLog {
  queue: string[]
  checkedSteps: Record<string, number[]>
  completed: string[]
  completionDates: string[]
  completedByDate: Record<string, string[]>
  notes: Record<string, string>
  readDates: Record<string, string[]>
}
