# Large terrain verification

After [development setup](../README.md#develop-and-verify), run `npm run benchmark:terrain` from the repository root. Keep the browser in its normal scheduling mode and report competing workloads when comparing timings. The [benchmark](../tests/terrain-benchmark.cjs) uses the Crater Lake sample at 256 × 256 and tiles its values for the larger workloads. Tiling introduces artificial seams. Use these two larger grids for computational checks only.

## One local run

Windows, Chromium 145.0.7632.6, Node 24.12.0, during development. For each grid, strict D8 starts five new browser workers. Launch measures synchronous setup and posting the input. Elapsed includes launch, computation, delivery and the termination request. File decoding, display and operating system cleanup are outside these measurements. The five-model comparison is one additional worker run per size. Timing depends on the machine and scheduler.

| Grid | Median launch | Median compute | Median elapsed | Slowest elapsed | Five models | Largest timer gap during comparison |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 256 × 256 | 1.4 ms | 21.2 ms | 32.0 ms | 36.7 ms | 822 ms | 16.3 ms |
| 512 × 512 | 1.9 ms | 67.1 ms | 75.6 ms | 78.5 ms | 2,281 ms | 13.4 ms |
| 1024 × 1024 | 2.9 ms | 138.9 ms | 148.1 ms | 161.0 ms | 5,472 ms | 11.8 ms |

A main-thread timer requests a callback every 10 ms during each comparison. It ran 82, 228 and 547 times respectively. The largest gap includes launch and result delivery. This is a scheduling probe. It cannot establish frame rate, interaction latency during rendering or performance on a phone. Repeated delays warrant profiling. The comparison must conserve one contribution per valid cell across terminal pixels in every model.

## Memory accounting

| Grid | Strict arrays | With flat resolution | Five returned share maps | Peak RSS of separate strict Node run |
| --- | ---: | ---: | ---: | ---: |
| 256 × 256 | 1 MiB | 1.5 MiB | 2.5 MiB | 64.0 MiB |
| 512 × 512 | 4.5 MiB | 6.5 MiB | 10 MiB | 69.2 MiB |
| 1024 × 1024 | 18 MiB | 26 MiB | 40 MiB | 87.9 MiB |

For Float32 heights, strict routing uses 4 bytes per elevation, 1 per validity flag, 4 per receiver, 4 per count and 1 per boundary flag. The queue adds 2 bytes through 65,536 pixels or 4 bytes beyond. Flat resolution adds two 4-byte distances. These are kernel array budgets. The five Float64 maps are a separate comparison result. Pinning another result can retain a second set. Node peak resident memory includes runtime overhead, retained inputs and a worker thread. Browser process memory, GPU use and garbage collection require separate measurement.

## Regression checks

The [maximum-size test](../tests/performance15.cjs) exercises the actual D8 worker on a synthetic 1024 × 1024 east-facing slope. Each row ends in one stop. Every other receiver must be immediately east and each inclusive count must equal the one-based column. The test verifies that source buffers remain intact and that returned arrays occupy 13 MiB with flat resolution enabled.

The test also starts and cancels a large job using the application controls, retries on the original grid, then injects a late message from the canceled job while the replacement is active. The replacement must finish normally. Timeouts catch missing responses. The tests avoid device-specific speed thresholds.
