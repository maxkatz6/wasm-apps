// emscripten_GetProcAddress asserts the calling thread; NetWasm has one thread.
int emscripten_is_main_runtime_thread(void) { return 1; }
