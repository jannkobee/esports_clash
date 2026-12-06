/**
 * Hexapedia's game-reference sections and their links. Kept free of imports: route parsing reads
 * these on every page, and fpsReference.ts (the entries themselves) reaches the 3D engine.
 */
export const FPS_REFERENCE_SECTIONS = {
  fps:'Tactical FPS', roles:'Player roles', personalities:'Personalities', identityPersonalities:'Personality engine',
  weapons:'Weapons', equipment:'Gear & utility', maps:'Competitive maps', attributes:'Player skills',
  liveSimulation:'Live 3D & AI', rules:'Match rules',
} as const;
export type FpsReferenceSection=keyof typeof FPS_REFERENCE_SECTIONS;
export const isFpsReferenceSection=(value?:string|null):value is FpsReferenceSection=>!!value&&Object.hasOwn(FPS_REFERENCE_SECTIONS,value);
export const fpsReferenceHref=(section:FpsReferenceSection,id?:string)=>`#hexapedia/${section}${id?'/'+encodeURIComponent(id):''}`;
