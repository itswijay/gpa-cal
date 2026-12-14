import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import handler from './notify-admin'

function makeRes() {
  const res = { statusCode: 0, body: undefined as unknown }
  const api = {
    status(code: number) {
      res.statusCode = code
      return api
    },
    json(body: unknown) {
      res.body = body
      return api
    },
  }
  return { res, api: api as unknown as VercelResponse }
}

const validBody = {
  type: 'suggestion',
  degreeName: 'Computer Science & Engineering',
  universityName: 'Test University',
  facultyName: 'Computing',
  isCurriculumChange: true,
}

const request = (overrides: Partial<VercelRequest> = {}) =>
  ({
    method: 'POST',
    headers: { authorization: 'Bearer valid-token' },
    body: validBody,
    ...overrides,
  }) as VercelRequest

// fetch is used twice: first to check the login token, then to call Telegram
function mockFetch({ tokenValid = true, telegramOk = true } = {}) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes('identitytoolkit.googleapis.com')) {
      return tokenValid
        ? new Response(JSON.stringify({ users: [{ localId: 'user1' }] }), { status: 200 })
        : new Response(JSON.stringify({ error: { message: 'INVALID_ID_TOKEN' } }), { status: 400 })
    }
    return new Response(telegramOk ? '{"ok":true}' : 'Bad Request', { status: telegramOk ? 200 : 400 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('notify-admin endpoint', () => {
  beforeEach(() => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'bot-token')
    vi.stubEnv('TELEGRAM_CHAT_ID', '12345')
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'public-api-key')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('rejects requests that are not POST', async () => {
    mockFetch()
    const { res, api } = makeRes()

    await handler(request({ method: 'GET' }), api)

    expect(res.statusCode).toBe(405)
  })

  it('rejects requests without a login token and never calls Telegram', async () => {
    const fetchMock = mockFetch()
    const { res, api } = makeRes()

    await handler(request({ headers: {} }), api)

    expect(res.statusCode).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects an invalid or expired login token', async () => {
    const fetchMock = mockFetch({ tokenValid: false })
    const { res, api } = makeRes()

    await handler(request(), api)

    expect(res.statusCode).toBe(401)
    expect(fetchMock).toHaveBeenCalledTimes(1) // only the token check
  })

  it('rejects free-form messages from signed-in users', async () => {
    const fetchMock = mockFetch()
    const { res, api } = makeRes()

    await handler(request({ body: { message: 'Fake admin alert: log in here http://evil.example' } }), api)

    expect(res.statusCode).toBe(400)
    expect(fetchMock).toHaveBeenCalledTimes(1) // token check only, no Telegram call
  })

  it('sends a valid alert to Telegram as plain text built by the server', async () => {
    const fetchMock = mockFetch()
    const { res, api } = makeRes()

    await handler(request(), api)

    expect(res.statusCode).toBe(200)
    const telegramCall = fetchMock.mock.calls.find(([url]) => String(url).includes('api.telegram.org'))
    expect(telegramCall).toBeDefined()
    const sent = JSON.parse((telegramCall![1] as RequestInit).body as string)
    expect(sent.chat_id).toBe('12345')
    expect(sent.text).toBe(
      '🎓 New curriculum suggestion: Computer Science & Engineering at Test University (Computing). Review in the admin panel.'
    )
    expect(sent).not.toHaveProperty('parse_mode')
  })

  it('reports a server error when the Firebase API key is not configured', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', '')
    vi.stubEnv('FIREBASE_API_KEY', '')
    const fetchMock = mockFetch()
    const { res, api } = makeRes()

    await handler(request(), api)

    expect(res.statusCode).toBe(500)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
