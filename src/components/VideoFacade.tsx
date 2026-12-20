"use client";

import { useEffect, useRef, useState } from "react";
import { embedUrl } from "@/lib/videos";

/**
 * A video card that shows a real cover before it loads the player. The cover is
 * the video's own thumbnail; when that cannot be reached the card keeps the
 * platform's own colour and a play mark with the title, so a card is never a
 * black rectangle. Pressing it swaps in the player, so the page stays light
 * until the visitor asks for the video.
 */
export default function VideoFacade({
  id,
  title,
  onEnded,
}: {
  id: string;
  title: string;
  /** Called once the player reports the video reached its end. */
  onEnded?: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [thumb, setThumb] = useState(true);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const ended = useRef(false);

  // YouTube's player talks to the page through postMessage: the page says it is
  // listening, and the player answers with state changes. State 0 is "ended",
  // which is the moment the lesson counts as watched.
  useEffect(() => {
    if (!playing || !onEnded) return;
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      let data: { event?: string; info?: number } | null = null;
      try {
        data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!data || data.event !== "onStateChange") return;
      if (data.info !== 0 || ended.current) return;
      ended.current = true;
      onEnded();
    };
    window.addEventListener("message", onMessage);
    const ping = window.setInterval(() => {
      frame.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: "jc-player", channel: "widget" }),
        "*",
      );
    }, 1200);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(ping);
    };
  }, [playing, onEnded]);

  if (playing) {
    return (
      <div className="video-frame">
        <iframe
          ref={frame}
          src={`${embedUrl(id)}?autoplay=1&enablejsapi=1&rel=0`}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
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
