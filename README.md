# PixelPure

**Which filter removes noise without erasing detail?** Compare mean, median, Gaussian and bilateral filters on exactly the same RGB pixels. Drag the split view to inspect edges, then export the selected result as PNG and all scores as CSV.

[![Verify PixelPure](https://github.com/PatelSahab30/PixelPure/actions/workflows/verify.yml/badge.svg)](https://github.com/PatelSahab30/PixelPure/actions/workflows/verify.yml)
[**Open live demo**](https://patelsahab30.github.io/PixelPure/) · [Download offline](https://github.com/PatelSahab30/PixelPure/archive/refs/heads/main.zip) · [Experiment design](docs/method.md) · [Raw results](analysis/results.csv)

![PixelPure comparing a noisy sunset scene and a median-filtered version](docs/preview.png)

## Try it in a minute

Extract the ZIP and open **index.html** in Chrome. No server, package installation or account is required. Images are processed locally.

1. Drag the divider across the sun. Select **Mean**, then **Median** and look at the thin reflections.
2. Choose **Original** as the comparison image. Increase the kernel to 7 × 7 and check which details disappear.
3. Switch to **Gaussian** noise. Set the standard deviation to 36 and compare the four cards again.
4. For an already noisy photo, choose **Denoise as supplied** and open a PNG, JPEG or WebP. The app shows execution time instead of reference scores in this mode.

**Export PNG** saves the entire selected output at the working resolution. **Export CSV** saves settings, timing and available metrics. The file limit is 20 MiB. Images are scaled down to fit 960 × 720, with transparency flattened onto white. Large kernels can briefly pause the interface.

## Results from a controlled experiment

The table reports mean PSNR in dB and mean SSIM over five seeds on the 320 × 160 procedural scene. All filters use 3 × 3 neighborhoods. The preview above uses a larger image and stronger impulse noise so the effect is easier to see.

| Output | 2% impulses · PSNR | SSIM | Gaussian noise (σ = 36) · PSNR | SSIM |
|---|---:|---:|---:|---:|
| Noisy input | 22.30 | 0.555 | 17.35 | 0.145 |
| Mean | 27.88 | 0.707 | **24.99** | **0.434** |
| Median | **31.05** | **0.955** | 23.76 | 0.348 |
| Gaussian | 28.38 | 0.711 | 24.97 | 0.422 |
| Bilateral | 22.36 | 0.558 | 20.96 | 0.242 |

Median rejected isolated outliers well. With Gaussian noise the mean and Gaussian filters were only about 0.02 dB apart. The bilateral filter can preserve a noisy center pixel when its color differs strongly from its neighbors. These comparisons are specific to this scene and parameter set.

## Reproduce the benchmark

Use Node.js 24. No npm dependencies are needed.

~~~sh
node --test analysis/engine.test.js
node analysis/benchmark.js --check
~~~

Run **node analysis/benchmark.js** without the flag to regenerate the 50 observations. The browser and benchmark share [engine.js](engine.js). Tests compare the rolling SSIM implementation against a separate two-pass calculation, check impulse coverage and verify boundary behavior.

## Project background

PixelPure extends a team Signals and Systems project at VIT Chennai on mean and median filtering. The original coursework used Python, OpenCV and scikit-image. This browser implementation adds two filters, reproducible trials, an interactive comparison and local export. [Read the changes and limitations](docs/method.md).
