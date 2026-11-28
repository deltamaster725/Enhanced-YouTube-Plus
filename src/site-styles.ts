import type { Appearance } from './appearance-model';
import {luminance,nativeColorScheme} from './colors';
import {visualEffectStyles} from './visual-effect-styles';
import {channelSurface} from './channel-surface';
import {playlistStyles} from './playlist-styles';

export function siteStyles(appearance:Appearance):string {
  const {skin}=appearance;const site=skin.site;if(!appearance.enabled||!site?.enabled)return '';
  const c=skin.colors;const surface=`color-mix(in srgb,${c.surface} ${site.surfaceOpacity*100}%,transparent)`;
  const actionText=luminance(c.accent)>.179?'#10131a':'#ffffff';
  const blur=appearance.reduceEffects||site.glass?.enabled===false?'none':`blur(${site.blur}px)`;
  const spacing=site.density==='compact'?6:site.density==='comfortable'?16:10;
  const art=skin.assets??{};
  const channel=channelSurface(appearance);
  const assets=Object.entries(art).filter(([key])=>key.startsWith('youtube')).map(([key,value])=>`--yte-${key}:url("${value}");`).join('');
  return `
html{color-scheme:${nativeColorScheme(c.background)}!important;font-size:${10*site.uiScale}px!important;${assets}}
ytd-consent-bump-v2-lightbox,ytm-consent-bump-v2-renderer{color-scheme:normal}
html,html[dark],ytd-app,ytm-app,ytcp-app{--yte-site-accent:${c.accent};--yte-site-radius:${skin.layout.radius}px;
--yt-spec-base-background:${c.background}!important;--yt-spec-raised-background:${surface}!important;--yt-spec-menu-background:${surface}!important;--yt-spec-general-background-a:transparent!important;--yt-spec-general-background-b:${surface}!important;--yt-spec-general-background-c:${surface}!important;
--yt-endpoint-color:${c.text}!important;--yt-endpoint-hover-color:${c.accent}!important;--yt-endpoint-visited-color:${c.text}!important;--yt-spec-wordmark-text:${c.text}!important;--yt-spec-inverted-background:${c.accent}!important;--yt-spec-text-primary:${c.text}!important;--yt-spec-text-secondary:${c.muted}!important;--yt-spec-text-primary-inverse:${c.background}!important;--yt-spec-call-to-action:${c.accent}!important;--yt-spec-themed-blue:${c.accent}!important;--yt-spec-brand-button-background:${c.accent}!important;--yt-spec-static-brand-red:${c.accent}!important;
--yt-spec-icon-active-other:${c.text}!important;--yt-spec-icon-inactive:${c.muted}!important;--yt-spec-badge-chip-background:${surface}!important;--yt-spec-additive-background:color-mix(in srgb,${c.accent} 13%,transparent)!important;
--ytcp-general-background-a:${c.background}!important;--ytcp-general-background-b:${c.surface}!important;--ytcp-general-background-c:${c.surface}!important;--ytcp-text-primary:${c.text}!important;--ytcp-text-secondary:${c.muted}!important;--ytcp-call-to-action:${c.accent}!important;--ytcp-line-divider:color-mix(in srgb,${c.text} 18%,transparent)!important;
--app-drawer-width:${site.sidebarWidth}px!important;--ytd-guide-width:${site.sidebarWidth}px!important;--paper-item-min-height:${site.density==='compact'?36:site.density==='comfortable'?48:40}px!important}
html,body{background:${c.background}!important;color:${c.text}!important}
body{isolation:isolate}
body>ytd-app,body>ytm-app,body>ytcp-app{background:transparent!important}
ytd-guide-entry-renderer #endpoint,ytd-guide-entry-renderer yt-formatted-string,ytd-mini-guide-entry-renderer #endpoint{color:${c.text}!important}
ytd-rich-grid-renderer,ytd-section-list-renderer,ytd-two-column-browse-results-renderer,ytd-two-column-search-results-renderer,ytd-page-manager,ytd-browse,ytd-search,ytd-watch-flexy,ytd-shorts,ytd-playlist-header-renderer,ytm-browse,ytm-search,ytcp-app #main,ytcp-channel-dashboard{background:transparent!important}
ytd-masthead #background,ytd-mini-guide-renderer,ytd-guide-renderer,ytd-guide-renderer #guide-content,yt-chip-cloud-renderer #chips-wrapper,ytd-feed-filter-chip-bar-renderer #chips-wrapper,ytd-playlist-panel-renderer #container,ytcp-app #header,ytcp-navigation-drawer{background:${surface}!important;backdrop-filter:${blur}!important}
ytd-rich-grid-media #details,yt-lockup-view-model .ytLockupMetadataViewModelHost,ytd-video-renderer #dismissible,ytd-comment-thread-renderer,ytd-watch-metadata #description,ytd-playlist-header-renderer #content,ytcp-card{background:${surface}!important;border-radius:${skin.layout.radius}px!important;backdrop-filter:${blur}!important}
ytd-rich-grid-media #details,yt-lockup-view-model .ytLockupMetadataViewModelHost,ytd-watch-metadata #description{padding:${spacing}px!important}
ytd-rich-item-renderer{margin-bottom:${spacing}px!important}
ytd-guide-renderer{width:${site.sidebarWidth}px!important}
ytd-app[guide-persistent-and-visible] ytd-page-manager{margin-inline-start:${site.sidebarWidth}px!important;margin-inline-end:0!important}
ytd-guide-entry-renderer #endpoint{height:${site.density==='compact'?36:site.density==='comfortable'?48:40}px!important}
ytd-guide-entry-renderer,ytd-mini-guide-entry-renderer{border-radius:${skin.layout.radius}px!important}
ytd-guide-entry-renderer[active],yt-chip-cloud-chip-renderer[selected],.ytChipShapeActive{background:color-mix(in srgb,${c.accent} 26%,${c.surface})!important;color:${c.text}!important}
yt-chip-cloud-chip-renderer:not([selected]) :is(button,chip-shape),button.ytChipShapeChip.ytChipShapeInactive{background:${surface}!important;color:${c.text}!important}
yt-chip-cloud-chip-renderer:not([selected]) button:hover{background:color-mix(in srgb,${c.accent} 16%,${c.surface})!important}
yt-tab-shape,.ytTabShapeTab{color:${c.muted}!important}
yt-tab-shape[aria-selected=true],yt-tab-shape[aria-selected=true] .ytTabShapeTab{color:${c.text}!important}
yt-tab-shape[aria-selected=true] .ytTabShapeTabBar{background-color:${c.accent}!important}
yt-description-preview-view-model :is(.ytTruncatedTextInlineButton,.ytTruncatedTextAbsoluteButton){color:${c.text}!important}
yt-description-preview-view-model :is(.ytTruncatedTextInlineButton,.ytTruncatedTextAbsoluteButton) span{color:inherit!important}
yt-searchbox #container,ytd-searchbox #container,yt-searchbox .ytSearchboxComponentInputBox,yt-searchbox .ytSearchboxComponentSearchButton,ytd-searchbox #search-icon-legacy{background:${surface}!important;color:${c.text}!important;border-color:color-mix(in srgb,${c.accent} 45%,transparent)!important;border-radius:${skin.layout.radius}px!important}
input.ytSearchboxComponentInput,input#search{color:${c.text}!important}
.ytSpecButtonShapeNextHost,yt-button-shape button,.yt-spec-button-shape-next,ytcp-button{border-radius:${skin.layout.radius}px!important}
:is(.ytSpecButtonShapeNextFilledTonal,.yt-spec-button-shape-next--tonal):not(ytd-consent-bump-v2-lightbox *,ytm-consent-bump-v2-renderer *){background:color-mix(in srgb,${c.accent} 14%,${c.surface})!important;color:${c.text}!important}
:is(.ytSpecButtonShapeNextFilledBlue,.yt-spec-button-shape-next--call-to-action):not(ytd-consent-bump-v2-lightbox *,ytm-consent-bump-v2-renderer *){background:${c.accent}!important;color:${c.background}!important}
ytd-thumbnail,yt-thumbnail-view-model,.ytThumbnailViewModelImage,#movie_player{border-radius:${skin.layout.radius}px!important}
ytd-thumbnail,yt-thumbnail-view-model{overflow:hidden}
:is(ytd-app,ytm-app,ytcp-app) :where(:is(yt-formatted-string,yt-attributed-string,.yt-core-attributed-string,h1,h2,h3,a,p,span):not(#movie_player *,ytd-thumbnail *,yt-thumbnail-view-model *,#thumbnail *,[class*="Thumbnail"] *,ytd-consent-bump-v2-lightbox *,ytm-consent-bump-v2-renderer *,button *,yt-button-shape *)){color:${c.text}!important}
:is(ytd-app,ytm-app,ytcp-app) :where(#metadata-line,#metadata-line *,#owner-sub-count,.metadata-snippet-text,ytd-channel-name,ytd-channel-name *,ytd-watch-info-text,ytd-watch-info-text *){color:${c.muted}!important}
:is(.ytSpecButtonShapeNextHost,yt-button-shape button,.yt-spec-button-shape-next):where(:not(ytd-consent-bump-v2-lightbox *,ytm-consent-bump-v2-renderer *)){color:${c.text}!important}
.ytSpecButtonShapeNextHost :is(span,yt-formatted-string),yt-button-shape button :is(span,yt-formatted-string){color:inherit!important}
:is(.ytSpecButtonShapeNextFilled,.ytSpecButtonShapeNextFilledBlue,.yt-spec-button-shape-next--filled,.yt-spec-button-shape-next--call-to-action):not(ytd-consent-bump-v2-lightbox *,ytm-consent-bump-v2-renderer *){background:${c.accent}!important;color:${actionText}!important}
ytd-feed-nudge-renderer,ytd-feed-nudge-renderer #dismissible,ytd-feed-nudge-renderer #content-wrapper,ytd-expandable-metadata-renderer #header,ytd-expandable-metadata-renderer #expanded{background:${surface}!important;color:${c.text}!important;border-radius:${skin.layout.radius}px!important}
ytd-guide-renderer svg path,ytd-mini-guide-renderer svg path,ytd-masthead #guide-button svg path,ytd-masthead #end yt-icon svg path,ytd-masthead #search-icon-legacy svg path{fill:${c.text}!important}
ytd-masthead #logo svg{color:${c.text}!important}
ytd-masthead #logo-icon [fill="#282828"],ytd-masthead #logo-icon [fill="#212121"],ytd-masthead #logo-icon [fill="#0F0F0F"],ytd-masthead #logo-icon [fill="#0f0f0f"],ytd-masthead #logo-icon [fill="#000000"],ytd-masthead #logo-icon [fill="#000"],ytd-masthead #logo-icon [fill="black"]{fill:${c.text}!important}

ytd-popup-container tp-yt-paper-listbox,yt-multi-page-menu-renderer,yt-confirm-dialog-renderer,yt-about-this-ad-renderer,.ytp-popup,.ytp-settings-menu{background:${surface}!important;color:${c.text}!important;border-radius:${skin.layout.radius}px!important;backdrop-filter:${blur}!important}
tp-yt-paper-tooltip #tooltip{background:${c.surface}!important;color:${c.text}!important}
ytd-masthead #logo, ytd-topbar-logo-renderer a#logo{pointer-events:auto!important;cursor:pointer!important;position:relative;z-index:1}
ytd-topbar-logo-renderer #logo :is(svg,yt-icon,#logo-icon){pointer-events:none!important}
ytd-masthead :is(#guide-button,#end button,#end a),.ytp-chrome-top :is(button,a){background:color-mix(in srgb,${c.surface} 92%,transparent)!important;color:${c.text}!important;border-radius:8px!important;box-shadow:0 1px 5px #0008;outline:1px solid color-mix(in srgb,${c.text} 24%,transparent);outline-offset:-1px}
#description a,yt-attributed-string a,ytcp-app a{color:${c.accent}!important}
#logo-icon [fill="#FF0000"],#logo-icon [fill="#ff0000"]{fill:${c.accent}!important}
.ytp-play-progress,.ytp-scrubber-button,.ytp-volume-slider-handle:before,.ytp-menuitem[aria-checked=true] .ytp-menuitem-toggle-checkbox{background:${c.accent}!important}
.ytp-chapter-hover-container:hover,.ytp-chapter-title-content{color:${c.text}!important}
${art.youtubeLogo?'ytd-topbar-logo-renderer #logo{background:var(--yte-youtubeLogo) left center/contain no-repeat!important;min-width:90px}ytd-topbar-logo-renderer #logo #logo-icon{opacity:0!important}':''}
${art.youtubeMenu?'ytd-masthead #guide-button yt-icon{background:var(--yte-youtubeMenu) center/contain no-repeat!important}ytd-masthead #guide-button yt-icon svg{opacity:0!important}':''}
${art.youtubeSearch?'yt-searchbox .ytSearchboxComponentSearchButton{background-image:var(--yte-youtubeSearch)!important;background-position:center!important;background-size:24px 24px!important;background-repeat:no-repeat!important}yt-searchbox .ytSearchboxComponentSearchButton svg{opacity:0!important}ytd-searchbox #search-icon-legacy yt-icon{background:var(--yte-youtubeSearch) center/contain no-repeat!important}ytd-searchbox #search-icon-legacy yt-icon svg{opacity:0!important}':''}
${art.youtubeLike?'like-button-view-model .ytSpecButtonShapeNextIcon{background:var(--yte-youtubeLike) center/contain no-repeat!important}like-button-view-model .ytSpecButtonShapeNextIcon svg{opacity:0!important}#segmented-like-button yt-icon{background:var(--yte-youtubeLike) center/contain no-repeat!important}#segmented-like-button yt-icon svg{opacity:0!important}':''}
${art.youtubeSubscribe?'ytd-subscribe-button-renderer button,subscribe-button-view-model button,yt-subscribe-button-view-model button{background-image:var(--yte-youtubeSubscribe)!important;background-size:cover!important;background-position:center!important}':''}
${visualEffectStyles(appearance,true)}
${playlistStyles(appearance)}
${channel?`ytd-c4-tabbed-header-renderer #channel-header-container,:is(yt-page-header-renderer,ytd-page-header-renderer) :is(.page-header-view-model-wiz__page-header-content,.ytPageHeaderViewModelContent){background:${channel.background}!important;backdrop-filter:${channel.filter}!important;border-radius:${skin.layout.radius}px!important;box-shadow:inset 0 1px 0 rgb(255 255 255 / ${channel.highlight}),0 8px 25px rgb(0 0 0 / ${channel.shadow})!important}`:''}
${skin.youtubeCss??''}
#cinematics,.ytp-ambient-mode{display:none!important}`;
}
