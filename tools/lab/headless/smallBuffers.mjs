// The null device's large buffers made small. Dawn's null backend counts every buffer against a cap of 512 MB and
// refuses past it ("Out of memory", `IncrementMemoryUsage` in DeviceNull.cpp; its textures it doesn't count), and the
// whole game's buffers don't fit: `cameraBeforeWalls` died at the hall's door, where the other heroes were built, at
// some 400 MB the engine had asked for. Nothing on the null device is ever drawn or read (the frame server draws each
// frame from its tape on the real GPU), so a buffer past `SMALL` is made `SMALL`, and whatever would write or copy
// into it is passed by: the engine sees the buffer it asked for, Dawn holds a sliver of it.

/** bytes a large buffer is made on the null device */
const SMALL = 65536;
/** the usages of a buffer the engine reads back from (its counts: `countsBackAsNone`), kept whole */
const MAPPED_FOR_READING = 0x0001;

/** The null device's buffers made small, and the bytes the engine asked of them that Dawn never held. */
export const MADE_SMALL = { buffers: 0, bytesNotHeld: 0 };

/** The real buffers made small (a buffer handed back to the engine is the one Dawn made). */
const SHRUNK = new WeakSet();

/** Whether `buffer` is one made small. */
const isSmall = (buffer) => SHRUNK.has(buffer);

/** A buffer of `size` made `SMALL`: it answers the size asked, and its mapped range is memory of its own, which the
 *  engine writes and Dawn never reads. */
function madeSmall(create, descriptor) {
  const buffer = create({ ...descriptor, size: SMALL });
  SHRUNK.add(buffer);
  MADE_SMALL.buffers++;
  MADE_SMALL.bytesNotHeld += descriptor.size - SMALL;
  Object.defineProperty(buffer, 'size', { value: descriptor.size });
  buffer.getMappedRange = (offset = 0, size = descriptor.size - offset) => new ArrayBuffer(size);
  return buffer;
}

/** `device`'s buffers past `SMALL` made small, but those read back. */
function buffersMadeSmall(device) {
  const create = device.createBuffer.bind(device);
  device.createBuffer = (descriptor) => {
    const readBack = (descriptor.usage & MAPPED_FOR_READING) !== 0;
    if (descriptor.size <= SMALL || readBack) return create(descriptor);
    return madeSmall(create, descriptor);
  };
}

/** The queue's writes into a buffer made small passed by, and every write into a texture: nothing on the null device
 *  reads one, and Dawn staged each write's bytes (the warm-ups write a gigabyte of maps and targets' worth). */
function writesPassBy(queue) {
  const write = queue.writeBuffer.bind(queue);
  queue.writeBuffer = (buffer, ...rest) => {
    if (isSmall(buffer)) return undefined;
    return write(buffer, ...rest);
  };
  queue.writeTexture = () => undefined;
}

/** A command encoder's copies to or from a buffer made small passed by. */
function encoderCopiesPassBy(encoder) {
  const byBuffers = (name, buffersOf) => {
    const own = encoder[name].bind(encoder);
    encoder[name] = (...args) => {
      if (buffersOf(args).some(isSmall)) return undefined;
      return own(...args);
    };
  };
  byBuffers('copyBufferToBuffer', ([from, , to]) => [from, to]);
  byBuffers('copyBufferToTexture', ([from]) => [from.buffer]);
  byBuffers('copyTextureToBuffer', ([, to]) => [to.buffer]);
  byBuffers('clearBuffer', ([buffer]) => [buffer]);
}

/** A bind group's entry on a buffer made small bound to what Dawn holds of it: its start, `SMALL` at most. */
function boundWithin(entry) {
  const resource = entry.resource;
  if (!resource || !isSmall(resource.buffer)) return entry;
  const size = Math.min(resource.size ?? SMALL, SMALL);
  return { ...entry, resource: { ...resource, offset: 0, size } };
}

/** `device`'s large buffers made small and everything that would write, copy or bind past what Dawn holds of them
 *  passed by or bound within it (`nullGpu` in `engine.mjs`, before anything else wraps its `createBuffer`). */
export function largeBuffersSmall(device) {
  buffersMadeSmall(device);
  writesPassBy(device.queue);
  const createEncoder = device.createCommandEncoder.bind(device);
  device.createCommandEncoder = (descriptor) => {
    const encoder = createEncoder(descriptor);
    encoderCopiesPassBy(encoder);
    return encoder;
  };
  const createBindGroup = device.createBindGroup.bind(device);
  device.createBindGroup = (descriptor) => createBindGroup({
    ...descriptor,
    entries: [...descriptor.entries].map(boundWithin),
  });
}
