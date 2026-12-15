import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';

// Node's Blob/File survive fake-indexeddb's structuredClone with .arrayBuffer()/.text() intact
globalThis.Blob = NodeBlob as unknown as typeof Blob;
globalThis.File = NodeFile as unknown as typeof File;

let mockObjectUrlCounter = 0;

URL.createObjectURL = () => `blob:mock-${++mockObjectUrlCounter}`;
URL.revokeObjectURL = () => {};
