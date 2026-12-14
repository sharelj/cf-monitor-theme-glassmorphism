#!/usr/bin/env node
/** 宽屏模式与流量进制测试。 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shots = path.join(rootDir, 'test', 'screenshots')
fs.mkdirSync(shots, { recursive: true })
const executablePath = [
  process.env.CHROMIUM_PATH,
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean).find(candidate => fs.existsSync(candidate))
const PORT = Number(process.env.PORT || 9981)
const BASE = `http://127.0.0.1:${PORT}`

const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const server = spawn(process.execPath, [path.join(rootDir, 'test', 'mock-cf-server.mjs')], {
  env: { ...process.env, PORT: String(PORT), WIDE: '1', TRAFFIC_BASE: '1000' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
await new Promise((resolve) => {
  server.stdout.on('data', chunk => { if (String(chunk).includes('[mock]')) resolve() })
  setTimeout(resolve, 1500)
})

const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
try {
  const context = await browser.newContext({ viewport: { width: 1680, height: 1050 }, locale: 'zh-CN' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.node-card', { timeout: 15000 })
  await page.waitForTimeout(1200)

  check('宽屏模式启用总览分栏', await page.locator('.summary--wide').count() === 1)
  const headerClass = await page.locator('[data-app-header-content]').getAttribute('class')
  check('宽屏下顶栏铺满', !String(headerClass).includes('max-w-[1280px]'), String(headerClass))
  const cardWidth = await page.locator('.node-card').first().evaluate(el => Math.round(el.getBoundingClientRect().width))
  check('节点卡片固定宽度', cardWidth >= 280 && cardWidth <= 320, `width=${cardWidth}`)
  const homeText = await page.locator('.node-info').innerText()
  check('流量按节点 1000 进制显示', /1\.10 TB/.test(homeText), homeText.split('\n').filter(line => /TB/.test(line)).slice(0, 2).join(' | '))
  await page.screenshot({ path: path.join(shots, 'wide.png'), fullPage: true })

  await page.locator('button[aria-label="列表视图"]').click()
  await page.waitForSelector('.node-list--wide', { timeout: 5000 })
  await page.waitForTimeout(900)
  check('宽屏列表使用独立列宽', await page.locator('.node-list--wide').count() === 1)
  check('宽屏列表行正常渲染', await page.locator('[aria-label^="查看节点"]').count() === 5, `rows=${await page.locator('[aria-label^="查看节点"]').count()}`)
  await page.screenshot({ path: path.join(shots, 'wide-list.png'), fullPage: true })

  await page.goto(`${BASE}/#/server/hk-edge`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await page.waitForTimeout(1500)
  const mainWidth = await page.locator('.app-main').evaluate(el => Math.round(el.getBoundingClientRect().width))
  check('详情页宽屏铺满', mainWidth > 1400, `width=${mainWidth}`)
  check('宽屏模式无运行时错误', errors.length === 0, errors.slice(0, 2).join(' | '))
  await context.close()
}
catch (error) {
  check('测试执行', false, String(error))
}
finally {
  await browser.close()
  server.kill()
}

const failed = results.filter(item => !item.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
if (failed.length)
  process.exit(1)
