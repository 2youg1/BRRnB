export const titles = ['港口', '车站', '全城', '工位', '空厢', '过夜', '朝外', '枕边', '车尾']
export const frames = [
  ...['title-port', 'title-empty', 'city', 'office'].map((name) => '../../game/art/' + name + '.png'),
  ...['empty-bay', 'cabin-midnight', 'open-door', 'from-bed', 'ajar-van'].map(
    (name) => './stills/' + name + '.png'
  ),
]
