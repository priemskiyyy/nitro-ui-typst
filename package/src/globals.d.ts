// Hermes, which runs NitroUI's JavaScript, has queueMicrotask, but the package's lib is ESNext alone, without the DOM's.
declare function queueMicrotask(callback: () => void): void;
