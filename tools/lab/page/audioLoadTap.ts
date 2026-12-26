/** Observe the native Web Audio calls independently of the game's admission and cleanup bookkeeping. */
export function tapAudio(ctx: AudioContext, onStart?: (node: AudioScheduledSourceNode) => void) {
  const sources = new Set<AudioScheduledSourceNode>();
  const feedback = new Set<DelayNode>();
  let peak = 0;
  let started = 0;
  const bufferStart = AudioBufferSourceNode.prototype.start;
  const oscillatorStart = OscillatorNode.prototype.start;
  const createDelay = BaseAudioContext.prototype.createDelay;
  const disconnect = AudioNode.prototype.disconnect;

  function observe(node: AudioScheduledSourceNode): void {
    if (node.context !== ctx) return;
    sources.add(node);
    peak = Math.max(peak, sources.size);
    started++;
    onStart?.(node);
    node.addEventListener('ended', () => sources.delete(node), { once: true });
  }

  AudioBufferSourceNode.prototype.start = function (...args) {
    bufferStart.apply(this, args);
    observe(this);
  };
  OscillatorNode.prototype.start = function (...args) {
    oscillatorStart.apply(this, args);
    observe(this);
  };
  BaseAudioContext.prototype.createDelay = function (...args) {
    const node = createDelay.apply(this, args);
    if (this === ctx) feedback.add(node);
    return node;
  };
  AudioNode.prototype.disconnect = function (this: AudioNode, ...args: unknown[]) {
    Reflect.apply(disconnect, this, args);
    if (args.length === 0 && this instanceof DelayNode) feedback.delete(this);
  };

  return {
    get started() { return started; },
    get peak() { return peak; },
    get feedback() { return feedback.size; },
    remove() {
      AudioBufferSourceNode.prototype.start = bufferStart;
      OscillatorNode.prototype.start = oscillatorStart;
      BaseAudioContext.prototype.createDelay = createDelay;
      AudioNode.prototype.disconnect = disconnect;
    },
  };
}
