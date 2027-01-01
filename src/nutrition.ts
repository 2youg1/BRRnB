export const pack = (
  groups: number,
  carbs: number,
  protein: number,
  fat: number,
  fiber: number,
  vitamin: number,
  salt: number,
  speed = 0.76,
  drink = 0,
  water = 0,
  alcohol = 0,
  freeSugar = 0,
  saturatedFat = 0,
  potassium = 0,
  iron = 0,
  heme = 0
) =>
  Object.freeze({
    groups,
    carbs,
    protein,
    fat,
    fiber,
    vitamin,
    salt,
    speed,
    drink,
    water,
    freeSugar,
    saturatedFat,
    potassium,
    iron,
    heme,
    kcal: Math.round(carbs * 4 + protein * 4 + fat * 9 + fiber * 2 + alcohol * 7),
  })

export type Nutrients = ReturnType<typeof pack>
