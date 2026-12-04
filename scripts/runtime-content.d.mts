export function sha256Hex(data: string | Uint8Array): string;
export function digestFiles(files: Map<string, string>): string;
export function checkPublicJson(file: string, body: string): void;
export function loadRuntime(root: string): Map<string, string>;
export function verifyRuntime(files: Map<string, string>): { contentVersion: string; roleCount: number; outfitCount: number };
export function installRuntime(root: string, files: Map<string, string>): void;
