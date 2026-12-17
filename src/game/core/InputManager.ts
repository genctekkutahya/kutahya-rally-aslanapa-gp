import { VehicleInput } from '../physics/VehiclePhysics';

export interface TouchInputState {
  left: boolean;
  right: boolean;
  gas: boolean;
  brake: boolean;
  drift: boolean;
  nitro: boolean;
  horn: boolean;
  flash: boolean;
}

export interface InputCallbacks {
  onCycleCamera: () => void;
  onCycleWeather?: () => void;
  onResetToRoad: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onTitleStartKey: () => void;
  onFirstUserGesture: () => void;
}

/**
 * Unified keyboard + touch input hub with focus-loss key release hygiene
 * and edge-triggered one-shot shortcuts.
 */
export class InputManager {
  private readonly keys = new Set<string>();
  private readonly callbacks: InputCallbacks;
  private touch: TouchInputState = {
    left: false,
    right: false,
    gas: false,
    brake: false,
    drift: false,
    nitro: false,
    horn: false,
    flash: false,
  };
  private isTitlePhase = true;
  private isPausedPhase = false;
  private isModalOpen = false;
  private smoothSteer = 0;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    window.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
  }

  public setContextState(isTitlePhase: boolean, isModalOpen: boolean, isPausedPhase = false): void {
    this.isTitlePhase = isTitlePhase;
    this.isModalOpen = isModalOpen;
    this.isPausedPhase = isPausedPhase;
  }

  public setTouchControl<K extends keyof TouchInputState>(key: K, pressed: boolean): void {
    this.touch[key] = pressed;
    if (pressed) {
      this.callbacks.onFirstUserGesture();
    }
  }

  public clearAll(): void {
    this.keys.clear();
    this.touch = {
      left: false,
      right: false,
      gas: false,
      brake: false,
      drift: false,
      nitro: false,
      horn: false,
      flash: false,
    };
    this.smoothSteer = 0;
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private handlePointerDown = (): void => {
    this.callbacks.onFirstUserGesture();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.callbacks.onFirstUserGesture();
    if (this.isTypingTarget(e.target)) return;

    // While a modal overlay (Garage, Settings, Leaderboard) is open, let native <dialog> handle Escape/Tab/Enter
    // and never trigger driving inputs or unpause the underlying race!
    if (this.isModalOpen) {
      return;
    }

    const code = e.code;

    // Prevent browser scrolling on driving keys
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (this.isTitlePhase && !this.isModalOpen) {
      if ((code === 'Enter' || code === 'Space') && !e.repeat) {
        this.callbacks.onTitleStartKey();
        return;
      }
    }

    if (!e.repeat) {
      if (code === 'KeyC') {
        this.callbacks.onCycleCamera();
      } else if (code === 'KeyV') {
        this.callbacks.onCycleWeather?.();
      } else if (code === 'KeyR') {
        this.callbacks.onResetToRoad();
      } else if (code === 'Escape' || code === 'KeyP') {
        // When PauseModal's native <dialog> is already open, let <dialog> handle Escape natively;
        // when entering Pause from active play, call preventDefault() so React 19's synchronous
        // discrete-event mount of <dialog>.showModal() isn't immediately dismissed by Chromium's CloseWatcher!
        if (this.isPausedPhase && code === 'Escape') {
          return;
        }
        e.preventDefault();
        this.callbacks.onTogglePause();
      } else if (code === 'KeyM') {
        this.callbacks.onToggleMute();
      }
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.clearAll();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.clearAll();
    }
  };

  public getVehicleInput(dt: number): VehicleInput {
    if (this.isModalOpen) {
      return { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
    }
    const throttle =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.gas ? 1 : 0;
    const brake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.brake ? 1 : 0;

    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touch.left;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touch.right;

    const rawSteer = (right ? 1 : 0) - (left ? 1 : 0);
    const rate = rawSteer !== 0 ? 11.5 : 14.0;
    this.smoothSteer += (rawSteer - this.smoothSteer) * Math.min(1, rate * dt);
    if (Math.abs(this.smoothSteer) < 0.01 && rawSteer === 0) {
      this.smoothSteer = 0;
    }

    const handbrake = this.keys.has('Space') || this.touch.drift;
    const nitro =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touch.nitro;

    return {
      throttle,
      brake,
      steer: this.smoothSteer,
      handbrake,
      nitro,
    };
  }

  public isHornPressed(): boolean {
    if (this.isModalOpen || this.isTitlePhase || this.isPausedPhase) return false;
    return this.keys.has('KeyH') || this.touch.horn;
  }

  public isHighBeamFlashPressed(): boolean {
    if (this.isModalOpen || this.isTitlePhase || this.isPausedPhase) return false;
    return this.keys.has('KeyF') || this.touch.flash;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('pointerdown', this.handlePointerDown);
  }
}
