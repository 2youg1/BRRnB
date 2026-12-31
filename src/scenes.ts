import { createAirwaveArt } from './airwave-art.ts'
import { createAirwaveRoom } from './airwave-room.ts'
import { createAisle } from './aisle.ts'
import { createArrival } from './arrival.ts'
import { AtlasArt } from './atlas-art.ts'
import { createAtlas } from './atlas.ts'
import { createAvenue } from './avenue.ts'
import { BarArt } from './bar-art.ts'
import { createBarPixels } from './bar-pixels.ts'
import { createBarRoom } from './bar-room.ts'
import { createBathArt } from './bath-art.ts'
import { createBathRoom } from './bath-room.ts'
import { Brand } from './brand.ts'
import { createCampArt } from './camp-art.ts'
import { createCampCab } from './camp-cab.ts'
import { createCampLife } from './camp-life.ts'
import { CampPixel } from './camp-pixel.ts'
import { createCampRoom } from './camp-room.ts'
import { createCampSteer } from './camp-steer.ts'
import { createCatView } from './cat-view.ts'
import { createCheckupView } from './checkup-view.ts'
import { createCockpit } from './cockpit.ts'
import { createConsoleDeck } from './console-deck.ts'
import { createCurb } from './curb.ts'
import { createDesk } from './desk.ts'
import { createDockArt } from './dock-art.ts'
import { DockCases } from './dock-cases.ts'
import { createDockRoom } from './dock-room.ts'
import { DockYard } from './dock-yard.ts'
import { createDriveArt } from './drive-art.ts'
import { DrivePixels } from './drive-pixels.ts'
import { Eviction } from './eviction.ts'
import { Film } from './film.ts'
import { FilmScene } from './film-scene.ts'
import { createFirstNight } from './first-night.ts'
import { createFolio } from './folio.ts'
import { createForecourtArt } from './forecourt-art.ts'
import { createForecourtControl } from './forecourt-control.ts'
import { ForecourtPixels } from './forecourt-pixels.ts'
import { createForecourtRoom } from './forecourt-room.ts'
import { Foreman } from './foreman.ts'
import { createGalleyArt } from './galley-art.ts'
import { createGalleyRoom } from './galley-room.ts'
import { createGridline } from './gridline.ts'
import { createHandset } from './handset.ts'
import { createHavenArt } from './haven-art.ts'
import { createHavenRoom } from './haven-room.ts'
import { HawkerArt } from './hawker-art.ts'
import { createHawkerRoom } from './hawker-room.ts'
import { createHikeArt } from './hike-art.ts'
import { createHikeRoom } from './hike-room.ts'
import { Icon } from './icons.ts'
import { createInnArt } from './inn-art.ts'
import { createInnRoom } from './inn-room.ts'
import { createKitbag } from './kitbag.ts'
import { LaundryArt } from './laundry-art.ts'
import { createLaundryBench } from './laundry-bench.ts'
import { createLaundryRoom } from './laundry-room.ts'
import { createLogbook } from './logbook.ts'
import { LotteryArt } from './lottery-art.ts'
import { createLotteryRoom } from './lottery-room.ts'
import { createMasthead } from './masthead.ts'
import { createMealChart } from './mealchart.ts'
import { createMobileArt } from './mobile-art.ts'
import { createMobileMotion } from './mobile-motion.ts'
import { createMobileRoom } from './mobile-room.ts'
import { MotorsArt } from './motors-art.ts'
import { createMotorsCab } from './motors-cab.ts'
import { createMotorsRoad } from './motors-road.ts'
import { createMotorsRoom } from './motors-room.ts'
import { createMotorsYard } from './motors-yard.ts'
import { createOutpatientArt } from './outpatient-art.ts'
import { createOutpatientRoom } from './outpatient-room.ts'
import { PickupArt } from './pickup-art.ts'
import { createPickupRoom } from './pickup-room.ts'
import { createPostArt } from './post-art.ts'
import { createPostRoom } from './post-room.ts'
import { createPowerBayArt } from './power-bay-art.ts'
import { createPowerBayBench } from './power-bay-bench-view.ts'
import { createPowerBayRoom } from './power-bay-room.ts'
import { createPowerBayTools } from './power-bay-tools.ts'
import { createProduceArt } from './produce-art.ts'
import { createProduceRoom } from './produce-room.ts'
import { createRadio } from './radio.ts'
import { createRetailArt } from './retail-art.ts'
import { createRetailRoom } from './retail-room.ts'
import { createRibbon } from './ribbon.ts'
import { createRoadArt } from './road-art.ts'
import { Simulation, type RuleViews } from './rules.ts'
import { createSalvageArt } from './salvage-art.ts'
import { createSalvageRoom } from './salvage-room.ts'
import { createStoveArt } from './stove-art.ts'
import { createStoveRoom } from './stove-room.ts'
import { createStudyArt } from './study-art.ts'
import { createStudyRoom } from './study-room.ts'
import { createTellerArt } from './teller-art.ts'
import { createTellerRoom } from './teller-room.ts'
import { createTowerArt } from './tower.ts'
import { createTown } from './town.ts'
import { Tracks } from './tracks.ts'
import { createTransitArt } from './transit-art.ts'
import { createTransitRoom } from './transit-room.ts'
import { createWaterpostArt } from './waterpost-art.ts'
import { createWaterpostRoom } from './waterpost-room.ts'
import { createWorkdesk } from './workdesk.ts'
import { createWorkshopArt } from './workshop-art.ts'
import { createWorkshopBay } from './workshop-bay.ts'
import { createWorkshopRoom } from './workshop-room.ts'
export class Scenes extends Simulation {
  override get views(): RuleViews {
    return this
  }
  get AudioContext() {
    if (typeof AudioContext !== 'undefined') return AudioContext
    if (typeof window === 'undefined') return undefined
    const legacy: Window & { webkitAudioContext?: typeof AudioContext } = window
    return legacy.webkitAudioContext
  }
  readonly Icon = Icon
  readonly Workdesk: ReturnType<typeof createWorkdesk> = createWorkdesk(this)
  readonly Film = Film
  readonly FilmScene = FilmScene
  readonly RoadArt: ReturnType<typeof createRoadArt> = createRoadArt(this)
  readonly Cockpit: ReturnType<typeof createCockpit> = createCockpit(this)
  readonly Curb: ReturnType<typeof createCurb> = createCurb(this)
  readonly CheckupView: ReturnType<typeof createCheckupView> = createCheckupView(this)
  readonly OutpatientArt: ReturnType<typeof createOutpatientArt> = createOutpatientArt(this)
  readonly OutpatientRoom: ReturnType<typeof createOutpatientRoom> = createOutpatientRoom(this)
  readonly Aisle: ReturnType<typeof createAisle> = createAisle(this)
  readonly PickupArt = PickupArt
  readonly PickupRoom: ReturnType<typeof createPickupRoom> = createPickupRoom(this)
  readonly RetailArt: ReturnType<typeof createRetailArt> = createRetailArt(this)
  readonly RetailRoom: ReturnType<typeof createRetailRoom> = createRetailRoom(this)
  readonly ProduceArt: ReturnType<typeof createProduceArt> = createProduceArt(this)
  readonly ProduceRoom: ReturnType<typeof createProduceRoom> = createProduceRoom(this)
  readonly Gridline: ReturnType<typeof createGridline> = createGridline(this)
  readonly MealChart: ReturnType<typeof createMealChart> = createMealChart(this)
  readonly SalvageArt: ReturnType<typeof createSalvageArt> = createSalvageArt(this)
  readonly SalvageRoom: ReturnType<typeof createSalvageRoom> = createSalvageRoom(this)
  readonly StoveArt: ReturnType<typeof createStoveArt> = createStoveArt(this)
  readonly StoveRoom: ReturnType<typeof createStoveRoom> = createStoveRoom(this)
  readonly Foreman = Foreman
  readonly MotorsArt = MotorsArt
  readonly MotorsRoad: ReturnType<typeof createMotorsRoad> = createMotorsRoad(this)
  readonly MotorsCab: ReturnType<typeof createMotorsCab> = createMotorsCab(this)
  readonly MotorsYard: ReturnType<typeof createMotorsYard> = createMotorsYard(this)
  readonly MotorsRoom: ReturnType<typeof createMotorsRoom> = createMotorsRoom(this)
  readonly CatView: ReturnType<typeof createCatView> = createCatView(this)
  readonly Brand = Brand
  readonly Folio: ReturnType<typeof createFolio> = createFolio(this)
  readonly Logbook: ReturnType<typeof createLogbook> = createLogbook(this)
  readonly ForecourtPixels = ForecourtPixels
  readonly ForecourtArt: ReturnType<typeof createForecourtArt> = createForecourtArt(this)
  readonly ForecourtControl: ReturnType<typeof createForecourtControl> = createForecourtControl(this)
  readonly ForecourtRoom: ReturnType<typeof createForecourtRoom> = createForecourtRoom(this)
  readonly Avenue: ReturnType<typeof createAvenue> = createAvenue(this)
  readonly Kitbag: ReturnType<typeof createKitbag> = createKitbag(this)
  readonly CampPixel = CampPixel
  readonly LotteryArt = LotteryArt
  readonly LotteryRoom: ReturnType<typeof createLotteryRoom> = createLotteryRoom(this)
  readonly DrivePixels = DrivePixels
  readonly DriveArt: ReturnType<typeof createDriveArt> = createDriveArt(this)
  readonly CampArt: ReturnType<typeof createCampArt> = createCampArt(this)
  readonly CampCab: ReturnType<typeof createCampCab> = createCampCab(this)
  readonly CampSteer: ReturnType<typeof createCampSteer> = createCampSteer(this)
  readonly CampLife: ReturnType<typeof createCampLife> = createCampLife(this)
  #campRoom?: ReturnType<typeof createCampRoom>
  get CampRoom(): ReturnType<typeof createCampRoom> {
    return (this.#campRoom ??= createCampRoom(this))
  }
  readonly HikeArt: ReturnType<typeof createHikeArt> = createHikeArt(this)
  readonly HikeRoom: ReturnType<typeof createHikeRoom> = createHikeRoom(this)
  readonly TransitArt: ReturnType<typeof createTransitArt> = createTransitArt(this)
  readonly TransitRoom: ReturnType<typeof createTransitRoom> = createTransitRoom(this)
  readonly InnArt: ReturnType<typeof createInnArt> = createInnArt(this)
  readonly InnRoom: ReturnType<typeof createInnRoom> = createInnRoom(this)
  readonly BathArt: ReturnType<typeof createBathArt> = createBathArt(this)
  readonly BathRoom: ReturnType<typeof createBathRoom> = createBathRoom(this)
  readonly BarArt = BarArt
  readonly BarPixels: ReturnType<typeof createBarPixels> = createBarPixels(this)
  readonly BarRoom: ReturnType<typeof createBarRoom> = createBarRoom(this)
  readonly WorkshopArt: ReturnType<typeof createWorkshopArt> = createWorkshopArt(this)
  readonly WorkshopBay: ReturnType<typeof createWorkshopBay> = createWorkshopBay(this)
  readonly WorkshopRoom: ReturnType<typeof createWorkshopRoom> = createWorkshopRoom(this)
  readonly PowerBayArt: ReturnType<typeof createPowerBayArt> = createPowerBayArt(this)
  readonly PowerBayBench: ReturnType<typeof createPowerBayBench> = createPowerBayBench(this)
  readonly PowerBayTools: ReturnType<typeof createPowerBayTools> = createPowerBayTools(this)
  readonly PowerBayRoom: ReturnType<typeof createPowerBayRoom> = createPowerBayRoom(this)
  readonly GalleyArt: ReturnType<typeof createGalleyArt> = createGalleyArt(this)
  readonly GalleyRoom: ReturnType<typeof createGalleyRoom> = createGalleyRoom(this)
  readonly LaundryArt = LaundryArt
  readonly LaundryBench: ReturnType<typeof createLaundryBench> = createLaundryBench(this)
  readonly LaundryRoom: ReturnType<typeof createLaundryRoom> = createLaundryRoom(this)
  readonly DockYard = DockYard
  readonly DockCases = DockCases
  readonly DockArt: ReturnType<typeof createDockArt> = createDockArt(this)
  readonly DockRoom: ReturnType<typeof createDockRoom> = createDockRoom(this)
  readonly ConsoleDeck: ReturnType<typeof createConsoleDeck> = createConsoleDeck(this)
  readonly Masthead: ReturnType<typeof createMasthead> = createMasthead(this)
  readonly PostArt: ReturnType<typeof createPostArt> = createPostArt(this)
  readonly PostRoom: ReturnType<typeof createPostRoom> = createPostRoom(this)
  readonly HavenArt: ReturnType<typeof createHavenArt> = createHavenArt(this)
  readonly HavenRoom: ReturnType<typeof createHavenRoom> = createHavenRoom(this)
  readonly WaterpostArt: ReturnType<typeof createWaterpostArt> = createWaterpostArt(this)
  readonly WaterpostRoom: ReturnType<typeof createWaterpostRoom> = createWaterpostRoom(this)
  readonly TellerArt: ReturnType<typeof createTellerArt> = createTellerArt(this)
  readonly TellerRoom: ReturnType<typeof createTellerRoom> = createTellerRoom(this)
  readonly StudyArt: ReturnType<typeof createStudyArt> = createStudyArt(this)
  readonly StudyRoom: ReturnType<typeof createStudyRoom> = createStudyRoom(this)
  readonly HawkerArt = HawkerArt
  readonly HawkerRoom: ReturnType<typeof createHawkerRoom> = createHawkerRoom(this)
  readonly Ribbon: ReturnType<typeof createRibbon> = createRibbon(this)
  readonly Tracks = Tracks
  #radio?: ReturnType<typeof createRadio>
  get Radio(): ReturnType<typeof createRadio> {
    return (this.#radio ??= createRadio(this))
  }
  readonly AirwaveArt: ReturnType<typeof createAirwaveArt> = createAirwaveArt(this)
  readonly AirwaveRoom: ReturnType<typeof createAirwaveRoom> = createAirwaveRoom(this)
  readonly Eviction = Eviction
  readonly Desk: ReturnType<typeof createDesk> = createDesk(this)
  readonly Arrival: ReturnType<typeof createArrival> = createArrival(this)
  readonly TowerArt: ReturnType<typeof createTowerArt> = createTowerArt(this)
  readonly Town: ReturnType<typeof createTown> = createTown(this)
  readonly MobileArt: ReturnType<typeof createMobileArt> = createMobileArt(this)
  readonly MobileMotion: ReturnType<typeof createMobileMotion> = createMobileMotion(this)
  readonly MobileRoom: ReturnType<typeof createMobileRoom> = createMobileRoom(this)
  readonly Handset: ReturnType<typeof createHandset> = createHandset(this)
  readonly AtlasArt = AtlasArt
  readonly Atlas: ReturnType<typeof createAtlas> = createAtlas(this)
  readonly FirstNight: ReturnType<typeof createFirstNight> = createFirstNight(this)
}
