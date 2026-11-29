import { useEffect, useRef, useState } from 'react';
import {
  LIMITS, MIDSPOT_TEST_IDS as ids, type MidspotActions, type MidspotViewState,
} from '../contracts/midspot';
import { CURATED_PRESETS, PLACE_CATEGORIES } from '../mocks/midspotFixtures';
import { Icon, type IconName } from './Icon';
import { MapStage } from './MapStage';
import { googleMapsConfig, meetingRoutesEnabled } from './googleMaps';
import { MeetingRouteLinks } from './MeetingRoutes';
import { VenueResults } from './VenueResults';

export interface MidspotShellProps {
  state: MidspotViewState;
  actions: MidspotActions;
}

const categoryIcons: Record<MidspotViewState['selectedCategory'], IconName> = {
  cafe: 'coffee', restaurant: 'food', tea_dessert: 'drink', bar: 'bar',
  coworking: 'book', park: 'tree', entertainment: 'film', custom: 'sliders',
};

function isHttpUrl(value: string) {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

export function MidspotShell({ state, actions }: MidspotShellProps) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [showSchematic, setShowSchematic] = useState(false);
  const [vappPreview] = useState(() => {
    const query = new URLSearchParams(window.location.search);
    return query.get('mock') === '1' && query.get('map') === 'vapp';
  });
  const [startedGoogleMap, setStartedGoogleMap] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(false);
  const [embedForError, setEmbedForError] = useState<MidspotViewState['error']>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const keyInput = useRef<HTMLInputElement>(null);
  const dialogOpener = useRef<HTMLButtonElement>(null);
  const initialOpener = useRef<HTMLButtonElement>(null);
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
  // This opt-in preview only passes public sample points to the external iframe.
  const vappPointsArePublic = state.origins.every((origin) => origin.source === 'preset');
  const viewSchematic = showSchematic || (vappPreview && !vappPointsArePublic);
  const vappPoints = [...state.origins, ...(state.midpoint ? [state.midpoint] : [])];
  const vappEmbed = new URL('https://map.vapp.vn/');
  vappEmbed.searchParams.set('embed', '1');
  if (vappPoints.length) {
    vappEmbed.searchParams.set('markers', vappPoints.map(({ lng, lat }) => `${lng},${lat}`).join(';'));
  }
  const vappMidpoint = state.midpoint && new URL('https://map.vapp.vn/');
  if (vappMidpoint && state.midpoint) {
    vappMidpoint.searchParams.set('embed', '1');
    vappMidpoint.searchParams.set('marker', `${state.midpoint.lng},${state.midpoint.lat}`);
    vappMidpoint.searchParams.set('label', 'Vùng hẹn gợi ý');
    vappMidpoint.searchParams.set('zoom', '15');
  }

  const useGoogleMap = !vappPreview && !viewSchematic && !embedRequired && !googleFailed
    && Boolean(googleMapsConfig) && state.origins.length > 0;
  const embedUrl = viewSchematic || useGoogleMap
    ? undefined
    : vappPreview ? vappEmbed.href : state.midpoint?.embedSearchUrl ?? (recovering ? cityEmbed : cityMap);
  const searchUrl = new URL(state.midpoint?.embedSearchUrl ?? cityEmbed);
  searchUrl.searchParams.delete('output');

  useEffect(() => {
    if (useGoogleMap) setStartedGoogleMap(true);
  }, [useGoogleMap]);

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
            {cityName} <Icon name="chevron" />
          </button>
          <button type="button" className="icon-button" aria-label={theme === 'dark' ? 'Đổi sang giao diện sáng' : 'Đổi sang giao diện tối'}
            title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'} onClick={toggleTheme}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <button ref={initialOpener} type="button" className="key-button" data-testid={ids.byokToggleBtn} aria-haspopup="dialog"
            data-active={state.hasByokKey} onClick={(event) => openKeyDialog(event.currentTarget)}>
            <Icon name="key" /> BYOK
          </button>
        </div>
      </header>

      <button type="button" className="sheet-toggle" aria-expanded={!state.mobileSheetExpanded}
        aria-controls="midspot-map" onClick={() => actions.onToggleMobileSheet(!state.mobileSheetExpanded)}>
        {state.mobileSheetExpanded ? 'Hiện bản đồ' : 'Ẩn bản đồ'} <Icon name="chevron" />
      </button>

      <section className="panel" aria-label="Tìm điểm hẹn">
        <div className="panel-inner flow">
          <section className="origin-section flow" aria-labelledby="origin-heading">
            <div className="section-head">
              <h1 id="origin-heading">Tìm điểm hẹn ở giữa</h1>
              <span className="origin-count num" aria-label={`${state.origins.length} trên ${LIMITS.MAX_ORIGINS} mốc`}>{state.origins.length}/{LIMITS.MAX_ORIGINS}</span>
            </div>
            <p className="muted">Chọn quận, giao lộ hoặc mốc gần bạn — không cần nhập địa chỉ nhà riêng.</p>
            <div className="origin-picker flow">
              <label className="field-search">
                <Icon name="search" />
                <span className="sr-only">Tìm mốc hoặc dán link Google Maps</span>
                <input data-testid={ids.originInput} placeholder="Tìm mốc hoặc dán link Maps" type="text"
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
              </label>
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
            <div className="rail" aria-label="Gợi ý chọn nhanh">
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
          </section>

          <section className="category-section flow" aria-labelledby="category-heading">
            <h2 id="category-heading">Loại địa điểm</h2>
            <div className="rail" aria-label="Loại địa điểm">
              {PLACE_CATEGORIES.map((category) => (
                <button type="button" key={category.id} className="pill category"
                  data-testid={`${ids.categoryPillPrefix}${category.id}`} aria-pressed={state.selectedCategory === category.id}
                  onClick={() => actions.onSelectCategory(category.id)}>
                  <Icon name={categoryIcons[category.id]} /> {category.labelVi}
                </button>
              ))}
            </div>
            {state.selectedCategory === 'custom' && (
              <input className="field" aria-label="Từ khoá địa điểm" placeholder="Ví dụ: Bún bò"
                value={state.customQuery} onChange={(event) => actions.onChangeCustomQuery(event.target.value)} />
            )}
          </section>
          <button type="button" className="button button-primary" data-testid={ids.findMidpointBtn}
            disabled={state.origins.length < LIMITS.MIN_ORIGINS || loading} aria-busy={loading}
            onClick={() => {
              setEmbedForError(null);
              actions.onSearchMidpoint();
            }}>
            {loading ? <span className="spinner" aria-hidden="true" /> : <Icon name="search" />}
            {loading ? 'Đang tìm điểm hẹn…' : 'Tìm điểm hẹn'}
          </button>
          {loading && <div className="loading-preview flow" role="status">
            <span>Đang so sánh thời gian di chuyển</span>
            <div aria-hidden="true" /><div aria-hidden="true" />
          </div>}
          {state.status === 'empty' && <div className="notice flow" role="status" data-testid={ids.emptyState}>
            <h2><Icon name="search" /> Chưa có địa điểm phù hợp</h2>
            <p>Thử đổi loại địa điểm để tìm quanh {state.midpoint?.zoneLabel ?? 'vùng hẹn'}.</p>
          </div>}
          {state.status === 'error' && state.error && <div className="notice notice-error flow" data-testid={ids.errorState}>
            <h2><Icon name="alert" /> Chưa tìm được điểm hẹn</h2>
            <p role="alert">{state.error.messageVi}</p>
            {state.error.recoverableToEmbed && (recovering
              ? <a className="button" href={searchUrl.href} target="_blank" rel="noreferrer">Mở Google Maps <Icon name="external" /></a>
              : <button type="button" className="button" onClick={() => setEmbedForError(state.error)}>Xem bản đồ Google Maps</button>)}
          </div>}
          {state.status === 'quota_fallback' && <div className="notice notice-quota flow" data-testid={ids.quotaFallbackBanner}>
            <h2><Icon name="clock" /> Đã hết lượt tìm miễn phí hôm nay</h2>
            <p>{viewSchematic ? 'Đang xem sơ đồ Midspot.' : vappPreview ? 'Đang xem bản đồ Vapp.' : 'Midspot đã chuyển sang Google Maps Embed ($0).'}</p>
            <div className="notice-actions">
              <a className="button" href={searchUrl.href} target="_blank" rel="noreferrer">Mở Google Maps <Icon name="external" /></a>
              <button className="button" type="button" onClick={(event) => openKeyDialog(event.currentTarget)}>Dùng key riêng</button>
            </div>
          </div>}
          {(!useGoogleMap || !meetingRoutesEnabled) && state.midpoint && state.origins.length >= LIMITS.MIN_ORIGINS && (
            <MeetingRouteLinks origins={state.origins} midpoint={state.midpoint} />
          )}
          <VenueResults state={state} actions={actions} />
        </div>
      </section>

      <div id="midspot-map" className="map-region">
        <div className="map-toolbar">
          {vappPreview ? (
            <>
              <p className="map-toolbar-status" role="status">
                {vappPointsArePublic
                  ? `Vapp thử nghiệm · ${state.origins.length} mốc${state.midpoint ? ' và 1 vùng hẹn' : ''}`
                  : 'Đang dùng sơ đồ để giữ tọa độ tự nhập trên thiết bị.'}
              </p>
              {!viewSchematic && vappMidpoint && (
                <a className="button button-quiet" href={vappMidpoint.href} target="_blank" rel="noreferrer">Xem riêng vùng hẹn</a>
              )}
            </>
          ) : !showSchematic && (googleFailed || (!googleMapsConfig && state.origins.length > 0)) && (
            <p className="map-toolbar-status" role="status">
              {googleFailed ? 'Bản đồ tương tác chưa tải được. Xem ghim bằng sơ đồ Midspot.' : 'Có thể xem các ghim trong sơ đồ Midspot.'}
            </p>
          )}
          {(!vappPreview || vappPointsArePublic) && (
            <button type="button" className="button button-quiet" aria-controls="midspot-map-canvas"
              onClick={() => setShowSchematic(!showSchematic)}>
              {showSchematic ? (vappPreview ? 'Xem Vapp' : 'Xem Google Maps') : 'Xem sơ đồ Midspot'}
            </button>
          )}
        </div>
        <MapStage state={state} embedUrl={embedUrl} embedTitle={vappPreview ? 'Bản đồ Vapp' : 'Google Maps Embed'} useGoogleMap={useGoogleMap}
          keepGoogleMap={!googleFailed && (startedGoogleMap || useGoogleMap)}
          onGoogleFailure={() => setGoogleFailed(true)} onSelectVenue={actions.onSelectVenue} />
      </div>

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
