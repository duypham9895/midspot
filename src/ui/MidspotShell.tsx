import { useEffect, useRef, useState } from 'react';
import type { RoadRouteItem, RoadRouteVehicle } from '../adapters/workerClient';
import {
  LIMITS, MIDSPOT_TEST_IDS as ids, type MidspotActions, type MidspotViewState,
} from '../contracts/midspot';
import { CURATED_PRESETS, PLACE_CATEGORIES } from '../mocks/midspotFixtures';
import { Icon, type IconName } from './Icon';
import { MapStage } from './MapStage';
import { hasVietmapTilemapKey } from './VietmapMap';
import { googleMapsConfig } from './googleMaps';
import { VietmapMeetingRoutes } from './VietmapMeetingRoutes';
import { MidpointSummary } from './MidpointSummary';
import { VenueResults } from './VenueResults';

export interface MidspotShellProps {
  state: MidspotViewState;
  actions: MidspotActions;
  previewEstimate?: boolean;
}

const categoryIcons: Record<MidspotViewState['selectedCategory'], IconName> = {
  cafe: 'coffee', restaurant: 'food', tea_dessert: 'drink', bar: 'bar',
  coworking: 'book', park: 'tree', entertainment: 'film', custom: 'sliders',
};

function isHttpUrl(value: string) {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

export function MidspotShell({ state, actions, previewEstimate }: MidspotShellProps) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [routeSelection, setRouteSelection] = useState<{
    id: string; origins: MidspotViewState['origins']; venues: MidspotViewState['venues'];
  }>();
  const [vietmapFailed, setVietmapFailed] = useState(false);
  const [startedGoogleMap, setStartedGoogleMap] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(false);
  const [embedForError, setEmbedForError] = useState<MidspotViewState['error']>(null);
  const [showGoogleEmbed, setShowGoogleEmbed] = useState(false);
  const [vehicle, setVehicle] = useState<RoadRouteVehicle>('motorcycle');
  const [activeRouteOriginId, setActiveRouteOriginId] = useState<string | null>(null);
  const [roadRoutesState, setRoadRoutesState] = useState<{
    loading: boolean;
    error: boolean;
    results: readonly RoadRouteItem[];
  }>({ loading: false, error: false, results: [] });
  const searchRequested = useRef(false);

  useEffect(() => {
    setShowGoogleEmbed(false);
  }, [state.city, state.origins]);

  const midpointLat = state.midpoint?.lat;
  const midpointLng = state.midpoint?.lng;
  useEffect(() => {
    setActiveRouteOriginId(null);
    if (
      !state.midpoint ||
      state.venues.length > 0 ||
      state.origins.length < LIMITS.MIN_ORIGINS ||
      midpointLat === undefined ||
      midpointLng === undefined
    ) {
      setRoadRoutesState({ loading: false, error: false, results: [] });
      return;
    }

    const controller = new AbortController();
    setRoadRoutesState({ loading: true, error: false, results: [] });

    void fetch('/api/road-routes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        origins: state.origins.map(({ id, lat, lng }) => ({ id, lat, lng })),
        destination: { lat: midpointLat, lng: midpointLng },
        vehicle,
      }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Road routes failed');
        return (await res.json()) as { vehicle: RoadRouteVehicle; results?: RoadRouteItem[] };
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        const results = Array.isArray(data.results) ? data.results : [];
        const hasAny = results.some((item) => Boolean(item.metrics && item.metrics.coordinates.length >= 2));
        setRoadRoutesState({ loading: false, error: !hasAny, results });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setRoadRoutesState({ loading: false, error: true, results: [] });
      });

    return () => controller.abort();
  }, [midpointLat, midpointLng, state.origins, state.venues.length, vehicle]);
  const hasResults = state.venues.length > 0 && state.status !== 'loading';
  const loading = state.status === 'loading';
  const atLimit = state.origins.length >= LIMITS.MAX_ORIGINS;
  const cityName = state.city === 'hcmc' ? 'TP.HCM' : 'Hà Nội';
  const citySearch = new URLSearchParams({
    q: `${state.customQuery.trim() && state.selectedCategory === 'custom'
      ? state.customQuery.trim()
      : PLACE_CATEGORIES.find((category) => category.id === state.selectedCategory)?.defaultQuery || 'địa điểm'} gần ${cityName}`,
  });
  const cityEmbed = `https://www.google.com/maps?${citySearch}&output=embed`;
  const recovering = state.status === 'error' && state.error?.recoverableToEmbed && embedForError === state.error;
  const embedRequired = state.mapMode === 'embed' || Boolean(recovering) || (showGoogleEmbed && Boolean(state.midpoint));
  const cityMap = `https://www.google.com/maps?${new URLSearchParams({ q: cityName, output: 'embed' })}`;
  const useVietmap = Boolean(previewEstimate) && hasVietmapTilemapKey && !vietmapFailed && !embedRequired;
  const useGoogleMap = !useVietmap && !embedRequired && !googleFailed
    && Boolean(googleMapsConfig) && state.origins.length > 0;
  const embedUrl = state.midpoint?.embedSearchUrl ?? (recovering ? cityEmbed : cityMap);
  const searchUrl = new URL(state.midpoint?.embedSearchUrl ?? cityEmbed);
  searchUrl.searchParams.delete('output');

  useEffect(() => {
    if (useGoogleMap) setStartedGoogleMap(true);
  }, [useGoogleMap]);

  // Only move focus after an explicit search. Editing an origin or a filter keeps focus in the form.
  useEffect(() => {
    if (!searchRequested.current || loading) return;
    const destination = hasResults ? 'results-title' : 'search-feedback';
    const heading = document.getElementById(destination);
    if (heading) heading.focus();
    searchRequested.current = false;
  }, [state, hasResults, loading]);

  function selectVenue(id: string | null) {
    actions.onSelectVenue(id);
    setRouteSelection(id ? { id, origins: state.origins, venues: state.venues } : undefined);
  }

  const routeVenue = routeSelection && routeSelection.origins === state.origins
    && routeSelection.venues === state.venues
    ? state.venues.find((venue) => venue.placeId === routeSelection.id)
    : undefined;

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', next);
    try { localStorage.setItem('midspot-theme', next); } catch { /* Theme still applies in this tab. */ }
    setTheme(next);
  }

  function submitMapsUrl(value: string) {
    if (atLimit || !isHttpUrl(value)) return;
    actions.onTypeAutocomplete('');
    actions.onPasteMapsUrl(value.trim());
  }

  return (
    <main className="midspot" data-sheet-expanded={state.mobileSheetExpanded} data-embed-open={String(showGoogleEmbed && Boolean(state.midpoint))}>
      <div id="midspot-map" className="map-region">
        <MapStage state={state} embedUrl={embedUrl} useGoogleMap={useGoogleMap} useVietmap={useVietmap}
          keepGoogleMap={!googleFailed && (startedGoogleMap || useGoogleMap)}
          roadRoutes={roadRoutesState.results}
          roadRoutesLoading={roadRoutesState.loading}
          roadRoutesError={roadRoutesState.error}
          vehicle={vehicle}
          activeOriginId={activeRouteOriginId}
          onSelectOrigin={setActiveRouteOriginId}
          onGoogleFailure={() => setGoogleFailed(true)} onVietmapFailure={() => setVietmapFailed(true)}
          routeVenue={routeVenue} onSelectVenue={selectVenue} />
        {showGoogleEmbed && state.midpoint && (
          <button type="button" className="map-back-btn" onClick={() => setShowGoogleEmbed(false)}>
            Quay lại xem mốc & tâm
          </button>
        )}
        {vietmapFailed && (
          <p className="map-fallback-chip" role="status">VIETMAP chưa tải được · đang xem Google Maps</p>
        )}
      </div>

      <aside className="sheet" aria-label="Tìm điểm hẹn">
        <div className="grab-handle" aria-hidden="true" />
        <div className="sheet-scroll">
          <header className="sheet-head">
            <h1 className="brand">
              <span className="brand-mark"><Icon name="brand" /></span>
              midspot
              <span className="sr-only"> — Tìm điểm hẹn ở giữa</span>
            </h1>
            <div className="head-tools">
              <button type="button" className="city-button"
                aria-label={`Thành phố ${cityName}. Chuyển sang ${state.city === 'hcmc' ? 'Hà Nội' : 'TP.HCM'}`}
                onClick={() => {
                  setEmbedForError(null);
                  actions.onTypeAutocomplete('');
                  actions.onSelectCity(state.city === 'hcmc' ? 'hanoi' : 'hcmc');
                }}>
                {cityName} <Icon name="swap" />
              </button>
              <button type="button" className="icon-button"
                aria-label={theme === 'dark' ? 'Đổi sang giao diện sáng' : 'Đổi sang giao diện tối'}
                title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'} onClick={toggleTheme}>
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
              </button>
              <button type="button" className="sheet-toggle" aria-expanded={!state.mobileSheetExpanded}
                aria-controls="midspot-map" aria-label={state.mobileSheetExpanded ? 'Hiện bản đồ' : 'Ẩn bản đồ'}
                onClick={() => actions.onToggleMobileSheet(!state.mobileSheetExpanded)}>
                <Icon name="chevron" />
              </button>
            </div>
          </header>

          <section className="origin-section" aria-label="Mốc xuất phát">
            {state.origins.length > 0 && (
              <ol className="origin-list" aria-label="Mốc đã chọn">
                {state.origins.map((origin, index) => (
                  <li key={origin.id}>
                    <span className="origin-index num" aria-hidden="true">{index + 1}</span>
                    <span className="origin-label">{origin.label}</span>
                    <button type="button" className="icon-button" data-testid={ids.originChip}
                      aria-label={`Xoá mốc ${origin.label}`} onClick={() => actions.onRemoveOrigin(origin.id)}>
                      <Icon name="close" />
                    </button>
                  </li>
                ))}
              </ol>
            )}

            <div className="origin-picker">
              <label className="sr-only" htmlFor="origin-search">Thêm mốc hoặc dán link Google Maps</label>
              <div className="field-search">
                <Icon name="search" />
                <input id="origin-search" data-testid={ids.originInput}
                  placeholder="Thêm mốc hoặc dán link Maps" type="text" autoComplete="off"
                  value={state.autocompleteQuery} disabled={atLimit}
                  onChange={(event) => actions.onTypeAutocomplete(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) submitMapsUrl(event.currentTarget.value);
                  }}
                  onPaste={(event) => {
                    const pasted = event.clipboardData.getData('text');
                    if (!isHttpUrl(pasted)) return;
                    event.preventDefault();
                    submitMapsUrl(pasted);
                  }} />
              </div>
              {!atLimit && state.autocompleteSuggestions.length > 0 && (
                <ul className="suggestions" aria-label="Gợi ý mốc xuất phát">
                  {state.autocompleteSuggestions.map((origin) => (
                    <li key={origin.id}>
                      <button type="button" disabled={state.origins.some(({ id }) => id === origin.id)}
                        onClick={() => actions.onSelectSuggestion(origin)}>
                        <Icon name="pin" /> <span>{origin.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rail preset-rail" aria-label="Gợi ý chọn nhanh">
              {CURATED_PRESETS[state.city].map((preset) => {
                const chosen = state.origins.some(({ id }) => id === preset.id);
                return (
                  <button key={preset.id} type="button" className="pill preset" aria-pressed={chosen}
                    disabled={chosen || atLimit} onClick={() => actions.onAddOriginPreset(preset.id)}>
                    <Icon name={chosen ? 'check' : 'plus'} /> {preset.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="category-section" aria-label="Loại địa điểm">
            <div className="rail category-rail" role="group" aria-label="Loại địa điểm">
              {PLACE_CATEGORIES.map((category) => (
                <button type="button" key={category.id} className="pill category"
                  data-testid={`${ids.categoryPillPrefix}${category.id}`}
                  aria-pressed={state.selectedCategory === category.id}
                  onClick={() => actions.onSelectCategory(category.id)}>
                  <Icon name={state.selectedCategory === category.id ? 'check' : categoryIcons[category.id]} /> {category.labelVi}
                </button>
              ))}
            </div>
            {state.selectedCategory === 'custom' && (
              <label className="custom-field">Từ khoá địa điểm
                <input className="field" placeholder="Ví dụ: Bún bò" value={state.customQuery}
                  onChange={(event) => actions.onChangeCustomQuery(event.target.value)} />
              </label>
            )}
          </section>

          <div className="search-action">
            {state.origins.length < LIMITS.MIN_ORIGINS && (
              <p id="origin-minimum" className="field-hint">
                Chọn thêm {LIMITS.MIN_ORIGINS - state.origins.length} mốc để tìm điểm hẹn.
              </p>
            )}
            <button type="button" className="cta-btn" data-testid={ids.findMidpointBtn}
              aria-describedby={state.origins.length < LIMITS.MIN_ORIGINS ? 'origin-minimum' : undefined}
              disabled={state.origins.length < LIMITS.MIN_ORIGINS || loading} aria-busy={loading}
              onClick={() => {
                setEmbedForError(null);
                searchRequested.current = true;
                actions.onSearchMidpoint();
              }}>
              {loading && <span className="spinner" aria-hidden="true" />}
              <span>{loading ? 'Đang tìm điểm hẹn…' : 'Tìm điểm hẹn'}</span>
            </button>
          </div>

          {loading && (
            <div className="loading-preview" role="status">
              <span>Đang so sánh thời gian di chuyển</span>
              <div aria-hidden="true" /><div aria-hidden="true" />
            </div>
          )}

          {state.status === 'empty' && (
            <div className="notice" role="status" data-testid={ids.emptyState}>
              <h2 id="search-feedback" tabIndex={-1}><Icon name="search" /> Chưa có địa điểm phù hợp</h2>
              {previewEstimate && state.midpoint ? (
                <>
                  <p>Thử đổi loại địa điểm khác hoặc mở thẳng vùng hẹn trên Google Maps.</p>
                  <a className="button" href={searchUrl.href} target="_blank" rel="noreferrer">Tìm quanh tâm trên Google Maps</a>
                </>
              ) : <p>Thử đổi loại địa điểm để tìm quanh {state.midpoint?.zoneLabel ?? 'vùng hẹn'}.</p>}
            </div>
          )}

          {state.status === 'error' && state.error && (
            <div className="notice notice-error" data-testid={ids.errorState}>
              <h2 id="search-feedback" tabIndex={-1}><Icon name="alert" /> Chưa tìm được điểm hẹn</h2>
              <p role="alert">{state.error.messageVi}</p>
              {state.error.recoverableToEmbed && (recovering
                ? <a className="button" href={searchUrl.href} target="_blank" rel="noreferrer">Mở Google Maps <Icon name="external" /></a>
                : <button type="button" className="button" onClick={() => setEmbedForError(state.error)}>Xem bản đồ Google Maps</button>)}
            </div>
          )}

          {state.status === 'quota_fallback' && (
            <div className="notice notice-quota" data-testid={ids.quotaFallbackBanner}>
              <h2 id="search-feedback" tabIndex={-1}><Icon name="clock" /> Đã hết lượt tìm miễn phí hôm nay</h2>
              <p>Bạn vẫn có thể tìm quanh vùng hẹn bằng Google Maps miễn phí.</p>
              <div className="notice-actions">
                <a className="button" href={searchUrl.href} target="_blank" rel="noreferrer">Mở Google Maps <Icon name="external" /></a>
              </div>
            </div>
          )}

          <MidpointSummary
            state={state}
            actions={actions}
            showingEmbed={showGoogleEmbed && Boolean(state.midpoint)}
            onToggleEmbed={() => setShowGoogleEmbed((current) => !current)}
            vehicle={vehicle}
            onChangeVehicle={setVehicle}
            roadRoutes={roadRoutesState.results}
            roadRoutesLoading={roadRoutesState.loading}
            roadRoutesError={roadRoutesState.error}
            activeOriginId={activeRouteOriginId}
            onSelectOrigin={setActiveRouteOriginId}
          />

          <VenueResults state={state} actions={{ ...actions, onSelectVenue: selectVenue }} />

          {Boolean(previewEstimate) && useVietmap && state.venues.length > 0 && state.midpoint && state.origins.length >= LIMITS.MIN_ORIGINS && (
            <VietmapMeetingRoutes
              key={JSON.stringify([state.midpoint.lat, state.midpoint.lng, state.origins.map(({ id, lat, lng }) => [id, lat, lng])])}
              origins={state.origins} midpoint={state.midpoint} />
          )}
        </div>
      </aside>
    </main>
  );
}
