export interface NetWasmPagePlatformHooks {
  now?: () => number;
  random?: (bytes: Uint8Array) => void;
}
export interface NetWasmPageOpenOptions {
  environment?: Record<string, string>;
  modules?: Record<string, object>;
  onNotification?: (value: { operation: string; arguments: unknown[] }) => void | Promise<void>;
  platform?: NetWasmPagePlatformHooks;
  stderr?: (line: string) => void;
  stdout?: (line: string) => void;
}
export interface NetWasmCallOptions {
  signal?: AbortSignal;
}
export interface NetWasmPageModule {
  "DarkModeChanged"(isDarkMode: boolean, isHighContrast: boolean, options?: NetWasmCallOptions): Promise<void>;
  "DocumentVisibilityChanged"(visibilityState: string, options?: NetWasmCallOptions): Promise<void>;
  "FlushInputSync"(): boolean;
  "JsExportOnAnimationFrame"(d: number): void;
  "LanguageChanged"(language: string, options?: NetWasmCallOptions): Promise<void>;
  "OnBeforeInput"(topLevelId: number, inputType: string, start: number, end: number, options?: NetWasmCallOptions): Promise<void>;
  "OnCompositionEnd"(topLevelId: number, timeStamp: number, data: string | null, options?: NetWasmCallOptions): Promise<void>;
  "OnCompositionStart"(topLevelId: number, options?: NetWasmCallOptions): Promise<void>;
  "OnCompositionUpdate"(topLevelId: number, data: string | null, options?: NetWasmCallOptions): Promise<void>;
  "OnDragDrop"(topLevelId: number, type: string, offsetX: number, offsetY: number, keyModifiers: number, buttons: number, dataTransfer: object, items: object, options?: NetWasmCallOptions): Promise<void>;
  "OnKeyboardGeometryChange"(topLevelId: number, x: number, y: number, width: number, height: number, options?: NetWasmCallOptions): Promise<void>;
  "OnReadyForBackgroundProcessing"(): void;
  "OnSignaled"(): void;
  "OnSizeChanged"(topLevelId: number, width: number, height: number, dpr: number, options?: NetWasmCallOptions): Promise<void>;
  "OnTimer"(): void;
  "ScreensChanged"(options?: NetWasmCallOptions): Promise<void>;
  "hostMalloc"(size: number): number;
  "start"(href: string, options?: NetWasmCallOptions): Promise<void>;
  close(): Promise<void>;
  readonly failure: Promise<unknown>;
}
export declare function open(options?: NetWasmPageOpenOptions): Promise<NetWasmPageModule>;
/** What the user picked: a File or Blob mounts read-only; a handle mounts read-write. */
export type NetWasmMountSource = Blob | FileSystemFileHandle | FileSystemDirectoryHandle;
/** Mounts a picked file or directory at an absolute path the program's File APIs see. */
export declare function mount(guestPath: string, source: NetWasmMountSource): Promise<void>;
export declare function unmount(guestPath: string): void;
/** Writes a handle mount's changes back to what the user picked. */
export declare function sync(guestPath: string): Promise<void>;
