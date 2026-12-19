"use client";

import { useState } from "react";
import { embedUrl } from "@/lib/videos";

/**
 * A video card that shows a real cover before it loads the player. The cover is
 * the video's own thumbnail; when that cannot be reached the card keeps the
 * platform's own colour and a play mark with the title, so a card is never a
 * black rectangle. Pressing it swaps in the player, so the page stays light
 * until the visitor asks for the video.
 */
export default function VideoFacade({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const [thumb, setThumb] = useState(true);

  if (playing) {
    return (
      <div className="video-frame">
        <iframe
          src={embedUrl(id)}
          title={title}
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <button type="button" className="video-poster" onClick={() => setPlaying(true)} aria-label={`تشغيل ${title}`}>
      {thumb ? (
        <img
          src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
          alt=""
          loading="lazy"
          onError={() => setThumb(false)}
        />
      ) : null}
      <span className="video-poster-shade" aria-hidden="true" />
      <span className="video-poster-play" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>
      <span className="video-poster-title">{title}</span>
    </button>
  );
}
