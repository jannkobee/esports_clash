import type { LiveSurface } from './fpsLiveGraphics.ts';
import {LIVE_WINDOW_FURNITURE} from './fpsMidWindowInterior.ts';

export interface VillageAsset { purpose:string; kind:'house'|'shop'|'civic'|'clock'|'wall'|'pier'|'counter'|'timber'|'bench'|'fountain'|'gallery'|'tree'|'bin'; color:string; surface:LiveSurface }
const asset=(purpose:string,kind:VillageAsset['kind'],color:string,surface:LiveSurface='plaster'):VillageAsset=>({purpose,kind,color,surface});
/** Stable collision IDs retain compatibility; every rendered volume has a village purpose. */
export const VILLAGE_ASSETS:Record<string,VillageAsset>={
  'west-wall':asset('Residential garden boundary','wall','#b9ad92','stone'),
  'east-wall':asset('Residential garden boundary','wall','#c6b99d','stone'),
  'north-wall':asset('Civic courtyard boundary','wall','#c6b99d','stone'),
  'south-wall':asset('Village arrival gate boundary','wall','#b9ad92','stone'),
  'arrival-mid-house':asset('Weavers house at the foot of the terrace','house','#cf9b73'),
  'arrival-exchange-hall':asset('Merchants exchange in the southern Mid approach','civic','#c9a183'),
  'arrival-delivery-house':asset('Flour merchant house splitting the bakery approach','house','#c99b76'),
  'arrival-mid-house-wing':asset('Weavers workshop wing','shop','#d7b78f'),
  'arrival-market-inn':asset('Market lane inn frontage','shop','#ce9c79'),
  'arrival-east-residence':asset('Market-side arrival residence','house','#c98f73'),
  'civic-waterfront-house':asset('Quayside house beside the garden bridge','house','#cfb092'),
  'civic-west-terrace':asset('West civic street facade','house','#c7a182'),
  'civic-northwest-house':asset('Northwest civic residence','house','#ceae88'),
  'garden-lane-cottage':asset('Carpenter workshop on the garden lane','shop','#c9a783'),
  'market-oven-alley-house':asset('Bakers residence at the bend in Oven Lane','house','#d4b288'),
  'market-oven-alley-crates':asset('Covered flour delivery bins','counter','#8b6c4e','timber'),
  'market-oven-alley-bench':asset('Oven Lane bench','bench','#88704f','timber'),
  'bakery-workbench':asset('Pastry workbench','counter','#896343','timber'),
  'bakery-kiln-sideboard':asset('Bakers proofing sideboard','counter','#957655','timber'),
  'mid-civic-return':asset('Town-hall wing beside Customs','civic','#ccab89'),
  'garden-bank-cottage':asset('Garden gate cottage','house','#d2b690'),
  'civic-annex-upper':asset('Town hall archive wing','civic','#bd9672'),
  'market-east-bakery-annex':asset('Bakery storehouse across the buried canal','shop','#ca987a'),
  'market-south-east-house':asset('Delivery lane residence','house','#c9ae88'),
  'market-northeast-house':asset('North market residence','house','#c7a488'),
  'civic-annex-north':asset('Town hall administration annex','civic','#d4c3a3'),
  'garden-shed':asset('Garden tool shed','shop','#c9b58d','stone'),
  'east-approach-house':asset('Bakery district residence','house','#d6a662'),
  'loading-office':asset('Village inn west wing','house','#d8b47c'),
  'pump-house':asset('Village inn east wing','house','#c47e64'),
  'mid-approach-screen':asset('Arrival information kiosk','shop','#dfd6c2'),
  'mid-west-lower':asset('Pompeian red Pizzeria Rusticanella','shop','#b85242'),
  'mid-west-upper':asset('Saffron-ochre Farmacia and bakery residence','shop','#d8a860'),
  'apartments-south':asset('Weathered whitewashed Albergo corner hotel','house','#e2dac6'),
  'apartments-north':asset('Limestone town-hall administration annex','civic','#d4c3a3'),
  'customs-warehouse-east':asset('Saffron-ochre Formaggi market house','shop','#d6a662'),
  'freight-office-east':asset('Apricot-terracotta market grocers and homes','shop','#cf8d68'),
  'b-logs':asset('Bakery firewood store','timber','#92704c','timber'),
  'b-car':asset('Closed street-market shop kiosk','shop','#d4c8ae'),
  'b-sandbags':asset('Market produce counter','counter','#a17c50','timber'),
  'west-container':asset('Village carpentry workshop','shop','#c99b74'),
  'east-container':asset('Tall Venetian market residences over shops','shop','#c98566'),
  'west-outer-gate':asset('Residential lane boundary','wall','#b9ad92','stone'),
  'east-outer-gate':asset('Market lane boundary','wall','#c6b99d','stone'),
  'west-lane-dogleg':asset('Inn rear service shed','shop','#cfc3aa','stone'),
  'east-lane-dogleg':asset('Residential terrace planted retaining bay','counter','#c8b898','stone'),
  'west-staging-cover':asset('Inn linen and maintenance store','shop','#cfc0a0'),
  'east-staging-cover':asset('Bakery flour store','shop','#cbb38a'),
  'a-generator':asset('Civic records kiosk','civic','#ccc0a4'),
  'a-pit-revetment':asset('Town-hall courtyard bench','bench','#896b47','timber'),
  'a-crates':asset('Municipal stone campanile clock tower','clock','#dfd4bc','stone'),
  'a-screen':asset('Town-hall clerks wing','civic','#d6ccb6'),
  'a-retake-cover':asset('Civic maintenance store','civic','#cfc3a8'),
  'a-loggia-wall':asset('Pale limestone Palazzo Comunale assembly hall','civic','#ded5c0'),
  'b-fountain':asset('Public gathering fountain','fountain','#b8ac91','stone'),
  'b-coffins':asset('Flower seller kiosk','shop','#b9856a'),
  'b-screen':asset('Casa Dolce Vigna plaster residence','house','#dcd3be'),
  'b-dark-wall':asset('Ochre grocer residence','shop','#cfa16b'),
  'b-retake-cover':asset('Fountain pump and market store','shop','#c99672'),
  'mid-backstop':asset('Village square notice kiosk','civic','#d3c6a8'),
  'north-divider':asset('Civic guardhouse','civic','#d0c2a6'),
  'b-apartments-back':asset('Warm terracotta market apartments','house','#d29a78'),
};
export function liveVillageAsset(id:string):VillageAsset {
  // Storm sewer: drawn as plain masonry from its solids (no wall coping, which would stand proud of the street).
  if(/^sewer-(wall|vault)-/.test(id))return asset('Brick storm sewer wall','gallery','#7e7667','clay');
  if(id.startsWith('sewer-'))return asset('Dressed stone of the storm sewer','gallery','#a79a82','stone');
  if(id==='arrival-trattoria-sottoportego')return asset('Covered Trattoria garden passage','gallery','#c58e74','plaster');
  if(id==='arrival-forecourt-planter')return asset('Forecourt stone planter','gallery','#c5b99b','stone');
  if(id==='arrival-forecourt-bench')return asset('Forecourt timber bench','bench','#8d6c49','timber');
  if(id.startsWith('garden-conservatory-'))return asset('Venetian glass conservatory masonry','gallery','#c9ba9c','stone');
  if(/^waterside-(shop-(counter|flower-stand|potting-bench|ceiling|gate-leaf)|sluice-(ceiling|deck)|pergola-|shed-rack-(bench|post))/.test(id))
    return asset('Waterside joinery: pergola, shop fittings and ceilings','gallery','#7b5a3e','timber');
  if(id==='waterside-culvert-deck')return asset('Paved lane over the canal culvert','gallery','#b5a589','paving');
  if(id==='waterside-shed-rack-roof')return asset('Pot rack clay lean-to','gallery','#a96b4c','clay');
  if(/^waterside-(culvert-|sluice-(west-footing|tower))/.test(id))return asset('Canal masonry of the sluice and culvert','gallery','#b4a283','stone');
  if(id.startsWith('waterside-'))return asset('Waterside lime-plastered masonry','gallery','#d3bf9f','plaster');
  if(/^arrival-court-(canopy|post)-/.test(id))return asset('Restaurant timber canopy','gallery','#a27854','timber');
  if(id.startsWith('arrival-court-table-top-'))return asset('Outdoor restaurant table','gallery','#997f60','timber');
  if(id.startsWith('arrival-court-table-stand-'))return asset('Cast metal restaurant table stand','gallery','#625c4c','metal');
  if(id==='arrival-shop-rear-boundary'||id.startsWith('arrival-court-'))return asset('Arrival courtyard stonework','gallery','#b9a485','stone');
  if(id.startsWith('arrival-shop-')||id.startsWith('arrival-restaurant-'))return asset('Street-level shop at T spawn','shop','#d6ad82','plaster');
  if(/^garden-(pergola-(beam|rafter)|gate-counter)/.test(id))return asset('Garden pergola timber and market counter','gallery','#805f40','timber');
  if(id.startsWith('garden-bench-'))return asset('Garden bench attached to the stone planter','bench','#987c52','timber');
  if(id.startsWith('quay-rail-core-'))return asset('Quay iron railing','gallery','#536854','metal');
  if(id.startsWith('mid-customs-booth-'))return asset('Masonry customs booth at the bridge landing','gallery','#b6a484','stone');
  if(id==='market-annex-roof')return asset('Cutaway Customs market wing roof','gallery','#a86c4e','clay');
  if(id.startsWith('market-annex-rail-'))return asset('Uffici veranda ironwork','gallery','#454e46','metal');
  if(/^market-annex-(post|furniture)-/.test(id))return asset('Uffici joinery','gallery','#805338','timber');
  if(/^market-annex-(pier-|deck$|stair-sill$)/.test(id))return asset('Uffici dressed limestone','gallery','#c9b597','stone');
  if(id.startsWith('customs-forecourt-'))return asset('Customs forecourt masonry','gallery','#ba8068','plaster');
  if(id.startsWith('a-arcade-')&&/bench|ledger/.test(id))
    return asset('Market passage timber door and furnishings','gallery','#907252','timber');
  if(id.startsWith('market-annex-'))return asset('Customs market wing masonry','gallery','#ba8068','plaster');
  if(id.startsWith('mid-bridge-'))return asset('Ponte del Forno bridge masonry','gallery','#c6b28e','stone');
  if(id.startsWith('oven-lane-'))return asset('Stone market entrance from Oven Lane','gallery','#c5b394','stone');
  if(id.startsWith('bakery-')&&id.endsWith('-roof'))return asset('Cutaway clay roof','gallery','#b06d50','clay');
  if(id.startsWith('a-crate-'))return asset('Penetrable timber delivery crate','gallery','#9c7d56','timber');
  if(id.startsWith('a-heaven-')&&id.includes('-grille-'))return asset('Forged grille set into the civic gallery','gallery','#596154','metal');
  if(id==='a-heaven-house-upper')return asset('Civic lookout house in lime plaster','gallery','#ccac86','plaster');
  if(id.startsWith('a-heaven-house-')&&!id.startsWith('a-heaven-house-link')&&!id.includes('stair'))return asset('Civic lookout frontage','gallery','#ccac86','plaster');
  if(id.startsWith('a-heaven-'))return asset('Town hall terrace masonry','gallery','#b5a38a','stone');
  if(id==='bakery-workbench'||id==='bakery-kiln-sideboard')return VILLAGE_ASSETS[id];
  if(/^bakery-(mixing-island|sacks-rack|timber-leaf-|firewood-stack|store-bench)/.test(id))return asset('Timber bakery furnishings and doors','counter','#95724f','timber');
  if(id.startsWith('bakery-counter')||id==='bakery-flour-cabinet')return asset('Bakery shop furniture','counter','#92714f','timber');
  if(id.startsWith('bakery-wall-')||id.startsWith('bakery-door-')||id.startsWith('bakery-north-recess'))return asset('Warm plaster over bakery masonry','gallery','#d5c6a5','plaster');
  if(id.startsWith('bakery-'))return asset('Bakery hall and covered canal masonry','gallery','#c5b394','stone');
  if(id.startsWith('terrace-')||id.startsWith('garden-')||id.startsWith('a-arcade-'))return VILLAGE_ASSETS[id]??asset('Village terrace, garden and arcade masonry','gallery','#c5b394','stone');
  const furniture=LIVE_WINDOW_FURNITURE.find(item=>item.id===id);
  if(furniture)return asset(furniture.purpose,furniture.kind,furniture.color,'timber');
  if(id.startsWith('mid-window-')&&id.endsWith('roof'))return asset('CT customs lookout and annex terracotta roof','gallery','#a66b4d','clay');
  if(id==='mid-window-side-passage-floor'||id.startsWith('mid-window-side-stair-')||id.startsWith('mid-window-side-cheek-'))return asset('Civic annex passage and gentle stone access stairs','gallery','#c0ad8d','stone');
  if(id==='mid-window-room-floor'||id.startsWith('mid-window-rear-stair-'))return asset('CT customs lookout floor and grounded access stairs','gallery','#c0ad8d','stone');
  if(id.startsWith('mid-window-stair-cheek-'))return asset('CT customs lookout stair parapet and retaining stone','gallery','#b2a085','stone');
  if(id.startsWith('mid-window-'))return asset('CT customs lookout masonry with a genuine open window','gallery','#ba8068','plaster');
  if(id==='b-canal-house')return asset('Rose plaster canal-side merchant house','house','#c47b6b');
  if(id==='b-market-west-house')return asset('Sunlit yellow-ochre market-lane residence','house','#dbb065');
  if(id==='b-sottoportego')return asset('Low covered market entrance between admitted houses','gallery','#c6b99d','stone');
  if(id.startsWith('port-customs-'))return asset('Port customs and harbor-master offices','shop','#d5cab0');
  if(id.startsWith('port-'))return asset('CT customs quay stone harbor edge','wall','#b4aa8d','stone');
  if(id.startsWith('bridge-'))return asset('Compact masonry canal bridge and parapet','wall','#a47d64','stone');
  if(id.startsWith('canal-'))return asset('Urban canal towpath and dressed retaining stone','wall','#959981','stone');
  if(id==='restaurant-teal-awning')return asset('Jade Lantern tiled entrance eave','gallery','#477c72','clay');
  if(id.startsWith('restaurant-outside-table')||id==='restaurant-menu-stand')return asset('Jade Lantern street dining furniture','counter','#806347','timber');
  if(id==='restaurant-roof')return asset('Jade Lantern clay-tile roof','gallery','#a97451','clay');
  if(id==='restaurant-service-counter')return asset('Jade Lantern kitchen service counter','counter','#806347','timber');
  if(id.startsWith('restaurant-table'))return asset('Jade Lantern dining table','counter','#806347','timber');
  if(id.startsWith('restaurant-'))return asset('Jade Lantern structural wall with open exits','wall','#bba283','stone');
  if(id.startsWith('mid-catwalk-rail'))return asset('Raised market crossing guardrail','gallery','#a68c63','timber');
  if(id.startsWith('mid-catwalk-beam'))return asset('Market crossing structural beam','pier','#927653','timber');
  if(id.startsWith('mid-catwalk-pier'))return asset('Market crossing support post','pier','#a68c63','timber');
  if(VILLAGE_ASSETS[id])return VILLAGE_ASSETS[id];
  if(id.startsWith('market-stall-'))return asset('Public market vendor counter','counter','#a9875c','timber');
  if(id.startsWith('market-canopy-'))return asset('Supported striped market canopy','gallery','#c8b284');
  if(id.startsWith('market-post-'))return asset('Market canopy timber support','pier','#8c7651','timber');
  if(id.startsWith('village-tree-'))return asset('Village shade tree','tree','#6b5840','timber');
  if(id.startsWith('village-bin-'))return asset('Municipal street litter bin','bin','#536d65','metal');
  if(id==='market-residential-wing')return asset('Inn-to-market residential terrace','house','#c6aa87');
  if(id.startsWith('market-gallery-'))return asset('Residential promenade parapet','gallery','#cfc1a2','stone');
  if(id.startsWith('south-wall-')||id.startsWith('north-wall-')||id.startsWith('west-wall-')||id.startsWith('east-wall-'))return asset('Open village street entrance','wall','#b9ad92','stone');
  if(id.startsWith('spawn-bench'))return asset('Spawn courtyard storage bench',id.endsWith('-back')?'pier':'bench','#987d55','timber');
  if(/pillar|jamb|column/.test(id))return asset('Structural column or window pier','pier','#cfc1a2','stone');
  if(id.startsWith('b-apartments-'))return asset('Market apartment gallery','gallery','#cfc1a2','stone');
  if(id.startsWith('mid-courtyard-'))return asset('Sealed Venetian residential courtyard masonry','gallery','#c9b89c','stone');
  if(/-patch-\d+/.test(id))return asset('Admitted terrain patch and retaining masonry','wall','#cfc1a2','stone');
  return asset('Admitted live-map terrain masonry','wall','#cfc1a2','stone');
}
