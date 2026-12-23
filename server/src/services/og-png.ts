import { modelPricing, type PublicReportResponse } from '@credex/shared'
import { Resvg } from '@resvg/resvg-js'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import satori, { type SatoriOptions } from 'satori'

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const MAX_CONCURRENT_RENDERS = 2
let activeRenders = 0
let cachedFonts: SatoriOptions['fonts'] | undefined

function loadInterFonts(): SatoriOptions['fonts'] {
  if (cachedFonts) {
    return cachedFonts
  }
  const require = createRequire(import.meta.url)
  const regularPath = require.resolve('@fontsource/inter/files/inter-latin-400-normal.woff')
  const boldPath = require.resolve('@fontsource/inter/files/inter-latin-700-normal.woff')

  cachedFonts = [
    {
      name: 'Inter',
      data: fs.readFileSync(regularPath),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Inter',
      data: fs.readFileSync(boldPath),
      weight: 700,
      style: 'normal',
    },
  ]
  return cachedFonts
}

function getModelDisplayName(modelId: string): string {
  return modelPricing.find((item) => item.modelId === modelId)?.displayName ?? modelId
}

async function renderNodeToPng(element: Record<string, unknown>): Promise<Buffer> {
  if (activeRenders >= MAX_CONCURRENT_RENDERS) {
    throw new Error('OG renderer busy')
  }
  activeRenders += 1
  try {
    const fonts = loadInterFonts()
    const svg = await satori(element as Parameters<typeof satori>[0], {
      width: 1200,
      height: 630,
      fonts,
    })
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } })
    return Buffer.from(resvg.render().asPng())
  } finally {
    activeRenders -= 1
  }
}

export async function renderReportOgPng(report: PublicReportResponse): Promise<Buffer> {
  const annual = CURRENCY.format(report.result.totals.annualSavings)
  const monthly = CURRENCY.format(report.result.totals.monthlySavings)
  const current = CURRENCY.format(report.result.totals.currentMonthly)
  const optimised = CURRENCY.format(report.result.totals.optimisedMonthly)
  const modelsList = Array.from(
    new Set(
      report.result.lines.flatMap((line) => [
        getModelDisplayName(line.currentModelId),
        getModelDisplayName(line.recommendedModelId),
      ]),
    ),
  )
    .slice(0, 4)
    .join(' · ')

  const headline = report.result.alreadyEfficient
    ? 'Stack is already efficient'
    : `Estimated savings: ${annual}/yr`

  const tree = {
    type: 'div',
    props: {
      style: {
        width: '1200px',
        height: '630px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#FFFFFF',
        color: '#192019',
        padding: '56px',
        fontFamily: 'Inter',
        border: '16px solid #F7F9F4',
        borderTop: '14px solid #C8F169',
      },
      children: [
        {
          type: 'div',
          props: {
            style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
            children: [
              {
                type: 'div',
                props: {
                  style: { display: 'flex', alignItems: 'center', gap: '16px' },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          width: '48px',
                          height: '48px',
                          borderRadius: '12px',
                          backgroundColor: '#C8F169',
                          border: '2px solid #85B832',
                          color: '#192019',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '28px',
                          fontWeight: 700,
                        },
                        children: 'T',
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: { fontSize: '30px', fontWeight: 700, color: '#192019' },
                        children: 'TokenLedger',
                      },
                    },
                  ],
                },
              },
              {
                type: 'div',
                props: {
                  style: { fontSize: '20px', color: '#545D53' },
                  children: 'Deterministic LLM Cost Optimizer',
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: { display: 'flex', flexDirection: 'column', gap: '14px' },
            children: [
              {
                type: 'div',
                props: {
                  style: { fontSize: '56px', fontWeight: 700, color: '#192019' },
                  children: headline,
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: '24px',
                    color: '#192019',
                    backgroundColor: '#F2F8E8',
                    border: '2px solid #A8D94D',
                    borderRadius: '10px',
                    padding: '14px 20px',
                  },
                  children: `${current}/mo current  ->  ${optimised}/mo optimised  (${monthly}/mo savings)`,
                },
              },
              {
                type: 'div',
                props: {
                  style: { fontSize: '20px', color: '#545D53', marginTop: '4px' },
                  children: `Models: ${modelsList}`,
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '18px',
              color: '#687166',
              borderTop: '2px solid #E6EAE1',
              paddingTop: '20px',
            },
            children: [
              {
                type: 'div',
                props: { children: `Public report snapshot · No email or company data` },
              },
              {
                type: 'div',
                props: { children: `ID: ${report.id}` },
              },
            ],
          },
        },
      ],
    },
  }

  return renderNodeToPng(tree)
}

export async function renderFallbackOgPng(): Promise<Buffer> {
  const providerCount = new Set(modelPricing.map((model) => model.provider)).size
  const tree = {
    type: 'div',
    props: {
      style: {
        width: '1200px',
        height: '630px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '20px',
        backgroundColor: '#FFFFFF',
        color: '#192019',
        padding: '72px',
        fontFamily: 'Inter',
        border: '16px solid #F7F9F4',
        borderTop: '14px solid #C8F169',
      },
      children: [
        {
          type: 'div',
          props: {
            style: { fontSize: '56px', fontWeight: 700, color: '#192019' },
            children: 'TokenLedger',
          },
        },
        {
          type: 'div',
          props: {
            style: { fontSize: '28px', color: '#545D53' },
            children: `Deterministic LLM API cost optimizer across ${providerCount} providers.`,
          },
        },
      ],
    },
  }
  return renderNodeToPng(tree)
}
