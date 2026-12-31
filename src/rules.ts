import type { SimulationServices } from './services'
import { createAcademy } from './academy.ts'
import { createAdmission } from './admission.ts'
import { createAIAccount } from './ai-account.ts'
import { createAirwave } from './airwave.ts'
import { createAnswers } from './answers.ts'
import { createAskDesk } from './assistant.ts'
import { createBath } from './bath.ts'
import { createBench } from './bench.ts'
import { createBenefits } from './benefits.ts'
import { createBlocks } from './blocks.ts'
import { createCabinAir } from './cabin-air.ts'
import { createCamp } from './camp.ts'
import { CatStories } from './cat-stories.ts'
import { createCharging } from './charging.ts'
import { createCheckout } from './checkout.ts'
import { Shangnanze } from './city.ts'
import { createClimate } from './climate.ts'
import { createClinic } from './clinic.ts'
import { createCoda } from './coda.ts'
import { createCommute } from './commute.ts'
import { createComplications } from './complications.ts'
import { createConditioning } from './conditioning.ts'
import { createDispatch } from './dispatch.ts'
import { createDisruption } from './disruption.ts'
import { districtTrades } from './district-trades.ts'
import { Districts } from './districts.ts'
import { createDock } from './dock.ts'
import { createDriving } from './driving.ts'
import { createEnergy } from './energy.ts'
import { createExposure } from './exposure.ts'
import { createExpressions } from './expressions.ts'
import { createFabrics } from './fabrics.ts'
import { label } from './food-labels.ts'
import { createForecourt } from './forecourt.ts'
import { createFrost } from './frost.ts'
import { createGalley } from './galley.ts'
import { createGarage } from './garage.ts'
import { createGrocer } from './grocer.ts'
import { createHabits } from './habits.ts'
import { createHaven } from './haven.ts'
import { createHawker } from './hawker.ts'
import { createHike } from './hike.ts'
import { createHousePower } from './house-power.ts'
import { Hydration } from './hydration.ts'
import { createIncidents } from './incidents.ts'
import { createIngredients } from './ingredients.ts'
import { createInn } from './inn.ts'
import { createInsight } from './insight.ts'
import { createJourney } from './journey.ts'
import { createKitchen } from './kitchen.ts'
import { createLaundry } from './laundry.ts'
import { createLedger } from './ledger.ts'
import { createLibrary } from './library.ts'
import { createLinqin } from './linqin.ts'
import { createLocalHeat } from './local-heat.ts'
import { createLottery } from './lottery.ts'
import { createMarket } from './market.ts'
import { htmlText } from './markup.ts'
import { createMetabolism } from './metabolism.ts'
import { createMixology } from './mixology.ts'
import { createMobile } from './mobile.ts'
import { createMoisture } from './moisture.ts'
import { createMotorpool } from './motorpool.ts'
import { createMotors } from './motors.ts'
import { createNightmail } from './nightmail.ts'
import { createOutfit } from './outfit.ts'
import { createOutpatient } from './outpatient.ts'
import { createPalate } from './palate.ts'
import { createPantry } from './pantry.ts'
import { createParking } from './parking-rules.ts'
import { createFaces } from './people.ts'
import { createPhysiology } from './physiology.ts'
import { createPickup } from './pickup.ts'
import { createPlaces } from './places.ts'
import { createPlatform } from './platform.ts'
import { createPost } from './post.ts'
import { createPowerBay } from './power-bay.ts'
import { createPower } from './power.ts'
import { createPressures } from './pressures.ts'
import { createProduce } from './produce.ts'
import { createProjection } from './projection.ts'
import { createProvisions } from './provisions.ts'
import { createPurse } from './purse.ts'
import { createRepose } from './repose.ts'
import { createResale } from './resale.ts'
import { Echoes } from './residents/echoes.ts'
import { createRetail } from './retail.ts'
import { createRetrofit } from './retrofit.ts'
import { createRhinitis } from './rhinitis.ts'
import { createVenues, createCargo, pickupLink, moistureView, retrofitLink } from './rule-views.ts'
import { createSalvage } from './salvage.ts'
import { Sections } from './sections.ts'
import { WorldSeed } from './seeds.ts'
import { createSlot } from './slot.ts'
import { createSolvency } from './solvency.ts'
import { createSources } from './sources.ts'
import { createStalls } from './stalls.ts'
import { Stories } from './stories.ts'
import { createStove } from './stove.ts'
import { createStreetCat } from './street-cat.ts'
import { createStreetside } from './streetside.ts'
import { createStudy } from './study.ts'
import { createSupply } from './supply.ts'
import { createTasks } from './tasks.ts'
import { createTeller } from './teller.ts'
import { TestTrack } from './test-track.ts'
import { Thermal } from './thermal.ts'
import { createTrades } from './trades.ts'
import { createTransit } from './transit.ts'
import { createVendor } from './vendor.ts'
import { createWaterpost } from './waterpost.ts'
import { createWinter } from './winter.ts'
import { createWorkload } from './workload.ts'
import { createWorkdesk } from './workdesk.ts'
import { createWorkshop } from './workshop.ts'
import { createWorld } from './world.ts'
import type { WorldState as State } from './state'
import type { FilmApi } from './film'
import type { ForecourtRoomApi } from './forecourt-room'
import type { PowerBayRoomApi } from './power-bay-room'

type RoadViews = Pick<
  Parameters<typeof createJourney>[0],
  'AtlasArt' | 'Atlas' | 'RoadArt' | 'TransitRoom' | 'Cockpit' | 'Curb'
>
export type RuleViews = RoadViews & {
  Icon: (name: string) => string
  Film: FilmApi
  Logbook: NonNullable<Parameters<typeof createParking>[0]['Logbook']>
  Aisle: NonNullable<Parameters<typeof createAskDesk>[0]['Aisle']>
  ForecourtRoom: Pick<ForecourtRoomApi, 'entrance'>
  PowerBayRoom: Pick<PowerBayRoomApi, 'view'>
}
export class Simulation {
  readonly views: Partial<RuleViews> = {}
  screen<Key extends keyof RuleViews>(key: Key) {
    const screen = this.views[key]
    if (!screen) throw new Error('未挂载场景 ' + key)
    return screen
  }
  get AtlasArt() {
    return this.screen('AtlasArt')
  }
  get Atlas() {
    return this.screen('Atlas')
  }
  get RoadArt() {
    return this.screen('RoadArt')
  }
  get TransitRoom() {
    return this.screen('TransitRoom')
  }
  get Cockpit() {
    return this.screen('Cockpit')
  }
  get Curb() {
    return this.screen('Curb')
  }
  get Logbook() {
    return this.views.Logbook
  }
  get Aisle() {
    return this.views.Aisle
  }
  get M() {
    return this.Motorpool
  }
  get stream() {
    return this.WorldSeed.stream
  }
  get seedAt() {
    return this.WorldSeed.at
  }
  readonly network = (storm = false) => Shangnanze.network(this.W.zones, storm)
  readonly itinerary = Shangnanze.itinerary
  readonly escape = htmlText
  readonly hand = (s: State) => this.Frost.hand(s)
  readonly weather = (s: State) => this.W.weather(s)
  readonly zoneCount = () => this.W.zones.length
  readonly zone = (z: number) => this.W.zones[z][0]
  readonly street = this.zone
  readonly meter = (s: State) => this.Energy.status(s)
  readonly htmlText = htmlText
  readonly WorldSeed = WorldSeed
  readonly Districts = Districts
  readonly Frost: SimulationServices['Frost'] = createFrost(this)
  readonly Driving: SimulationServices['Driving'] = createDriving(this)
  readonly Journey: SimulationServices['Journey'] = createJourney(this)
  readonly Supply: SimulationServices['Supply'] = createSupply(this)
  readonly Ingredients: ReturnType<typeof createIngredients> = createIngredients(this)
  readonly Palate: ReturnType<typeof createPalate> = createPalate(this)
  readonly Hydration = Hydration
  readonly Waterpost: SimulationServices['Waterpost'] = createWaterpost(this)
  readonly Conditioning: SimulationServices['Conditioning'] = createConditioning({
    seedAt: (...args) => this.W.seedAt(...args),
    active: (...args) => this.Clinic.active(...args),
    treat: (s, api) => this.Complications?.treat(s, api),
  })
  readonly Metabolism: SimulationServices['Metabolism'] = createMetabolism(this)
  readonly Habits: SimulationServices['Habits'] = connectHabits(this)
  readonly Mixology: ReturnType<typeof createMixology> = createMixology(this)
  readonly Workshop: ReturnType<typeof createWorkshop> = createWorkshop(this)
  readonly Galley: ReturnType<typeof createGalley> = createGalley(this)
  readonly Laundry: ReturnType<typeof createLaundry> = createLaundry(this)
  readonly Dock: SimulationServices['Dock'] = createDock({
    stream: (seed, channel, id, to) => WorldSeed.stream(seed, channel, id, to),
    vehicle: (s) => this.Garage.model(s),
    plate: (s) => this.Motorpool.current(s),
    weather: (s, at, zone) => this.W.weather(s, at, zone),
    zone: (index) => this.W.zones[index][0],
    bedName: (bed) => this.W.beds[bed],
    delay: (s) => this.W.delay(s, 'move'),
    drawerDelay: (minutes) => Stories.drawer.some((story) => story[2] === minutes),
    lift: (s) => this.Physiology.lift(s, 1),
    water: (s, api) => this.Exposure.act(s, 'care', 'water', null, api),
    retire: (s, note) => this.Bench.retire(s, note),
  })
  readonly Airwave: ReturnType<typeof createAirwave> = createAirwave(this)
  readonly Camp: SimulationServices['Camp'] = createCamp(this)
  readonly Haven: SimulationServices['Haven'] = createHaven(this)
  readonly Inn: SimulationServices['Inn'] = createInn(this)
  readonly Bath: ReturnType<typeof createBath> = createBath(this)
  readonly Forecourt: SimulationServices['Forecourt'] = createForecourt(this)
  readonly TestTrack = TestTrack
  readonly Motors: ReturnType<typeof createMotors> = createMotors(this)
  readonly PowerBay: ReturnType<typeof connectPowerBay> = connectPowerBay(this)
  readonly Transit: SimulationServices['Transit'] = createTransit(this)
  readonly Pickup = Object.freeze({
    ...createPickup(this),
    link: (s: State, ui: Parameters<typeof pickupLink>[2]): string => pickupLink(this, s, ui),
  })
  readonly Retail: SimulationServices['Retail'] = createRetail(this)
  readonly Produce: ReturnType<typeof createProduce> = createProduce(this)
  readonly Stove: ReturnType<typeof createStove> = createStove(this)
  readonly Hawker: SimulationServices['Hawker'] = createHawker(this)
  readonly Mobile: SimulationServices['Mobile'] = createMobile(this)
  readonly Teller: SimulationServices['Teller'] = createTeller(this)
  readonly Outpatient: ReturnType<typeof createOutpatient> = createOutpatient(this)
  readonly Salvage: ReturnType<typeof createSalvage> = createSalvage(this)
  readonly Lottery: ReturnType<typeof createLottery> = createLottery(this)
  readonly Hike: ReturnType<typeof createHike> = createHike(this)
  readonly Study: SimulationServices['Study'] = connectStudy(this)
  readonly Post: ReturnType<typeof createPost> = createPost(this)
  readonly Venues = createVenues(this)
  readonly Clinic: SimulationServices['Clinic'] = createClinic(this)
  readonly Disruption: SimulationServices['Disruption'] = createDisruption(this)
  readonly HousePower: ReturnType<typeof createHousePower> = createHousePower({
    windows: (s) => this.Winter.windows(s),
    grid: (s, z, d) => this.Disruption.grid(s, z, d),
    freight: (s, z, d) => this.Disruption.freight(s, z, d),
    links: (z) => this.Disruption.links(z),
    roads: (z) => Shangnanze.network(this.W.zones, false)[z],
    roadMinutes: (s, z) => this.W.road(s, s.loc, z).min,
    stationDelay: (s, z) => this.Ledger.network(s, z).delay,
    zoneName: (z) => this.W.zones[z]?.[0],
    seedAt: (seed, index, name) => this.W.seedAt(seed, index, name),
    low: (s, day) => this.W.forecast(s, day).low,
    model: (s) => this.Garage.model(s),
    owned: (s) => this.Garage.owned(s),
    reset: (s) => this.CabinAir.reset(s),
    post: (...args) => this.Ledger.post(...args),
  })
  readonly Retrofit = Object.freeze({
    ...connectRetrofit(this),
    link: (s: State, ui: Parameters<typeof retrofitLink>[2]): string => retrofitLink(this, s, ui),
    view: (s: State) => this.screen('PowerBayRoom').view(s)[1],
  })
  readonly AIAccount: SimulationServices['AIAccount'] = createAIAccount(this)
  readonly Sections = Sections
  readonly Outfit: SimulationServices['Outfit'] = createOutfit(this)
  readonly Platform: SimulationServices['Platform'] = createPlatform(this)
  readonly Expressions: SimulationServices['Expressions'] = createExpressions(this)
  readonly Resale: SimulationServices['Resale'] = createResale(this)
  readonly Vendor: SimulationServices['Vendor'] = createVendor(this)
  readonly Rhinitis: SimulationServices['Rhinitis'] = createRhinitis({
    seedAt: (...args) => this.W.seedAt(...args),
    weather: (s) => this.W.weather(s),
    read: (s, id) => this.Library.has(s, id),
    indoors: (s) => this.Venues.active(s),
    site: (s, z) => this.Clinic.site(s, z),
    sites: (s) => this.Clinic.sites(s),
    visit: (s, k, api) => this.Outpatient.open(s, k, api),
    reason: (s) => this.Benefits.reason(s),
    photo: (...args) => this.Expressions.photo(...args),
    zone: (z) => this.W.zones[z][0],
    icon: (id) => this.screen('Icon')(id),
  })
  readonly Kitchen: SimulationServices['Kitchen'] = createKitchen(this)
  readonly Motorpool: ReturnType<typeof createMotorpool> = createMotorpool(this)
  readonly Benefits: SimulationServices['Benefits'] = createBenefits(this)
  readonly Places: SimulationServices['Places'] = createPlaces(this)
  readonly CatStories = CatStories
  readonly StreetCat: SimulationServices['StreetCat'] = createStreetCat(this)
  readonly Answers: ReturnType<typeof createAnswers> = createAnswers(this)
  readonly Energy: SimulationServices['Energy'] = connectEnergy(this)
  readonly AskDesk: SimulationServices['AskDesk'] = createAskDesk(this)
  readonly Complications: SimulationServices['Complications'] = createComplications(this)
  readonly Solvency: SimulationServices['Solvency'] = createSolvency(this)
  readonly Coda: ReturnType<typeof createCoda> = createCoda(this)
  readonly FoodLabels = Object.freeze({ label })
  readonly Repose: SimulationServices['Repose'] = createRepose(this)
  readonly CabinAir: SimulationServices['CabinAir'] = connectCabinAir(this)
  readonly LocalHeat: SimulationServices['LocalHeat'] = createLocalHeat(this)
  readonly Commute: SimulationServices['Commute'] = createCommute(this)
  readonly Provisions: SimulationServices['Provisions'] = createProvisions(this)
  readonly Grocer: SimulationServices['Grocer'] = createGrocer(this)
  readonly Pantry: SimulationServices['Pantry'] = createPantry(this)
  readonly Parking: SimulationServices['Parking'] = createParking(this)
  readonly Garage: SimulationServices['Garage'] = createGarage(this)
  readonly Cargo = createCargo(this)
  readonly Power: SimulationServices['Power'] = connectPower(this)
  readonly Charging: SimulationServices['Charging'] = createCharging(this)
  readonly Ledger: SimulationServices['Ledger'] = createLedger({ grid: (s, z) => this.Disruption?.grid?.(s, z) })
  readonly Purse: SimulationServices['Purse'] = createPurse(this)
  readonly Incidents: ReturnType<typeof createIncidents> = createIncidents((z) => this.Trades.all[z].load)
  readonly Shangnanze = Shangnanze
  readonly Stories = Stories
  readonly Thermal = Thermal
  readonly Admission: SimulationServices['Admission'] = createAdmission(this)
  readonly Blocks: SimulationServices['Blocks'] = connectBlocks(this)
  readonly DistrictTrades = districtTrades
  readonly Echoes = Echoes
  readonly Faces: SimulationServices['Faces'] = createFaces({
    streets: Shangnanze.streets,
    zoneName: (z) => this.W.zones[z][0],
    door: (s, p) => this.Blocks.door(s, p),
    gift: (s) => this.Pantry.add(s, 1, 'gift'),
  })

  readonly Pressures: SimulationServices['Pressures'] = createPressures((s) => this.W.instrument(s, 'info'))
  readonly Checkout: SimulationServices['Checkout'] = createCheckout(this)
  readonly Workload: SimulationServices['Workload'] = createWorkload({
    strain: (s) => this.Metabolism?.strain?.(s) ?? 0,
    effects: (s) => this.Outfit?.effects(s),
  })
  readonly Dispatch: SimulationServices['Dispatch'] = createDispatch(this)
  readonly Winter: SimulationServices['Winter'] = createWinter(this)
  readonly Trades: SimulationServices['Trades'] = createTrades(this)
  readonly Academy: SimulationServices['Academy'] = createAcademy(this)
  readonly Climate: SimulationServices['Climate'] = createClimate({
    weather: (s, t, z) => this.W.weather(s, t, z),
    outlook: (s, tier) => this.W.outlook(s, tier),
    publicSpell: (s) => this.Winter.publicSpell(s),
  })
  readonly Fabrics: SimulationServices['Fabrics'] = createFabrics({
    shopKeys: (s) => this.W.shopKeys(s),
    shop: (s, id) => this.Supply.shop(s, id),
    zoneName: (zone) => this.W.zones[zone][0],
    meter: (s) => this.Moisture.meter(s),
  })
  readonly Moisture = {
    ...connectMoisture(this),
    view: (s: State, ui: Parameters<typeof moistureView>[2]): string => moistureView(this, s, ui),
  }
  readonly Physiology: SimulationServices['Physiology'] = createPhysiology(this)
  readonly Exposure: SimulationServices['Exposure'] = createExposure(this)
  readonly Tasks: ReturnType<typeof createTasks> = createTasks(this)
  readonly Bench: SimulationServices['Bench'] = createBench(this)
  readonly Market: SimulationServices['Market'] = createMarket(this)
  readonly Sources: ReturnType<typeof createSources> = createSources({
    weather: (s) => this.W.weather(s),
    tired: (s) => this.Physiology.tired(s),
    canCharge: (s) => this.Moisture.canCharge(s),
    seedAt: (...args) => this.W.seedAt(...args),
  })

  readonly Library: SimulationServices['Library'] = createLibrary(
    {
      here: (s, z) => this.Blocks.here(s, z),
      plan: (s, z, floor) => this.Blocks.plan(s, z, floor),
      draft: (s, id) => this.Study.draft(s, id),
      margin: (s, id, row) => this.Study.margin(s, id, row),
    },
    this.Sources
  )

  readonly Projection: SimulationServices['Projection'] = createProjection(this)
  readonly Streetside: SimulationServices['Streetside'] = createStreetside(this)
  readonly Linqin: SimulationServices['Linqin'] = createLinqin(this)
  readonly Nightmail: SimulationServices['Nightmail'] = createNightmail(this)
  readonly Insight: SimulationServices['Insight'] = createInsight(this)
  readonly Stalls: SimulationServices['Stalls'] = createStalls(this)
  readonly Workdesk: ReturnType<typeof createWorkdesk> = createWorkdesk(this)
  readonly W: ReturnType<typeof createWorld> = createWorld(this)
  readonly Slot: ReturnType<typeof createSlot> = createSlot(this)
}

function connectHabits(game: Simulation) {
  return createHabits({
    stream: (...args) => WorldSeed.stream(...args),
    get maxDose() {
      return game.Metabolism.maxDose
    },
    order: (s, v, api) => game.Mixology.order(s, v, api),
  })
}

function connectPowerBay(game: Simulation) {
  return createPowerBay({
    model: (s) => game.Garage.model(s),
    stream: (...args) => WorldSeed.stream(...args),
    delay: (s) => game.Ledger.network(s).delay,
    get power() {
      return game.HousePower
    },
    get retrofit() {
      return game.Retrofit
    },
    get air() {
      return game.CabinAir
    },
    get energy() {
      return game.Energy
    },
  })
}

function connectStudy(game: Simulation) {
  return createStudy({
    get Blocks() {
      return game.Blocks
    },
    get Library() {
      return game.Library
    },
    visitPlan: (s, z, site) => game.W.visitPlan(s, z, site),
    zoneName: (z) => game.W.zones[z][0],
  })
}

function connectRetrofit(game: Simulation) {
  return createRetrofit({
    power: game.HousePower,
    model: (s) => game.Garage.model(s),
    temperature: (s) => game.W.weather(s).temp,
    network: (s) => game.Ledger.network(s),
    get air() {
      return game.CabinAir
    },
    get moisture() {
      return game.Moisture
    },
  })
}

function connectEnergy(game: Simulation) {
  return createEnergy({
    get W() {
      return game.W
    },
    get Disruption() {
      return game.Disruption
    },
    get Motorpool() {
      return game.Motorpool
    },
    get Garage() {
      return game.Garage
    },
    get CabinAir() {
      return game.CabinAir
    },
    get Frost() {
      return game.Frost
    },
    get Metabolism() {
      return game.Metabolism
    },
    get Forecourt() {
      return game.Forecourt
    },
    get PowerBay() {
      return game.PowerBay
    },
    moveIssue: (s) => game.Metabolism?.moveIssue(s),
    view(s, ui) {
      return game.screen('ForecourtRoom').entrance(s, ui)
    },
  })
}

function connectCabinAir(game: Simulation) {
  return createCabinAir({
    get world() {
      return game.W
    },
    get moisture() {
      return game.Moisture
    },
    loading: (s, zone, at) => game.Parking.loading(s, zone, at),
    grid: (s, zone, day) => game.Disruption.grid(s, zone, day),
    notes: (s) => game.Purse.notes(s),
    chargeable: (s) => game.Purse.chargeable(s),
    retrofitTick: (s) => game.Retrofit.tick(s),
    relocate: (s) => game.Energy.relocation(s),
    reposition: (s, trip) => game.Energy.reposition(s, trip),
    start: (s, api) => game.PowerBay.start(s, 'fan', api, 'air'),
  })
}

function connectPower(game: Simulation) {
  return createPower({
    get moisture() {
      return game.Moisture
    },
    live: (s, seconds) => game.Charging.live(s, seconds),
    outside: (s) => game.W.temperature(s),
  })
}

function connectBlocks(game: Simulation) {
  return createBlocks({
    storm: (s) => game.W.forecast(s).storm,
    connected: (s) => game.Charging.connected(s),
    canCharge: (s) => game.Moisture.canCharge(s),
    transfer: (...args) => game.Power.transfer(...args),
    get Benefits() {
      return game.Benefits
    },
    get Admission() {
      return game.Admission
    },
  })
}

function connectMoisture(game: Simulation) {
  return createMoisture({
    get air() {
      return game.CabinAir
    },
    get fabrics() {
      return game.Fabrics
    },
    effects: (s) => game.Outfit?.effects(s),
    packed: (s) => !!game.Provisions?.packed(s, 'd05'),
    disconnect: (s) => game.Charging.disconnect(s),
    weather: (s) => game.W.weather(s),
  })
}
