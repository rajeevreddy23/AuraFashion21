/**
 * Run a paid generation / try-on job and follow it to the end.
 * Price is shown BEFORE starting; the user picks wallet credit or a one-time payment.
 * Money rules: wallet = held at start, refunded by the server if the job fails or is cancelled.
 *              one-time = job waits unpaid; if checkout is closed the job is cancelled and nothing is charged.
 */
import { useEffect, useRef, useState } from 'react';
import { DEMO } from './api';
import { Job, JobRequest, jobsApi, payOnce } from './backend';
import { useApp } from '@/store/useApp';

const demoHolds = new Map<string, string>(); // jobId -> local wallet txn (demo only)

export async function startPaidJob(req: JobRequest, opts: { label: string; price: number; pay: 'wallet' | 'razorpay'; idemKey: string }): Promise<Job> {
  if (DEMO) {
    if (opts.pay === 'wallet') {
      const txn = useApp.getState().reserve(opts.price, opts.label); // throws "Not enough wallet balance"
      const job = await jobsApi.create(req, opts.idemKey);
      demoHolds.set(job.id, txn);
      return job;
    }
    if (!(await payOnce('job', 'demo', opts.label))) throw new Error('Payment cancelled — nothing was charged');
    return jobsApi.create(req, opts.idemKey);
  }
  const job = await jobsApi.create({ ...req, pay_method: opts.pay }, opts.idemKey);
  if (opts.pay === 'razorpay') {
    let paid = false;
    try { paid = await payOnce('job', job.id, opts.label); } catch (e) { await jobsApi.cancel(job.id).catch(() => {}); throw e; }
    if (!paid) { await jobsApi.cancel(job.id).catch(() => {}); throw new Error('Payment cancelled — nothing was charged'); }
  }
  return job;
}

function settleDemo(job: Job) {
  const txn = demoHolds.get(job.id);
  if (!txn) return;
  if (job.status === 'succeeded') useApp.getState().settle(txn, true);
  if (job.status === 'failed' || job.status === 'cancelled') useApp.getState().settle(txn, false);
  if (['succeeded', 'failed', 'cancelled'].includes(job.status)) demoHolds.delete(job.id);
}

/** Polls a job every 2 s. Progress is an estimate from the engine's typical time (shown as "about"). */
export function useJob(jobId: string | null) {
  const [job, setJob] = useState<Job | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(Date.now());
  useEffect(() => {
    if (!jobId) { setJob(null); return; }
    started.current = Date.now();
    let alive = true;
    const tick = async () => {
      try {
        const j = await jobsApi.get(jobId);
        if (!alive) return;
        setJob(j);
        settleDemo(j);
        setElapsed((Date.now() - started.current) / 1000);
        if (!['succeeded', 'failed', 'cancelled'].includes(j.status)) setTimeout(tick, 2000);
      } catch {
        if (alive) setTimeout(tick, 4000);
      }
    };
    tick();
    return () => { alive = false; };
  }, [jobId]);
  const eta = job?.eta_seconds ?? 30;
  const pct = !job ? 0 : job.status === 'succeeded' ? 100 : job.status === 'queued' ? 5 : Math.min(95, Math.round((elapsed / eta) * 100));
  const remaining = job && !['succeeded', 'failed', 'cancelled'].includes(job.status) ? Math.max(3, Math.round(eta - elapsed)) : 0;
  const cancel = async () => {
    if (!job) return;
    const j = await jobsApi.cancel(job.id);
    setJob(j);
    settleDemo(j);
  };
  return { job, pct, remaining, cancel };
}
