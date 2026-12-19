<script lang="ts">
  import { paint } from './afterlife';

  let { paradise, fill }: { paradise: boolean; fill: boolean } = $props();
  let canvas: HTMLCanvasElement;

  $effect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const garden = paradise;
    const bonus = garden && fill;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;

    function start() {
      cancelAnimationFrame(frame);
      if (!ctx) return;
      if (motion.matches) {
        paint(ctx, garden, bonus, 2);
        return;
      }
      const began = performance.now();
      let last = -Infinity;
      const draw = (now: number) => {
        const elapsed = (now - began) / 1000;
        if (now - last >= 32 || elapsed >= 4.5) {
          paint(ctx, garden, bonus, Math.min(elapsed, 4.5));
          last = now;
        }
        if (elapsed < 4.5) frame = requestAnimationFrame(draw);
      };
      draw(began);
    }

    start();
    motion.addEventListener('change', start);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', start);
    };
  });
</script>

<canvas bind:this={canvas} width="960" height="360" aria-hidden="true"></canvas>

<style>
  canvas { display: block; width: 100%; height: auto; border-radius: 7px; margin-bottom: 14px; }
</style>
