// @ts-nocheck
import { ResilientAudioHaptics } from './ResilientTimerCore.js';
/**
 * Adaptador de Áudio e Feedback Háptico (Fit Smart)
 * Delega ao núcleo compartilhado ResilientAudioHaptics (AudioContext desbloqueado + vibração).
 */
export class WebAudioAdapter {
    static unlock() {
        return ResilientAudioHaptics.unlock();
    }
    static beep() {
        ResilientAudioHaptics.playAlert({
            frequencies: [880, 880, 1174.66],
            pattern: [200, 100, 200, 100, 300]
        });
    }
}
