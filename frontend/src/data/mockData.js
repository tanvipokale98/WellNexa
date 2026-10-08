export const trendData = [
  { day: 'Mon', score: 42 }, { day: 'Tue', score: 55 }, { day: 'Wed', score: 48 },
  { day: 'Thu', score: 67 }, { day: 'Fri', score: 61 }, { day: 'Sat', score: 72 }, { day: 'Sun', score: 76 },
]

export const initialAssessment = {
  id: 'wellnexa-latest', completedAt: 'Today, 2:35 PM', shortDate: 'Oct 8',
  stressScore: 76, stressLevel: 'High', primaryEmotion: 'Fear', secondaryEmotion: 'Sadness',
  emotions: [{ name: 'Fear', value: 65 }, { name: 'Sadness', value: 22 }, { name: 'Neutral', value: 8 }, { name: 'Other', value: 5 }],
  face: { emotions: [{ name: 'Fear', value: 42 }, { name: 'Sadness', value: 35 }, { name: 'Neutral', value: 15 }, { name: 'Other', value: 8 }] },
  voice: { indicators: ['Elevated arousal', 'Moderate tension', 'Reduced vocal variability'] },
  text: { indicators: ['Anxiety', 'Negative sentiment', 'High urgency'] },
  context: { userType: 'Student', situation: 'Exam', workload: 8, sleepQuality: 'Average' },
  contributions: [
    { name: 'Reported workload', amount: 92, level: 'High influence' }, { name: 'Text indicators', amount: 77, level: 'Significant influence' },
    { name: 'Voice characteristics', amount: 63, level: 'Moderate influence' }, { name: 'Facial indicators', amount: 49, level: 'Moderate influence' },
  ],
}

export const historySeed = [
  initialAssessment,
  { id: 'oct-7', completedAt: 'Oct 7, 6:20 PM', shortDate: 'Oct 7', stressScore: 72, stressLevel: 'High', primaryEmotion: 'Anxiety', secondaryEmotion: 'Tension' },
  { id: 'oct-6', completedAt: 'Oct 6, 8:40 AM', shortDate: 'Oct 6', stressScore: 61, stressLevel: 'Moderate', primaryEmotion: 'Sadness', secondaryEmotion: 'Neutral' },
  { id: 'oct-5', completedAt: 'Oct 5, 5:10 PM', shortDate: 'Oct 5', stressScore: 55, stressLevel: 'Moderate', primaryEmotion: 'Neutral', secondaryEmotion: 'Calm' },
  { id: 'oct-4', completedAt: 'Oct 4, 7:15 PM', shortDate: 'Oct 4', stressScore: 48, stressLevel: 'Moderate', primaryEmotion: 'Calm', secondaryEmotion: 'Neutral' },
]

export const defaultReflection = "I have an exam tomorrow and I still have a lot of preparation left. I am worried that I won't be able to finish everything."

export const recommendations = [
  { id: 'breathing', title: '3-Minute Breathing', body: 'A short breathing exercise to help you reset.', action: 'Try it', accent: 'indigo' },
  { id: 'tasks', title: 'Break Your Tasks Down', body: 'Divide your remaining preparation into smaller goals.', action: 'View suggestion', accent: 'violet' },
  { id: 'break', title: 'Take a Short Break', body: 'Step away from your current task for 5–10 minutes.', action: 'Mark as done', accent: 'amber' },
  { id: 'prioritize', title: 'Prioritize Key Topics', body: 'Start with the topics that matter most for tomorrow.', action: 'Explore plan', accent: 'blue' },
]
