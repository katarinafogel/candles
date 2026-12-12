import type {
  CandleStage,
  DecorKind,
  DefectReason,
  HolderStage,
  MaterialCategory,
  MoldPurpose,
  PlasterPurpose,
  Unit,
  WickScheme,
} from '../types'

export const moldPurposeLabel: Record<MoldPurpose, string> = {
  holder: 'подсвечник',
  dish: 'тарелка',
  figurine: 'фигурка',
  candle: 'формовая свеча',
  decor: 'декор',
}

/** Group headings on the molds page. */
export const moldPurposePlural: Record<MoldPurpose, string> = {
  holder: 'Подсвечники',
  dish: 'Тарелки',
  figurine: 'Фигурки',
  candle: 'Формовые свечи',
  decor: 'Декор',
}

/** Purposes cast from plaster in a mix. */
export const plasterPurposes: PlasterPurpose[] = ['holder', 'dish', 'figurine']
export const isPlaster = (p: MoldPurpose): p is PlasterPurpose => (plasterPurposes as MoldPurpose[]).includes(p)

export const plasterPurposePlural: Record<PlasterPurpose, string> = moldPurposePlural

export const wickSchemeLabel: Record<WickScheme, string> = {
  double05: 'двойной 0,5 см',
  mixed: '1 см + 0,5 см (полуторный)',
  double1: 'двойной 1 см',
}

export const categoryLabel: Record<MaterialCategory, string> = {
  plaster: 'Гипс',
  plasticizer: 'Пластификатор',
  defoamer: 'Пеногаситель',
  plasterDye: 'Краситель для гипса',
  primer: 'Грунт',
  varnishIn: 'Лак внутренний',
  varnishOut: 'Лак внешний',
  paint: 'Краска для росписи',
  cork: 'Пробка',
  wick: 'Фитиль',
  wax: 'Воск',
  fragrance: 'Отдушка',
  waxDye: 'Краситель для воска',
  decor: 'Декор',
  other: 'Прочее',
}

export const categoryUnit: Record<MaterialCategory, Unit> = {
  plaster: 'g',
  plasticizer: 'g',
  defoamer: 'g',
  plasterDye: 'g',
  primer: 'ml',
  varnishIn: 'ml',
  varnishOut: 'ml',
  paint: 'ml',
  cork: 'pcs',
  wick: 'cm',
  wax: 'g',
  fragrance: 'g',
  waxDye: 'g',
  decor: 'pcs',
  other: 'pcs',
}

export const unitLabel: Record<Unit, string> = { g: 'г', ml: 'мл', pcs: 'шт', cm: 'см' }

export const holderStageLabel: Record<HolderStage, string> = {
  cast: 'Залит',
  drying: 'Сохнет',
  dried: 'Высох',
  priming: 'Грунтовка',
  primingDrying: 'Сохнет грунтовка',
  primed: 'Грунтовка высохла',
  varnishingIn: 'Лак внутри',
  varnishingInDrying: 'Сохнет лак внутри',
  varnishedIn: 'Лак внутри высох',
  painted: 'Покраска',
  varnishingOut: 'Лак снаружи',
  varnishingOutDrying: 'Сохнет лак снаружи',
  varnishedOut: 'Лак снаружи высох',
  hardware: 'Фурнитура',
  dampers: 'Демпферы',
  ready: 'Готов',
  used: 'Использован',
  defect: 'Брак',
}

export const holderStageShort = holderStageLabel
export const holderStageOrder = Object.keys(holderStageLabel) as HolderStage[]

export const candleStageLabel: Record<CandleStage, string> = {
  pending: 'Ждёт фитиля',
  wicked: 'Ждёт заливки',
  curing: 'Залита, дозревает',
  decorated: 'Украшена',
  ready: 'Готова',
  given: 'Подарена / сожжена',
  defect: 'Брак',
}

export const candleNextLabel: Partial<Record<CandleStage, string>> = {
  pending: 'Приклеить фитиль',
  curing: 'Украсить',
  decorated: 'Готова',
  ready: 'Подарить',
}

export const candleStageOrder: CandleStage[] = ['pending', 'wicked', 'curing', 'decorated', 'ready', 'given', 'defect']

export const holderDefectReasons: DefectReason[] = ['pour', 'crack', 'chip', 'other']
export const candleDefectReasons: DefectReason[] = ['pour', 'crack', 'leak', 'noLight', 'tooStrong', 'chip', 'other']

export const defectReasonLabel: Record<DefectReason, string> = {
  pour: 'Дефект заливки',
  crack: 'трещина',
  leak: 'протёк воск',
  noLight: 'не разгорелась',
  tooStrong: 'горит слишком сильно',
  chip: 'скол',
  other: 'другое',
}

export const decorKindLabel: Record<DecorKind, string> = {
  wax: 'восковой',
  stones: 'камешки',
  glitter: 'блёстки',
  dried: 'сухоцветы',
  other: 'другое',
}

export const seasons = ['зима', 'весна', 'лето', 'осень', 'универсальный']
/** Colours a tester can like; the same list is checked by submit_tester in the database. */
export const candleColors = ['белый', 'молочный', 'бежевый', 'розовый', 'красный', 'бордовый', 'оранжевый', 'жёлтый', 'зелёный', 'голубой', 'синий', 'фиолетовый', 'серый', 'чёрный', 'золотой']

export const scentNotes = ['цветочный', 'ягодный/фруктовый', 'древесный', 'пряный', 'сладкий', 'гурманский', 'парфюм', 'озон/свежесть', 'зеленый', 'пудровый']

export const reviewQuestions = {
  scentCold: { label: 'Аромат холодной свечи', options: { none: 'не чувствуется', weak: 'слабый', nice: 'приятный', strong: 'слишком сильный' } },
  scentHot: { label: 'Аромат горящей свечи', options: { none: 'не чувствуется', weak: 'слабый', nice: 'приятный', strong: 'слишком сильный' } },
  burn: { label: 'Как горела?', options: { weak: 'слабо, огонёк маленький', normal: 'нормально', strong: 'сильно, огонь высокий' } },
  wentOut: { label: 'Тухла ли в процессе?', options: { no: 'нет', sometimes: 'иногда', often: 'часто' } },
  soot: { label: 'Коптила?', options: { no: 'нет', little: 'немного', strong: 'сильно' } },
  heat: { label: 'Сильно ли грелся подсвечник?', options: { cool: 'почти не грелся', warm: 'тёплый', hot: 'горячий, страшно трогать' } },
  crack: { label: 'Треснул ли подсвечник?', options: { no: 'нет', crack: 'да' } },
  leak: { label: 'Протекал ли воск?', options: { no: 'нет', yes: 'да, были пятна' } },
  instructionClear: { label: 'Понятна ли инструкция?', options: { yes: 'да', notReally: 'не очень', didntRead: 'не читал(а)' } },
  finished: { label: 'Свеча догорела?', options: { yes: 'да', burning: 'нет' } },
} as const

export type ChoiceQuestion = keyof typeof reviewQuestions
