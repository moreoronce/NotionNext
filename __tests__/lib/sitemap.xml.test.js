import fs from 'fs'
import { generateSitemapXml } from '@/lib/utils/sitemap.xml'
import { siteConfig } from '@/lib/config'

jest.mock('@/lib/config', () => ({
  siteConfig: jest.fn((key, defaultVal, extendConfig = {}) => {
    if (key === 'LINK' && extendConfig?.LINK) {
      return extendConfig.LINK
    }
    return defaultVal
  })
}))

describe('generateSitemapXml', () => {
  beforeEach(() => {
    siteConfig.mockClear()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('does not generate invalid duplicated-domain URLs for external links', () => {
    const writeSpy = jest
      .spyOn(fs, 'writeFileSync')
      .mockImplementation(() => {})

    generateSitemapXml({
      NOTION_CONFIG: {
        LINK: 'https://example.com/'
      },
      allPages: [
        {
          slug: '/hello-world',
          publishDay: '2026-02-20'
        },
        {
          slug: 'https://external.com/landing',
          publishDay: '2026-02-20'
        },
        {
          slug: 'https://example.com/internal/page',
          publishDay: 'invalid-date'
        }
      ]
    })

    expect(writeSpy).toHaveBeenCalledTimes(2)

    const xml = writeSpy.mock.calls[0][1]
    expect(xml).toContain('<loc>https://example.com/hello-world</loc>')
    expect(xml).toContain('<loc>https://example.com/internal/page</loc>')
    expect(xml).not.toContain('<loc>https://external.com/landing</loc>')
    expect(xml).not.toContain(
      'https://example.com/https://external.com/landing'
    )
    expect(xml).not.toContain('Invalid Date')
  })

  it('deduplicates default pages that also exist as Notion pages', () => {
    const writeSpy = jest
      .spyOn(fs, 'writeFileSync')
      .mockImplementation(() => {})

    generateSitemapXml({
      NOTION_CONFIG: {
        LINK: 'https://example.com/'
      },
      allPages: [
        {
          slug: '',
          publishDay: '2026-02-20'
        },
        {
          slug: 'archive',
          publishDay: '2026-02-20'
        },
        {
          slug: '/tag',
          publishDay: '2026-02-20'
        },
        {
          slug: 'about',
          publishDay: '2026-02-20'
        },
        {
          slug: 'search',
          publishDay: '2026-02-20'
        },
        {
          slug: '%23',
          publishDay: '2026-02-20'
        },
        {
          slug: 'article/c%23',
          publishDay: '2026-02-20'
        }
      ]
    })

    const xml = writeSpy.mock.calls[0][1]
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1])

    expect(locs.filter(loc => loc === 'https://example.com')).toHaveLength(1)
    expect(
      locs.filter(loc => loc === 'https://example.com/archive')
    ).toHaveLength(1)
    expect(locs.filter(loc => loc === 'https://example.com/tag')).toHaveLength(
      1
    )
    expect(
      locs.filter(loc => loc === 'https://example.com/about')
    ).toHaveLength(1)
    expect(locs).not.toContain('https://example.com/search')
    expect(locs).not.toContain('https://example.com/%23')
    expect(locs).toContain('https://example.com/article/c%23')
    expect(new Set(locs).size).toBe(locs.length)
  })
})
