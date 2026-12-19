#[path = "../src/api/simple.rs"]
#[allow(dead_code)]
mod simple;
use image::{AnimationDecoder, Frame};
use image::codecs::gif::{GifDecoder, GifEncoder};
use std::{fs, io::Cursor, path::PathBuf, process::Command};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = std::env::args_os().skip(1).map(PathBuf::from);
    let originals = args.next().expect("original fixtures directory");
    let output = args.next().expect("output directory");
    fs::create_dir_all(&output)?;
    for name in ["grabby-test.txt", "grabby-test.bin", "grabby-test.pdf", "grabby-test.png"] {
        let p = originals.join(name);
        let data = fs::read(&p)?;
        let hash = Command::new("sha256sum").arg(&p).output()?;
        assert!(hash.status.success());
        let digest = String::from_utf8(hash.stdout)?;
        let digest = digest.split_whitespace().next().unwrap();
        assert_eq!(digest.len(), 64);
        let mut packed = b"GBY1".to_vec();
        for i in (0..64).step_by(2) { packed.push(u8::from_str_radix(&digest[i..i+2], 16)?); }
        packed.extend_from_slice(&data);
        let encoded = simple::encode_chunked_to_zip(name.into(), packed.clone(), 2050, 4, "MEDIUM".into(), 256, 1.65, false);
        assert!(encoded.success, "{}: {:?}", name, encoded.error_msg);
        assert_eq!(encoded.chunk_gifs.len(), 1);
        let gif = &encoded.chunk_gifs[0];
        let decoded = simple::decode_gif_file(gif.clone());
        assert!(decoded.success, "{}: {:?}", name, decoded.error_msg);
        assert_eq!(decoded.filename.as_deref(), Some(name));
        assert_eq!(decoded.file_data.as_deref(), Some(packed.as_slice()));
        fs::write(output.join(format!("{name}.airqr.gif")), gif)?;
        println!("{} bytes={} sha={} total_frames={} min_frames={} frames_used={}", name, data.len(), digest, encoded.total_frames, encoded.min_frames, decoded.frames_processed);
        if name == "grabby-test.txt" {
            assert_eq!(encoded.min_frames, 1);
            let first = GifDecoder::new(Cursor::new(gif.as_slice()))?.into_frames().next().unwrap()?.into_buffer();
            let mut single = Vec::new();
            GifEncoder::new(&mut single).encode_frame(Frame::new(first))?;
            let decoded = simple::decode_gif_file(single.clone());
            assert!(decoded.success, "single-frame decode: {:?}", decoded.error_msg);
            assert_eq!(decoded.filename.as_deref(), Some(name));
            assert_eq!(decoded.file_data.as_deref(), Some(packed.as_slice()));
            fs::write(output.join("one-frame.gif"), single)?;
        }
    }
    Ok(())
}
