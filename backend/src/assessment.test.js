import assert from 'node:assert/strict'
import test from 'node:test'
import { analyzeReflection, buildAssessment } from './assessment.js'

test('reflection analysis changes with the words provided', () => {
  const stressed = analyzeReflection('I feel anxious and overwhelmed about work.')
  const calm = analyzeReflection('I feel calm and hopeful about my day.')

  assert.ok(stressed.score > calm.score)
  assert.equal(stressed.emotion, 'Anxiety')
  assert.equal(calm.emotion, 'Calm')
})

test('assessment combines reflection and context into a valid score', () => {
  const result = buildAssessment({
    reflection: 'I feel anxious, worried, overwhelmed, afraid, exhausted, and under pressure about this deadline.',
    context: { userType: 'Employee', situation: 'Deadline', workload: 8, sleepQuality: 'Poor' },
  })

  assert.ok(result.stressScore >= 0 && result.stressScore <= 100)
  assert.equal(result.stressLevel, 'High')
  assert.equal(result.emotions.reduce((sum, emotion) => sum + emotion.value, 0), 100)
  assert.ok(result.text.indicators.length > 0)
})