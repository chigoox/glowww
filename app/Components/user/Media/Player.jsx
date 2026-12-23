import { videoOf } from '@/lib/videoLinks';

// Plays a YouTube or Vimeo link, or a video file, filling whatever it's put in.
// `still` is for the editor, where a chosen video has to be moved rather than played.
export default function Player({ src, title, autoplay = false, controls = true, loop = false, muted = false, preload = 'metadata', poster, look = {}, still = false }) {
  const video = videoOf(src, { autoplay, controls, loop, muted });
  if (!video) return null;
  const style = { width: '100%', height: '100%', border: 'none', borderRadius: 'inherit', display: 'block', ...look, ...(still && { pointerEvents: 'none' }) };
  if (video.embed) {
    return (
      <iframe
        src={video.embed} title={title || 'Video'} style={style} loading="lazy" allowFullScreen
        // YouTube refuses to play for a page that won't say where it is.
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      />
    );
  }
  return (
    <video
      src={video.file} title={title || undefined} style={style} controls={controls} loop={loop} preload={preload} poster={poster || undefined}
      // Browsers only let a silent video start by itself, and phones open it full screen unless told not to.
      autoPlay={autoplay} muted={muted || autoplay} playsInline
    />
  );
}
