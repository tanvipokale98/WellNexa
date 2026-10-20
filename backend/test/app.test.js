import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import app from '../src/app.js'

test('app mounts auth routes and rejects an unauthenticated current-user request', async (context) => {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))

  const { port } = server.address()
  const response = await fetch(`http://127.0.0.1:${port}/api/auth/me`)

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: 'Please log in to continue.' })
})

test('app validates signup at the HTTP boundary before database access', async (context) => {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))

  const { port } = server.address()
  const response = await fetch(`http://127.0.0.1:${port}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', email: 'bad-email', password: 'long-enough-password' }),
  })

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: 'Enter a name between 2 and 100 characters.' })
})
