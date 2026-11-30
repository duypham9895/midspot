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
  onGoogleFailure: () => void;
  onVietmapFailure: () => void;
  onSelectVenue: (id: string) => void;
}

export function MapStage({
  state, embedUrl, useGoogleMap, useVietmap, routeVenue, keepGoogleMap, onGoogleFailure, onVietmapFailure, onSelectVenue,
}: MapStageProps) {
  return (
    <section id="midspot-map-canvas" className="map-stage" aria-label="Bản đồ điểm hẹn" data-testid={ids.mapCanvas}>
      {keepGoogleMap && (
        <div className="google-map-host" hidden={!useGoogleMap}>
          <GoogleMap state={state} onFailure={onGoogleFailure} onSelectVenue={onSelectVenue} />
        </div>
      )}
      {useVietmap && <VietmapMap state={state} routeVenue={routeVenue} onFailure={onVietmapFailure} onSelectVenue={onSelectVenue} />}
      {!useVietmap && !useGoogleMap && (
        <iframe title="Google Maps Embed" src={embedUrl} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      )}
    </section>
  );
}
