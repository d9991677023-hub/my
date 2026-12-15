import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';

let mockObjectUrlCounter = 0;

URL.createObjectURL = () => `blob:mock-${++mockObjectUrlCounter}`;
URL.revokeObjectURL = () => {};
