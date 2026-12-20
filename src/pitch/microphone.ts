// The real pitch source: microphone → AudioWorklet (YIN) → frames for the UI.

import type { AnalysisMessage } from "./analysis-message";
import { PITCH_PROCESSOR_NAME } from "./analysis-message";
import pitchWorkletUrl from "./pitch-worklet.ts?worker&url";
import { type MicPermission, PermissionDeniedError, type PitchFrame, type PitchSource } from "./types";

/**
 * Raw signal: the browser's voice processing would filter, gate, and
 * re-level the sound, which distorts a tuner's reading.
 */
const MICROPHONE_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 1,
};

/** Everything one run of the tuner holds on to, so `stop()` can release it. */
interface Session {
  cancelled: boolean;
  context: AudioContext;
  stream?: MediaStream;
  node?: AudioWorkletNode;
}

export function createMicrophoneSource(): PitchSource {
  let session: Session | null = null;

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
      microphone.connect(node);
      // The node outputs silence; connecting it to the speakers makes every
      // browser actually run it.
      node.connect(current.context.destination);
      await current.context.resume();
    },

    stop() {
      if (session) release(session);
      session = null;
    },
  };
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
