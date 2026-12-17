use std::io::{Cursor, Seek, SeekFrom, Write};
use std::sync::{Arc, Mutex};
use tauri::ipc::{Request, Response};
use crate::files::read_body;

#[derive(Clone, Default)]
struct SharedBuffer(Arc<Mutex<Cursor<Vec<u8>>>>);
impl Write for SharedBuffer {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> { self.0.lock().unwrap().write(buf) }
    fn flush(&mut self) -> std::io::Result<()> { self.0.lock().unwrap().flush() }
}
impl Seek for SharedBuffer {
    fn seek(&mut self, pos: SeekFrom) -> std::io::Result<u64> { self.0.lock().unwrap().seek(pos) }
}
impl wavpack::WavpackWrite for SharedBuffer {}

fn encode(wav: &[u8], format: &str, preset: &str) -> Result<Vec<u8>, String> {
    let mut reader = hound::WavReader::new(Cursor::new(wav)).map_err(|e| e.to_string())?;
    let spec = reader.spec();
    if spec.sample_format != hound::SampleFormat::Int || !matches!(spec.bits_per_sample, 16 | 24) {
        return Err("Unsupported PCM format".into());
    }
    let mut samples = reader.samples::<i32>().collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?;
    let (flac_level, wavpack_flags) = match preset {
        "fast" => (1, 0x200),
        "balanced" => (5, 0),
        "small" => (8, 0x800),
        _ => return Err("Unsupported compression preset".into()),
    };
    match format {
        "flac" => {
            let mut encoder = rusty_flac::Encoder::new(spec.sample_rate, spec.channels.into(), spec.bits_per_sample.into())
                .map_err(|e| format!("FLAC configuration: {e:?}"))?;
            encoder.set_compression_level(flac_level);
            encoder.push_interleaved(&samples).map_err(|e| format!("FLAC encoding: {e:?}"))?;
            Ok(encoder.finish())
        }
        "wv" => {
            let buffer = SharedBuffer::default();
            let mut writer = wavpack::WavpackWriter::with_writer(buffer.clone())
                .add_bits_per_sample(spec.bits_per_sample.into())
                .add_bytes_per_sample((spec.bits_per_sample / 8).into())
                .add_num_channels(spec.channels.into()).add_sample_rate(spec.sample_rate as i32)
                .add_channel_mask(match spec.channels { 1 => 4, 2 => 3, _ => 0 })
                .add_flags(wavpack_flags).build().map_err(|e| format!("WavPack setup: {e:?}"))?;
            writer.pack_samples(&mut samples).map_err(|e| format!("WavPack encoding: {e:?}"))?;
            writer.close().map_err(|e| format!("WavPack finalization: {e:?}"))?;
            drop(writer);
            let result = buffer.0.lock().unwrap().get_ref().clone();
            Ok(result)
        },
        _ => Err("Unsupported audio format".into()),
    }
}

#[tauri::command]
pub async fn encode_lossless(request: Request<'_>) -> Result<Response, String> {
    let format = request.headers().get("audio-format").and_then(|v| v.to_str().ok()).ok_or("Missing audio format")?;
    let preset = request.headers().get("compression-preset").and_then(|v| v.to_str().ok()).ok_or("Missing compression preset")?;
    let data = read_body(&request)?;
    Ok(Response::new(encode(&data, format, preset)?))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    struct Reader(Cursor<Vec<u8>>);
    impl Read for Reader { fn read(&mut self, b: &mut [u8]) -> std::io::Result<usize> { self.0.read(b) } }
    impl Seek for Reader { fn seek(&mut self, p: SeekFrom) -> std::io::Result<u64> { self.0.seek(p) } }
    impl wavpack::WavpackRead for Reader { fn stream_length(&mut self) -> Option<u64> { Some(self.0.get_ref().len() as u64) } }

    #[test]
    fn lossless_presets_preserve_pcm() {
        for bits in [16, 24] {
            let samples: Vec<i32> = (0..4096).map(|i| if bits == 24 {
                (i * 4301 % 16_000_000) - 8_000_000
            } else { (i * 43 % 28000) - 14000 }).collect();
            let mut wav = Cursor::new(Vec::new());
            {
                let spec = hound::WavSpec { channels: 2, sample_rate: 44100, bits_per_sample: bits, sample_format: hound::SampleFormat::Int };
                let mut writer = hound::WavWriter::new(&mut wav, spec).unwrap();
                for sample in &samples { writer.write_sample(*sample).unwrap(); }
                writer.finalize().unwrap();
            }
            for preset in ["fast", "balanced", "small"] {
                let flac = encode(wav.get_ref(), "flac", preset).unwrap();
                let (_, planes) = rusty_flac::decode(&flac).unwrap();
                let interleaved: Vec<i32> = (0..samples.len()/2).flat_map(|i| [planes[0][i], planes[1][i]]).collect();
                assert_eq!(interleaved, samples);
                let wv = encode(wav.get_ref(), "wv", preset).unwrap();
                let mut reader = wavpack::WavpackReader::with_reader(Reader(Cursor::new(wv))).build().unwrap();
                let mut decoded = vec![0; samples.len()];
                assert_eq!(reader.unpack_samples(&mut decoded).unwrap() as usize, samples.len()/2);
                assert_eq!(decoded, samples);
            }
        }
    }
}
