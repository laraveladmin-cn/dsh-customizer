import React from 'react'

const ITEMS = [
  'page.guide.item1',
  'page.guide.item2',
  'page.guide.item3',
  'page.guide.item4',
  'page.guide.item5',
  'page.guide.item6',
]

export function GuidePanel({ t }) {
  return (
    <details className="dc-guide">
      <summary>{t('page.guide.title')}</summary>
      <ul>
        {ITEMS.map((key) => <li key={key}>{t(key)}</li>)}
      </ul>
    </details>
  )
}
