import { useEffect, useRef, useState } from 'react';
import {
  LIMITS, MIDSPOT_TEST_IDS as ids, type MidspotActions, type MidspotViewState,
} from '../contracts/midspot';
import { directDistanceKm } from '../mocks/calculatePreview';
import { CURATED_PRESETS, PLACE_CATEGORIES } from '../mocks/midspotFixtures';
import { Icon, type IconName } from './Icon';
import { MapStage } from './MapStage';
import { hasVietmapTilemapKey } from './VietmapMap';
import { googleMapsConfig, meetingRoutesEnabled } from './googleMaps';
import { VietmapMeetingRoutes } from './VietmapMeetingRoutes';
import { VenueResults } from './VenueResults';

export interface MidspotShellProps {
  state: MidspotViewState;
  actions: MidspotActions;
  previewEstimate?: boolean;
}

const previewKm = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

const categoryIcons: Record<MidspotViewState['selectedCategory'], IconName> = {
  cafe: 'coffee', restaurant: 'food', tea_dessert: 'drink', bar: 'bar',
  coworking: 'book', park: 'tree', entertainment: 'film', custom: 'sliders',
};

function isHttpUrl(value: string) {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

export function MidspotShell({ state, actions, previewEstimate }: MidspotShellProps) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [allPresetsVisible, setAllPresetsVisible] = useState(false);
  const [routeSelection, setRouteSelection] = useState<{
    id: string; origins: MidspotViewState['origins']; venues: MidspotViewState['venues'];
  }>();
  const [vietmapFailed, setVietmapFailed] = useState(false);
  const [startedGoogleMap, setStartedGoogleMap] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(false);
  const [embedForError, setEmbedForError] = useState<MidspotViewState['error']>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const keyInput = useRef<HTMLInputElement>(null);
  const dialogOpener = useRef<HTMLButtonElement>(null);
  const initialOpener = useRef<HTMLButtonElement>(null);
  const searchRequested = useRef(false);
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
  const embedRequired = state.mapMode === 'embed' || Boolean(recovering);
  const cityMap = `https://www.google.com/maps?${new URLSearchParams({ q: cityName, output: 'embed' })}`;
  const useVietmap = hasVietmapTilemapKey && !vietmapFailed && !embedRequired;
  const useGoogleMap = !useVietmap && !embedRequired && !googleFailed
    && Boolean(googleMapsConfig) && state.origins.length > 0;
  const embedUrl = state.midpoint?.embedSearchUrl ?? (recovering ? cityEmbed : cityMap);
  const previewCenter = previewEstimate && (state.status === 'success' || state.status === 'empty') ? state.midpoint : null;
  const categoryLabel = state.selectedCategory === 'custom'
    ? state.customQuery.trim() || 'Tuỳ chọn'
    : PLACE_CATEGORIES.find((category) => category.id === state.selectedCategory)?.labelVi;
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

  function openKeyDialog(trigger: HTMLButtonElement) {
    dialogOpener.current = trigger;
    dialog.current?.showModal();
    keyInput.current?.focus();
  }

  function submitMapsUrl(value: string) {
    if (atLimit || !isHttpUrl(value)) return;
    actions.onTypeAutocomplete('');
    actions.onPasteMapsUrl(value.trim());
  }

  return (
    <main className="midspot" data-sheet-expanded={state.mobileSheetExpanded}>
      <header className="topbar">
        <div className="wordmark"><span className="brand-mark"><Icon name="brand" /></span>midspot</div>
        <div className="topbar-actions">
          <button type="button" className="city-button" aria-label={`Thành phố ${cityName}. Chuyển sang ${state.city === 'hcmc' ? 'Hà Nội' : 'TP.HCM'}`}
            onClick={() => {
              setEmbedForError(null);
              actions.onTypeAutocomplete('');
              actions.onSelectCity(state.city === 'hcmc' ? 'hanoi' : 'hcmc');
            }}>
            {cityName} <Icon name="swap" />
          </button>
          <button type="button" className="icon-button" aria-label={theme === 'dark' ? 'Đổi sang giao diện sáng' : 'Đổi sang giao diện tối'}
            title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'} onClick={toggleTheme}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <button ref={initialOpener} type="button" className="key-button" data-testid={ids.byokToggleBtn} aria-haspopup="dialog"
            aria-label={state.hasByokKey ? 'Quản lý API key riêng' : 'Dùng API key riêng'}
            data-active={state.hasByokKey} onClick={(event) => openKeyDialog(event.currentTarget)}>
            <Icon name="key" /><span>Key riêng</span>
          </button>
        </div>
      </header>

      <div id="midspot-map" className="map-region">
        <MapStage state={state} embedUrl={embedUrl} useGoogleMap={useGoogleMap} useVietmap={useVietmap}
          keepGoogleMap={!googleFailed && (startedGoogleMap || useGoogleMap)}
          onGoogleFailure={() => setGoogleFailed(true)} onVietmapFailure={() => setVietmapFailed(true)}
          routeVenue={routeVenue} onSelectVenue={selectVenue} />
      </div>

      <div className="map-toolbar">
        <div className="map-place"><Icon name="map" /><span>Bản đồ <strong>{cityName}</strong></span></div>
        <p className="map-toolbar-status" role="status">
          {useVietmap ? 'VIETMAP' : vietmapFailed ? 'VIETMAP chưa tải được · Google Maps' : 'Google Maps'}
        </p>
        {useVietmap && (
          <ul className="vietmap-pin-legend" aria-label="Chú giải ghim">
            <li><span className="legend-origin num" aria-hidden="true">1</span> Mốc xuất phát</li>
            {state.venues.length > 0 && <li><span className="legend-venue" aria-hidden="true">Q1</span> Quán gợi ý</li>}
          </ul>
        )}
        <button type="button" className="sheet-toggle" aria-expanded={!state.mobileSheetExpanded}
          aria-controls="midspot-map" onClick={() => actions.onToggleMobileSheet(!state.mobileSheetExpanded)}>
          {state.mobileSheetExpanded ? 'Hiện bản đồ' : 'Ẩn bản đồ'} <Icon name="chevron" />
        </button>
      </div>

      <section className="panel" aria-label="Tìm điểm hẹn">
        <div className="panel-inner flow">
          <div className="planner-intro">
            <h1>Tìm điểm hẹn ở giữa</h1>
            <p id="origin-help">Chọn {LIMITS.MIN_ORIGINS}–{LIMITS.MAX_ORIGINS} mốc công cộng gần mỗi người.</p>
            {hasResults && <a className="results-shortcut" href="#results-title">
              Xem {state.venues.slice(0, LIMITS.MAX_VENUES_PER_SEARCH).length} địa điểm gợi ý <Icon name="down" />
            </a>}
          </div>
          <section className="origin-section flow" aria-labelledby="origin-heading">
            <div className="section-head">
              <h2 id="origin-heading"><label htmlFor="origin-search">Mốc xuất phát</label></h2>
              <span className="origin-count num">{state.origins.length}/{LIMITS.MAX_ORIGINS} mốc</span>
            </div>
            {state.origins.length > 0 && (
              <ol className="origin-list" aria-label="Mốc đã chọn">
                {state.origins.map((origin, index) => (
                  <li key={origin.id}>
                    <span className="origin-index num" aria-hidden="true">{index + 1}</span>
                    <span>{origin.label}</span>
                    <button type="button" className="icon-button" data-testid={ids.originChip}
                      aria-label={`Xoá mốc ${origin.label}`} onClick={() => actions.onRemoveOrigin(origin.id)}>
                      <Icon name="close" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <div className="origin-picker flow">
              <div className="field-search">
                <Icon name="search" />
                <input id="origin-search" aria-describedby="origin-help" data-testid={ids.originInput} placeholder="Tìm mốc hoặc dán link Maps" type="text"
                  autoComplete="off" value={state.autocompleteQuery} disabled={atLimit}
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
            <div className="quick-picks">
              <div className="quick-head">
                <h3>Mốc gợi ý</h3>
                <button type="button" className="preset-disclosure" aria-controls="preset-options" aria-expanded={allPresetsVisible}
                  onClick={() => setAllPresetsVisible(!allPresetsVisible)}>
                  {allPresetsVisible ? 'Thu gọn' : `Xem cả ${CURATED_PRESETS[state.city].length} mốc`} <Icon name="chevron" />
                </button>
              </div>
              <div id="preset-options" className="rail preset-rail" data-expanded={allPresetsVisible} aria-label="Gợi ý chọn nhanh">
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
            </div>
          </section>

          <section className="category-section flow" aria-labelledby="category-heading">
            <h2 id="category-heading">Loại địa điểm</h2>
            <div className="rail category-rail" aria-label="Loại địa điểm">
              {PLACE_CATEGORIES.map((category) => (
                <button type="button" key={category.id} className="pill category"
                  data-testid={`${ids.categoryPillPrefix}${category.id}`} aria-pressed={state.selectedCategory === category.id}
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
            {state.origins.length < LIMITS.MIN_ORIGINS && <p id="origin-minimum" className="field-hint">
              Chọn thêm {LIMITS.MIN_ORIGINS - state.origins.length} mốc để tìm điểm hẹn.
            </p>}
            <button type="button" className="button button-primary find-button" data-testid={ids.findMidpointBtn}
              aria-describedby={state.origins.length < LIMITS.MIN_ORIGINS ? 'origin-minimum' : undefined}
              disabled={state.origins.length < LIMITS.MIN_ORIGINS || loading} aria-busy={loading}
              onClick={() => {
                setEmbedForError(null);
                searchRequested.current = true;
                actions.onSearchMidpoint();
              }}>
              <span>{loading ? 'Đang tìm điểm hẹn…' : 'Tìm điểm hẹn'}</span>
              {loading ? <span className="spinner" aria-hidden="true" /> : <Icon name="arrow" />}
            </button>
          </div>
          {loading && <div className="loading-preview flow" role="status">
            <span>Đang so sánh thời gian di chuyển</span>
            <div aria-hidden="true" /><div aria-hidden="true" />
          </div>}
          {state.status === 'empty' && <div className="notice flow" role="status" data-testid={ids.emptyState}>
            <h2 id="search-feedback" tabIndex={-1}><Icon name="search" /> Chưa có địa điểm phù hợp</h2>
            {previewEstimate && state.midpoint ? (
              <>
                <p>Chưa có địa điểm mẫu cho bộ lọc này. Tâm điểm hẹn đã được cập nhật.</p>
                <a className="button" href={searchUrl.href} target="_blank" rel="noreferrer">Tìm quanh tâm trên Google Maps</a>
              </>
            ) : <p>Thử đổi loại địa điểm để tìm quanh {state.midpoint?.zoneLabel ?? 'vùng hẹn'}.</p>}
          </div>}
          {state.status === 'error' && state.error && <div className="notice notice-error flow" data-testid={ids.errorState}>
            <h2 id="search-feedback" tabIndex={-1}><Icon name="alert" /> Chưa tìm được điểm hẹn</h2>
            <p role="alert">{state.error.messageVi}</p>
            {state.error.recoverableToEmbed && (recovering
              ? <a className="button" href={searchUrl.href} target="_blank" rel="noreferrer">Mở Google Maps <Icon name="external" /></a>
              : <button type="button" className="button" onClick={() => setEmbedForError(state.error)}>Xem bản đồ Google Maps</button>)}
          </div>}
          {state.status === 'quota_fallback' && <div className="notice notice-quota flow" data-testid={ids.quotaFallbackBanner}>
            <h2 id="search-feedback" tabIndex={-1}><Icon name="clock" /> Đã hết lượt tìm miễn phí hôm nay</h2>
            <p>Bạn vẫn có thể tìm quanh vùng hẹn bằng Google Maps miễn phí.</p>
            <div className="notice-actions">
              <a className="button" href={searchUrl.href} target="_blank" rel="noreferrer">Mở Google Maps <Icon name="external" /></a>
              <button className="button" type="button" onClick={(event) => openKeyDialog(event.currentTarget)}>Dùng key riêng</button>
            </div>
          </div>}
          <VenueResults state={state} actions={{ ...actions, onSelectVenue: selectVenue }} previewEstimate={previewEstimate} />
          {previewCenter && (
            <section className="notice flow" aria-label="Tâm điểm hẹn ước tính">
              <p role="status"><strong>{state.origins.length} mốc · {categoryLabel}</strong>
                <br /><span className="num">Tâm {previewCenter.lat.toFixed(5)}, {previewCenter.lng.toFixed(5)}</span>
              </p>
              <details>
                <summary>Khoảng cách đường chim bay đến tâm</summary>
                <ol className="preview-distances">
                  {state.origins.map((origin, index) => (
                    <li key={origin.id}><span>{index + 1}. {origin.label}</span>
                      <span className="num">{previewKm.format(directDistanceKm(origin, previewCenter))} km</span>
                    </li>
                  ))}
                </ol>
              </details>
            </section>
          )}
          {(!useGoogleMap || !meetingRoutesEnabled) && state.midpoint && state.origins.length >= LIMITS.MIN_ORIGINS && (
            <VietmapMeetingRoutes
              key={JSON.stringify([state.midpoint.lat, state.midpoint.lng, state.origins.map(({ id, lat, lng }) => [id, lat, lng])])}
              origins={state.origins} midpoint={state.midpoint} />
          )}
        </div>
      </section>

      <dialog ref={dialog} className="key-dialog" aria-labelledby="key-heading" onClose={() => {
        if (keyInput.current) keyInput.current.value = '';
        const opener = dialogOpener.current;
        (opener?.isConnected ? opener : initialOpener.current)?.focus();
      }}>
        <form className="flow" onSubmit={(event) => {
          event.preventDefault();
          const value = keyInput.current?.value.trim();
          if (!value) {
            keyInput.current?.focus();
            return;
          }
          actions.onSetByokKey(value);
          dialog.current?.close();
        }}>
          <div className="section-head">
            <h2 id="key-heading">Dùng API key riêng</h2>
            <button type="button" className="icon-button" aria-label="Đóng hộp nhập API key"
              onClick={() => dialog.current?.close()}><Icon name="close" /></button>
          </div>
          <p className="muted" id="key-help">Key cá nhân chỉ dùng trong phiên của tab này.</p>
          <label className="flow">Google Maps API key
            <input className="field" ref={keyInput} type="password" autoComplete="off" required
              aria-describedby="key-help" placeholder={state.hasByokKey ? 'Nhập key mới để thay thế' : 'Nhập API key'} />
          </label>
          <div className="dialog-actions">
            {state.hasByokKey && <button type="button" className="button"
              onClick={() => { actions.onSetByokKey(null); dialog.current?.close(); }}>Xoá key</button>}
            <button type="submit" className="button button-primary">Dùng key này</button>
          </div>
        </form>
      </dialog>
    </main>
  );
}
