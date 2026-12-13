import { createPlayer, orientationLockFeature } from "@videojs/html";
import { NeutralVideoSkinElement, videoFeatures } from "@videojs/html/video";

// Keep the packaged controls and native iOS fullscreen fallback. The standard
// video preset does not include orientation locking.
const { PlayerElement } = createPlayer({ features: [...videoFeatures, orientationLockFeature] });
export type YtvVideoPlayerElement = InstanceType<typeof PlayerElement>;

if (!customElements.get("ytv-video-player")) customElements.define("ytv-video-player", PlayerElement);

// Customize the packaged skin through its public template extension point.
// Limit contrast treatment to the bottom controls when visible. Set the token on the skin
// container because its theme overrides values inherited from the outer host.
class YtvVideoSkinElement extends NeutralVideoSkinElement {
  static override template = (() => {
    const template = NeutralVideoSkinElement.template!.cloneNode(true) as HTMLTemplateElement;
    const container = template.content.firstElementChild as HTMLElement;
    container.style.setProperty("--media-controls-gradient",
      "linear-gradient(to top, rgb(0 0 0 / 72%), rgb(0 0 0 / 45%) 45px, transparent 98px)");
    container.style.setProperty("--media-shadow-current-color", "rgb(0 0 0 / 70%)");
    // The app owns recovery, including retry and switching to another source.
    container.querySelector('media-error-dialog')?.remove();
    // A slotted header shares the skin's visibility state, including taps, keyboard focus and pause.
    const heading = document.createElement('slot');
    heading.name = 'fullscreen-heading';
    container.append(heading);
    // Paint above the media, below the controls, including in fullscreen.
    const masks = document.createElement('slot');
    masks.name = 'masks';
    container.querySelector('slot:not([name])')!.after(masks);
    // Use the SDK recognizer so a double tap does not also trigger a single tap.
    // Mouse regions keep their packaged seek/fullscreen actions.
    for (const gesture of template.content.querySelectorAll('media-gesture[type="doubletap"]')) gesture.setAttribute('pointer', 'mouse');
    const touchPause = document.createElement('media-gesture');
    touchPause.setAttribute('type', 'doubletap');
    touchPause.setAttribute('action', 'togglePaused');
    touchPause.setAttribute('pointer', 'touch');
    container.append(touchPause);
    const enhancementSlot = document.createElement('slot');
    enhancementSlot.name = 'enhancement';
    template.content.querySelector('.video-controls-end')!.prepend(enhancementSlot);
    const settingsSlot = document.createElement('slot');
    settingsSlot.name = 'picture-settings';
    const settingsMenu = template.content.querySelector('media-menu')!;
    settingsMenu.classList.add('ytv-settings-menu');
    settingsMenu.querySelector('media-menu-content')!.prepend(settingsSlot);
    const popupLayout = document.createElement('style');
    popupLayout.textContent = `
      :host(:not([data-recovering])) .media-container:not([data-controls-visible]) slot[name="fullscreen-heading"],
      :host([data-recovering]) media-controls,
      :host([data-recovering]) .video-status-indicators,
      :host([data-recovering]) media-gesture { display: none; }
      :host([data-editing]) media-controls,
      :host([data-editing]) .video-status-indicators,
      :host([data-editing]) media-gesture { visibility: hidden; pointer-events: none; }
      .ytv-settings-menu { min-width: min(220px, calc(100vw - 24px)); max-width: calc(100vw - 24px); }
      .media-container:fullscreen .ytv-settings-menu {
        position: fixed !important;
        inset: auto 12px 60px auto !important;
        max-height: calc(100dvh - 80px);
        overflow-y: auto;
      }
    `;
    template.content.append(popupLayout);
    // Desktop uses the SDK slider inline. Mobile adjusts volume with gestures.
    const volumePopup = template.content.querySelector('media-volume-popover')!;
    const volume = volumePopup.querySelector('media-volume-slider')!;
    template.content.querySelector('media-mute-button')!.removeAttribute('commandfor');
    volume.setAttribute('label', '音量');
    volume.append(document.createElement('media-slider-value'));
    volumePopup.replaceWith(volume);
    const volumeLayout = document.createElement('style');
    volumeLayout.textContent = `
      .video-controls-start .media-volume-slider[data-orientation="horizontal"] {
        flex: none;
        width: clamp(56px, 18cqw, 96px);
        min-width: 0;
        --media-slider-height: 40px;
        touch-action: none;
      }
      :host([data-mobile]) .video-controls-start media-mute-button,
      :host([data-mobile]) .video-controls-start media-mute-button + media-tooltip,
      :host([data-mobile]) .video-controls-start media-volume-slider,
      .media-volume-slider[hidden] { display: none; }
      .media-volume-slider media-slider-value {
        position: absolute;
        bottom: 100%;
        left: 50%;
        transform: translateX(-50%);
        padding: 4px 8px;
        border-radius: 6px;
        background: rgb(0 0 0 / 78%);
        color: white;
        font: 500 13px/1.4 system-ui, sans-serif;
        font-variant-numeric: tabular-nums;
        pointer-events: none;
        visibility: hidden;
      }
      .media-volume-slider:is(:active, [data-dragging], :has(:focus-visible)) media-slider-value {
        visibility: visible;
      }
      @container media-root (width < 42rem) {
        .media-volume-slider media-slider-value { bottom: calc(100% + 30px); }
      }
      @media (hover: hover) {
        .media-volume-slider:hover media-slider-value { visibility: visible; }
      }
    `;
    template.content.append(volumeLayout);
    const play = template.content.querySelector('.video-controls-start media-play-button')!;
    const next = document.createElement('slot');
    next.name = 'next-episode';
    play.after(next);
    const episodeSlot = document.createElement('slot');
    episodeSlot.name = 'episodes-control';
    template.content.querySelector('.video-controls-end')!.prepend(episodeSlot);
    return template;
  })();
}
if (!customElements.get("ytv-video-skin")) customElements.define("ytv-video-skin", YtvVideoSkinElement);
