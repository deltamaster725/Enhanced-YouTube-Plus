import type {Appearance} from './appearance-model';
import {contrastRatio,readableText} from './colors';
/** Mixes and ordinary playlists share the native playlist panel. Keep its layout and actions. */
export function playlistStyles(appearance:Appearance){
 if(!appearance.enabled||!appearance.skin.site?.enabled)return '';
 const c=appearance.skin.colors,radius=appearance.skin.layout.radius,focus=contrastRatio(c.accent,c.surface)>=3?c.accent:readableText(c.surface);
 return `
ytd-playlist-panel-renderer{color:${c.text}!important;max-width:100%;min-width:0;--yt-spec-text-primary:${c.text}!important;--yt-spec-text-secondary:${c.muted}!important;--yt-endpoint-color:${c.text}!important;--yt-endpoint-hover-color:${c.accent}!important}
ytd-playlist-panel-renderer #container{border-radius:${radius}px!important;box-sizing:border-box;max-width:100%}
ytd-playlist-panel-renderer .header,ytd-playlist-panel-renderer #content-header,ytd-playlist-panel-renderer #items{background:transparent!important;color:${c.text}!important}
ytd-playlist-panel-renderer .header{border-radius:${radius}px ${radius}px 0 0!important}
ytd-playlist-panel-renderer #items{min-width:0;box-sizing:border-box;overflow-x:hidden!important}
ytd-playlist-panel-renderer ytd-playlist-panel-video-renderer{background:transparent!important;color:${c.text}!important;box-sizing:border-box;min-width:0}
ytd-playlist-panel-renderer ytd-playlist-panel-video-renderer:hover{background:color-mix(in srgb,${c.accent} 10%,transparent)!important}
ytd-playlist-panel-renderer ytd-playlist-panel-video-renderer[selected]{background:color-mix(in srgb,${c.accent} 18%,transparent)!important;box-shadow:inset 3px 0 ${c.accent}}
ytd-playlist-panel-renderer :is(#video-title,.title,#title){color:${c.text}!important}
ytd-playlist-panel-renderer :is(#publisher-container,#byline-container,.byline,#video-count){color:${c.muted}!important}
ytd-playlist-panel-renderer button,ytd-playlist-panel-renderer button yt-icon{color:${c.text}!important}
ytd-playlist-panel-renderer ytd-playlist-panel-video-renderer[selected] #index{color:${c.accent}!important}
ytd-playlist-panel-renderer a:focus-visible{outline:3px solid ${focus}!important;outline-offset:-3px!important}
#movie_player.ytp-fullscreen,#movie_player:fullscreen{border-radius:0!important}
`;
}
