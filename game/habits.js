;(() => {
  'use strict'
  const { createHabits } = require('../src/habits.ts')
  globalThis.Habits = createHabits({
    stream: (...args) => WorldSeed.stream(...args),
    get maxDose() {
      return Metabolism.maxDose
    },
    order: (s, v, api) => Mixology.order(s, v, api),
  })
})()
