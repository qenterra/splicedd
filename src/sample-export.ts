import * as wav from "node-wav";

import { AudioFormat, CompressionPreset, ProcessingMode } from "./config";
import { isVerbose, LogSpan } from "./log";
import { encodeLossless, restoreSample } from "./native";
import { SpliceSample } from "./splice/api";
import { getMp3SampleRate, MP3_START_DELAY } from "./splice/decoder";

function findOnset(channel: Float32Array, sampleRate: number) {
  const head = channel.subarray(0, sampleRate);
  const peak = head.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  return { peak, onset: head.findIndex(x => Math.abs(x) >= peak * 0.1) };
}

/** Converts a downloaded preview to WAV using the same processing mode for single samples and packs. */
async function encodeWav(
  mp3: Uint8Array<ArrayBuffer>, sample: SpliceSample, mode: ProcessingMode, span: LogSpan
): Promise<Uint8Array> {
  if (mode == "accurate") {
    try {
      const restored = await restoreSample(
        mp3, sample.duration, sample.asset_category_slug == "loop" ? sample.bpm : null
      );

      span.step("restored", { bytes: restored.byteLength });
      return restored;
    }
    catch (err) {
      span.log("warn", "couldn't restore the sample - decoding it as-is", { err });
    }
  }

  // decodeAudioData resamples to the context's rate, so decode at the MP3's own rate.
  const sampleRate = getMp3SampleRate(mp3) ?? 44100;
  const actx = new OfflineAudioContext(1, 1, sampleRate);
  // decodeAudioData detaches its input. Keep the original for playback and retries.
  span.log("debug", "decoding", { sampleRate, mp3Bytes: mp3.byteLength });
  const samples = await actx.decodeAudioData(mp3.buffer.slice(0));

  const expectedLength = Math.round((sample.duration / 1000) * samples.sampleRate);
  span.step("decoded MP3", {
    length: samples.length,
    expectedLength,
    excess: samples.length - expectedLength,
    channels: samples.numberOfChannels,
    sampleRate: samples.sampleRate,
    pcmBytes: samples.length * samples.numberOfChannels * 4
  });

  if (isVerbose()) {
    span.log("debug", "onset before trimming", {
      channels: Array.from(
        { length: samples.numberOfChannels },
        (_, i) => findOnset(samples.getChannelData(i), samples.sampleRate)
      ),
      mp3StartDelay: MP3_START_DELAY
    });
  }

  const trim = mode != "classic";
  const channels: Float32Array[] = [];

  for (let i = 0; i < samples.numberOfChannels; i++) {
    const chan = samples.getChannelData(i);
    const start = trim ? MP3_START_DELAY : 0;
    const end = trim ? expectedLength + start : chan.length;
    channels.push(chan.subarray(start, end));

    span.log("debug", "trimmed channel", {
      channel: i, start, end, available: chan.length, resultLength: channels[i].length
    });

    if (end > chan.length) {
      span.log("warn", "the decoded audio is shorter than expected", {
        channel: i, missingSamples: end - chan.length
      });
    }
  }

  const encoded = wav.encode(channels as unknown as ArrayBuffer[], {
    bitDepth: 16,
    sampleRate: samples.sampleRate
  });
  span.step("encoded WAV", { bytes: encoded.byteLength, channels: channels.length });
  return encoded;
}

/** MP3 preserves the source preview; lossless formats encode the processed PCM. */
export async function encodeSample(mp3: Uint8Array<ArrayBuffer>, sample: SpliceSample,
  mode: ProcessingMode, span: LogSpan, format: AudioFormat = "wav", preset: CompressionPreset = "balanced"): Promise<Uint8Array> {
  if (format == "mp3") return mp3;
  const wav = await encodeWav(mp3, sample, mode, span);
  return format == "wav" ? wav : await encodeLossless(wav, format, preset);
}
