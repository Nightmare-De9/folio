import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, Mic, Play, Square, Trash2 } from 'lucide-react';
import { AudioClip, Page } from '../../types/folio';

interface AudioNotesPanelProps {
  page: Page;
  onUpdatePage: (pageId: string, updater: (p: Page) => Page) => void;
}

export const AudioNotesPanel: React.FC<AudioNotesPanelProps> = ({ page, onUpdatePage }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveMarkers, setLiveMarkers] = useState<{ id: string; timestampMs: number; label: string }[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTsRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const formatDuration = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const startRecording = async () => {
    setErrorMsg(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMsg('Audio recording is not supported in this browser context.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      setLiveMarkers([]);
      startTsRef.current = Date.now();
      setElapsedMs(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const durationMs = Date.now() - startTsRef.current;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const clip: AudioClip = {
            id: `aud_${Date.now()}`,
            title: `Voice Note · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            dataUrl,
            durationMs,
            createdAt: Date.now(),
            transcript: '',
            markers: liveMarkers,
          };
          onUpdatePage(page.id, (p) => ({
            ...p,
            audioClips: [clip, ...p.audioClips],
          }));
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - startTsRef.current);
      }, 200);
    } catch {
      setErrorMsg('Microphone permission denied or unavailable.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const addLiveMarker = () => {
    const ts = Date.now() - startTsRef.current;
    setLiveMarkers((prev) => [
      ...prev,
      { id: `mk_${Date.now()}`, timestampMs: ts, label: `Note cue @ ${formatDuration(ts)}` },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold">Voice & Lecture Recorder</div>
            <div className="font-mono-tabular text-[11px] text-[var(--folio-ink-muted)]">
              {isRecording ? `Recording · ${formatDuration(elapsedMs)}` : 'Timestamped to current page'}
            </div>
          </div>
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Mic className="h-3.5 w-3.5" />
              Record
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={addLiveMarker}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
                title="Drop timestamp marker"
              >
                <Bookmark className="h-3 w-3" /> Cue
              </button>
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
              >
                <Square className="h-3 w-3" /> Stop
              </button>
            </div>
          )}
        </div>
        {errorMsg && <p className="mt-2 text-xs text-red-600">{errorMsg}</p>}
      </div>

      {page.audioClips.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--folio-border)] p-4 text-center text-xs text-[var(--folio-ink-muted)]">
          No audio recordings on this page yet. Record a lecture or voice memo with synced timestamp cues.
        </div>
      ) : (
        <div className="space-y-3">
          {page.audioClips.map((clip) => (
            <div key={clip.id} className="rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="truncate text-xs font-semibold">{clip.title}</div>
                <div className="flex items-center gap-1">
                  <span className="font-mono-tabular text-[11px] text-[var(--folio-ink-muted)]">
                    {formatDuration(clip.durationMs)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePage(page.id, (p) => ({
                        ...p,
                        audioClips: p.audioClips.filter((c) => c.id !== clip.id),
                      }))
                    }
                    className="rounded p-1 text-[var(--folio-ink-muted)] hover:text-red-600"
                    aria-label="Delete clip"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {clip.dataUrl && (
                <audio
                  ref={(el) => {
                    audioRefs.current[clip.id] = el;
                  }}
                  controls
                  src={clip.dataUrl}
                  className="mb-2 h-8 w-full"
                />
              )}

              {clip.markers.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {clip.markers.map((mk) => (
                    <button
                      key={mk.id}
                      type="button"
                      onClick={() => {
                        const aud = audioRefs.current[clip.id];
                        if (aud) {
                          aud.currentTime = mk.timestampMs / 1000;
                          aud.play().catch(() => {});
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-2 py-0.5 font-mono-tabular text-[10px] text-[var(--folio-accent)] hover:bg-[var(--folio-surface-alt)]"
                    >
                      <Play className="h-2.5 w-2.5" />
                      {formatDuration(mk.timestampMs)} · {mk.label}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--folio-ink-muted)]">
                  Searchable Transcript / Notes
                </label>
                <textarea
                  rows={2}
                  value={clip.transcript}
                  placeholder="Add or paste transcript for universal search..."
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdatePage(page.id, (p) => ({
                      ...p,
                      audioClips: p.audioClips.map((c) => (c.id === clip.id ? { ...c, transcript: val } : c)),
                    }));
                  }}
                  className="w-full rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2 text-xs outline-none focus:border-[var(--folio-accent)]"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
