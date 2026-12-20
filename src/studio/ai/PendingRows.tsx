/** Progress rows for a design's running jobs; each saves its image when it finishes. */
import React from 'react';
import { AiDesign, useStudio } from './store';
import { JobRow, Look } from './ui';

export function PendingRows({ d, look, target }: { d: AiDesign; look: Look; target: 'design' | 'tryon' }) {
  const finish = useStudio((s) => s.finish);
  return (
    <>
      {(d.pending ?? []).filter((p) => p.target === target).map((p) => (
        <JobRow key={p.jobId} look={look} jobId={p.jobId} label={p.label} onDone={(out) => finish(d.id, p.jobId, out)} onFail={() => finish(d.id, p.jobId)} />
      ))}
    </>
  );
}
