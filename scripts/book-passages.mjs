// Reviewed passages from editions whose authors and translators died over 100 years ago.
// Check rights in the country of use and for the particular edition before adding more.
const epictetus = {
  bookId: 'enchiridion-long',
  bookTitle: 'The Enchiridion',
  author: 'Epictetus',
  translator: 'George Long',
  rights: 'Public-domain translation; check local rights for this edition.',
}
const walden = {
  bookId: 'walden-thoreau',
  bookTitle: 'Walden',
  author: 'Henry David Thoreau',
  rights: 'Public-domain work; check local rights for this edition.',
}
const thinketh = {
  bookId: 'as-a-man-thinketh-allen',
  bookTitle: 'As a Man Thinketh',
  author: 'James Allen',
  rights: 'Public-domain work; check local rights for this edition.',
}

export default [
  {
    id: 'passage-epictetus-control',
    title: 'What is in our power',
    category: 'Philosophy',
    summary: 'Epictetus begins his manual by distinguishing our own actions from things outside our power.',
    keyTakeaway: 'Consider which part of a situation is yours to choose.',
    passage: { ...epictetus, location: 'Section I', text: 'Of things some are in our power, and others are not.' },
    sourceUrl: 'https://standardebooks.org/ebooks/epictetus/short-works/george-long/text/the-enchiridion#the-enchiridion-1',
  },
  {
    id: 'passage-epictetus-opinions',
    title: 'Events and opinions',
    category: 'Philosophy',
    summary: 'Epictetus invites readers to examine the judgments they bring to events.',
    keyTakeaway: 'A reaction can be worth examining, while external circumstances still matter.',
    passage: { ...epictetus, location: 'Section V', text: 'Men are disturbed not by the things which happen, but by the opinions about the things' },
    sourceUrl: 'https://standardebooks.org/ebooks/epictetus/short-works/george-long/text/the-enchiridion#the-enchiridion-5',
  },
  {
    id: 'passage-walden-experiment',
    title: 'An experiment in living',
    category: 'Simple Living',
    summary: 'Thoreau introduces his experiment in living near Walden Pond.',
    keyTakeaway: 'A deliberate change of setting can offer a new perspective on daily life.',
    passage: { ...walden, location: 'Economy', text: 'I lived there two years and two months. At present I am a sojourner in civilized life again.' },
    sourceUrl: 'https://www.gutenberg.org/files/205/205-h/205-h.htm#chap02',
  },
  {
    id: 'passage-walden-borrowing',
    title: 'Beginning with help',
    category: 'Simple Living',
    summary: 'While building his house, Thoreau reflects on borrowing a tool.',
    keyTakeaway: 'Starting something can involve relying on other people.',
    passage: { ...walden, location: 'Economy', text: 'It is difficult to begin without borrowing, but perhaps it is the most generous course thus to permit your fellow-men to have an interest in your enterprise.' },
    sourceUrl: 'https://www.gutenberg.org/files/205/205-h/205-h.htm#chap02',
  },
  {
    id: 'passage-allen-purpose',
    title: 'Thought and purpose',
    category: 'Personal Growth',
    summary: 'Allen links sustained attention to a chosen purpose.',
    keyTakeaway: 'A clear purpose can help direct attention.',
    passage: { ...thinketh, location: 'Thought and Purpose', text: 'A man should conceive of a legitimate purpose in his heart, and set out to accomplish it. He should make this purpose the centralizing point of his thoughts.' },
    sourceUrl: 'https://www.gutenberg.org/files/4507/4507-h/4507-h.htm',
  },
  {
    id: 'passage-allen-character',
    title: 'Thought and character',
    category: 'Personal Growth',
    summary: 'Allen argues that thoughts shape character, a philosophical claim rather than an established rule.',
    keyTakeaway: 'Reflect on recurring thoughts without assuming they alone determine circumstances.',
    passage: { ...thinketh, location: 'Thought and Character', text: 'A man is literally what he thinks, his character being the complete sum of all his thoughts.' },
    sourceUrl: 'https://www.gutenberg.org/files/4507/4507-h/4507-h.htm',
  },
]
