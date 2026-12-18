export type ItemType = 'insight' | 'action' | 'mental-model' | 'book' | 'skill' | 'concept'
export type Difficulty = 'Easy' | 'Medium' | 'Stretch'

export interface BookPassage {
  bookId: string
  bookTitle: string
  author: string
  translator?: string
  location: string
  text: string
  rights: string
}

export interface BookListing {
  bookId: string
  bookTitle: string
  author: string
  translator?: string
  availability: string
  recordOnly?: boolean
}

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
  passage?: BookPassage
  bookListing?: BookListing
}
