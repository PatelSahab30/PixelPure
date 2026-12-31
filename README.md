# PixelPure · Image denoising and frequency analysis

[**Open the live lab**](https://patelsahab30.github.io/PixelPure/) · [Offline ZIP](https://github.com/PatelSahab30/PixelPure/archive/refs/heads/main.zip) · [Methods](docs/method.md) · [Benchmark data](analysis/kodak.csv)

[![Verify PixelPure](https://github.com/PatelSahab30/PixelPure/actions/workflows/verify.yml/badge.svg)](https://github.com/PatelSahab30/PixelPure/actions/workflows/verify.yml)

Which pixels should a denoiser leave alone? PixelPure compares four classical filters, a small trained neural network and a rule-based adaptive method. The lab runs locally in a browser with no remote inference or image uploads.

![Interactive split view, estimated noise, quality metrics and paired FFT spectra](docs/preview.png)

## Run an experiment

1. Drag the divider across the sun. Switch from **Adaptive** to **Median**. Compare the thin reflections with **Original** selected.
2. Choose Gaussian noise and set the standard deviation to 25. Compare the neural and Gaussian filters. Check both the Sobel score and the high-frequency energy below the image.
3. Open a photo and choose **Denoise as supplied** to avoid adding more noise. Without a clean reference, the app displays execution times and spectral diagnostics. Select a card to override the automatic strategy.
4. Export the full selected working image as PNG or all measurements as CSV. Extract the offline ZIP and open **index.html** in Chrome to run without a server.

Images fit within 960 × 720. PNG, JPEG and WebP up to 20 MiB are accepted. Transparent regions are composited onto white. Export uses the working resolution.

## Benchmark on 24 Kodak center crops

Each of the [24 Kodak images](https://r0k.us/graphics/kodak/) supplied one native 192 × 192 center crop. Two synthetic noise conditions and three seeds produced **144 paired trials**. Each entry below averages 72 trials. Every method received identical noisy pixels within each trial. Classical kernels were 3 × 3.

| Method | 10% impulses · PSNR (dB) | SSIM | Sobel | Gaussian σ 25 · PSNR (dB) | SSIM | Sobel |
|---|---:|---:|---:|---:|---:|---:|
| Input | 15.20 | .253 | .521 | 20.42 | .402 | .855 |
| Mean | 22.36 | .457 | .723 | 25.54 | .630 | .832 |
| Median | 28.52 | .837 | .902 | 24.92 | .576 | .858 |
| Gaussian | 22.37 | .470 | .720 | 26.00 | **.653** | .865 |
| Bilateral | 15.25 | .232 | .510 | 25.37 | .604 | **.921** |
| Neural | 34.38 | .962 | .987 | **26.15** | .641 | .910 |
| Adaptive | **35.65** | **.979** | **.991** | **26.15** | .641 | .910 |

**Why the difference?** Selective median changes only completely black or white pixels, matching the simulated impulse mechanism. Its 7.14 dB advantage over median is specific to that experiment. On Gaussian trials the selector used the neural model every time. Its PSNR advantage over Gaussian smoothing was only 0.15 dB, while Gaussian smoothing scored higher on SSIM. Bilateral filtering preserved gradient magnitudes best in that condition.

The test covers two isolated noise settings on crops. It cannot establish reliability on real sensor noise or arbitrary mixtures. All source photographs stay outside the repository.

## Architecture

- [RGB engine](engine.js) generates seeded noise and calculates PSNR and rolling-window SSIM.
- [DSP pipeline](dsp.js) estimates noise directly from pixels, applies a 257-parameter residual MLP and computes Sobel similarity.
- [Frequency analysis](spectrum.js) uses a separable radix-2 FFT, a Hann window and paired log-magnitude displays.
- [Worker](worker.js) processes filters and spectra away from the UI thread. A new parameter change cancels the old worker. A synchronous fallback handles restricted browser environments.
- [Training](analysis/train.py) uses procedurally generated patches. [Model parameters](weights.js) are bundled for offline inference.

## Reproduce

Run the following from the project root with Node 24. No npm packages are required.

~~~sh
node --test analysis/*.test.js
node analysis/benchmark.js --check
~~~

The second command checks the earlier four-filter synthetic baseline. To summarize the committed Kodak measurements, run **python analysis/summary.py**. To regenerate them, install Pillow in a Python environment and choose a cache outside the repository.

~~~sh
python -m pip install Pillow==13.0.0
python analysis/kodak.py ../kodak-cache
python analysis/summary.py
~~~

The script downloads missing PNGs, verifies [crop hashes](analysis/crops.sha256) and runs the JavaScript pipeline. To retrain separately, see the [model notes and evaluation protocol](docs/method.md).

## Background

Built from a team Signals and Systems project at VIT Chennai comparing mean and median filtering in Python and OpenCV. The redesigned browser implementation expands the experiment to blind noise estimation, neural inference, edge analysis and frequency-domain diagnostics.
