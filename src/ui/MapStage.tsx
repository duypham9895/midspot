import type { RoadRouteItem, RoadRouteVehicle } from '../adapters/workerClient';
import { MIDSPOT_TEST_IDS as ids, type MidspotViewState, type VenueCandidate } from '../contracts/midspot';
import { GoogleMap } from './GoogleMap';
import { VietmapMap } from './VietmapMap';

interface MapStageProps {
  state: MidspotViewState;
  embedUrl: string;
  useGoogleMap: boolean;
  useVietmap: boolean;
  routeVenue?: VenueCandidate;
  keepGoogleMap: boolean;
  roadRoutes?: readonly RoadRouteItem[];
  roadRoutesLoading?: boolean;
  roadRoutesError?: boolean;
  vehicle?: RoadRouteVehicle;
  activeOriginId?: string | null;
  onSelectOrigin?: (id: string | null) => void;
  onGoogleFailure: () => void;
  onVietmapFailure: () => void;
  onSelectVenue: (id: string) => void;
}

export function MapStage({
  state, embedUrl, useGoogleMap, useVietmap, routeVenue, keepGoogleMap,
  roadRoutes, roadRoutesLoading, roadRoutesError, vehicle, activeOriginId, onSelectOrigin,
  onGoogleFailure, onVietmapFailure, onSelectVenue,
}: MapStageProps) {
  return (
    <section id="midspot-map-canvas" className="map-stage" aria-label="Bản đồ điểm hẹn" data-testid={ids.mapCanvas}>
      {keepGoogleMap && (
        <div className="google-map-host" hidden={!useGoogleMap}>
          <GoogleMap state={state} onFailure={onGoogleFailure} onSelectVenue={onSelectVenue} />
        </div>
      )}
      {useVietmap && (
        <VietmapMap
          state={state}
          routeVenue={routeVenue}
          roadRoutes={roadRoutes}
          roadRoutesLoading={roadRoutesLoading}
          roadRoutesError={roadRoutesError}
          vehicle={vehicle}
          activeOriginId={activeOriginId}
          onSelectOrigin={onSelectOrigin}
          onFailure={onVietmapFailure}
          onSelectVenue={onSelectVenue}
        />
      )}
      {!useVietmap && !useGoogleMap && (
        <iframe title="Google Maps Embed" src={embedUrl} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      )}
    </section>
  );
}
