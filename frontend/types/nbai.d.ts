// Type stub for @nbai/nbmap-gl (NextBillion.ai SDK - requires API key)
// This component is legacy; use nextbillion-scalable-map.tsx instead
declare module '@nbai/nbmap-gl' {
  export const maps: {
    NavigationControl: new () => unknown
    ScaleControl: new () => unknown
    FullscreenControl: new () => unknown
    Marker: new (options: { element: HTMLElement; coordinates: [number, number] }) => { addTo: (map: NBMap) => void }
  }
  export function setApiKey(key: string): void
  export class NBMap {
    constructor(options: {
      container: HTMLElement
      style: string
      center: { lat: number; lng: number }
      zoom: number
    })
    addControl(control: unknown): void
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    on(event: string, handler: (e: any) => void): void
    addSource(id: string, source: unknown): void
    addLayer(layer: unknown): void
    remove(): void
  }
  export default { setApiKey, maps }
}
