declare module 'leaflet.heat' {
  import { Layer, type LatLngExpression, type LayerOptions } from 'leaflet';

  export class HeatLayer extends Layer {
    constructor(
      points: LatLngExpression[],
      options?: LayerOptions & { radius?: number; blur?: number; maxZoom?: number }
    );
  }
}
