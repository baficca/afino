// The real pitch source: microphone → AudioWorklet (YIN) → frames for the UI.

import type { AnalysisMessage } from "./analysis-message";
import { PITCH_PROCESSOR_NAME } from "./analysis-message";
import pitchWorkletUrl from "./pitch-worklet.ts?worker&url";
import {
  type AnalysisRequest,
  type InputProcessing,
  type MicPermission,
  NO_ANALYSIS,
  PermissionDeniedError,
  type PitchFrame,
  type PitchSource,
} from "./types";

/**
 * Raw signal: the browser's voice processing would filter, gate, and
 * re-level the sound, which distorts a tuner's reading. Each one is turned
 * off. `voiceIsolation` (Safari, recent Chrome) isn't in TypeScript's types yet.
 */
const VOICE_PROCESSING_OFF = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  voiceIsolation: false,
} as MediaTrackConstraints;

const MICROPHONE_CONSTRAINTS: MediaTrackConstraints = { ...VOICE_PROCESSING_OFF, channelCount: 1 };
const VOICE_PROCESSING_NAMES = ["echoCancellation", "noiseSuppression", "autoGainControl", "voiceIsolation"] as const;

/** Everything one run of the tuner holds on to, so `stop()` can release it. */
interface Session {
  cancelled: boolean;
  context: AudioContext;
  stream?: MediaStream;
  node?: AudioWorkletNode;
}

export function createMicrophoneSource(): PitchSource {
  let session: Session | null = null;
  let inputProcessing: InputProcessing | null = null;
  let analysisRequest: AnalysisRequest = NO_ANALYSIS;

  function release(endedSession: Session) {
    endedSession.cancelled = true;
    for (const track of endedSession.stream?.getTracks() ?? []) track.stop();
    if (endedSession.node) {
      endedSession.node.port.onmessage = null;
      endedSession.node.disconnect();
    }
    if (endedSession.context.state !== "closed") endedSession.context.close();
  }

  return {
    async permission(): Promise<MicPermission> {
      try {
        const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
        return status.state;
      } catch {
        // Some browsers can't query the microphone permission; assume it hasn't been asked yet.
        return "prompt";
      }
    },

    async start(onFrame: (frame: PitchFrame) => void) {
      if (session) release(session);
      // Created before the first await, while the tap still counts as a user
      // gesture, so the browser lets the audio start.
      const current: Session = { cancelled: false, context: new AudioContext() };
      session = current;

      try {
        current.stream = await navigator.mediaDevices.getUserMedia({ audio: MICROPHONE_CONSTRAINTS });
      } catch (error) {
        release(current);
        if (error instanceof DOMException && error.name === "NotAllowedError") throw new PermissionDeniedError();
        throw error;
      }
      if (current.cancelled) return release(current);
      inputProcessing = await turnOffVoiceProcessing(current.stream);
      if (current.cancelled) return release(current);

      // Before loading the worklet, because it may replace the context.
      const microphone = connectMicrophone(current);
      await current.context.audioWorklet.addModule(pitchWorkletUrl);
      if (current.cancelled) return release(current);

      const node = new AudioWorkletNode(current.context, PITCH_PROCESSOR_NAME);
      current.node = node;
      const { sampleRate } = current.context;
      node.port.onmessage = (event: MessageEvent<AnalysisMessage>) => {
        onFrame({ ...event.data, sampleRate, time: performance.now() });
      };
      node.port.postMessage(analysisRequest);
      microphone.connect(node);
      // The node outputs silence; connecting it to the speakers makes every
      // browser actually run it.
      node.connect(current.context.destination);
      await current.context.resume();
    },

    inputProcessing() {
      return inputProcessing;
    },

    requestAnalysis(request) {
      analysisRequest = request;
      session?.node?.port.postMessage(request);
    },

    stop() {
      if (session) release(session);
      session = null;
    },
  };
}

/**
 * The constraints passed to getUserMedia are only preferences, and some
 * browsers keep a filter on anyway. This checks what the track actually
 * does, asks once more for anything still on, and reports the final state.
 */
async function turnOffVoiceProcessing(stream: MediaStream): Promise<InputProcessing> {
  const track = stream.getAudioTracks()[0];
  if (!track) return {};
  const readProcessing = (): InputProcessing => {
    const settings = track.getSettings() as Record<string, unknown>;
    const processing: InputProcessing = {};
    for (const name of VOICE_PROCESSING_NAMES) {
      if (typeof settings[name] === "boolean") processing[name] = settings[name];
    }
    return processing;
  };
  const stillOn = Object.values(readProcessing()).some((isOn) => isOn);
  if (stillOn) {
    try {
      await track.applyConstraints(VOICE_PROCESSING_OFF);
    } catch {
      // The browser can't turn it off; the reported state says so.
    }
  }
  return readProcessing();
}

/**
 * Firefox refuses to connect a microphone whose sample rate differs from
 * the AudioContext's. In that case the context is recreated at the
 * microphone's rate.
 */
function connectMicrophone(current: Session): MediaStreamAudioSourceNode {
  const stream = current.stream as MediaStream;
  try {
    return current.context.createMediaStreamSource(stream);
  } catch (error) {
    const microphoneSampleRate = stream.getAudioTracks()[0]?.getSettings().sampleRate;
    if (!microphoneSampleRate) throw error;
    current.context.close();
    current.context = new AudioContext({ sampleRate: microphoneSampleRate });
    return current.context.createMediaStreamSource(stream);
  }
}
