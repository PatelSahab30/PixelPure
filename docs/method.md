# Experiment design

## Review of the original experiment

The coursework compared 3 × 3 mean and median filtering with Gaussian variance 0.02 on normalized intensities and a nominal 2% salt-and-pepper setting. The report referenced a different filename from the two supplied test images. It did not fix a random seed. Historical slide values are therefore excluded from the benchmark.

The old RGB implementation used the number of channel values to count impulses. A 2% setting produced approximately 6 selections per 100 pixels before duplicates. Sampling with replacement permitted collisions and excluded the final row and column. OpenCV blur and median used different default boundary behavior.

## Rebuilt pipeline

1. Work in packed 8-bit RGB. Use the supplied working image as the reference only when applying synthetic noise.
2. Generate repeatable pseudo-random values using a 32-bit linear congruential generator. Impulse noise uses a partial Fisher-Yates shuffle to select round(width × height × density / 100) distinct pixels. Alternate white and black. A chosen pixel may already be the target color.
3. Gaussian corruption uses independent Box-Muller samples per channel. Round and clip to 0–255. A standard deviation of 36 approximates 255 × sqrt(0.02).
4. Feed the same corrupted buffer to all four filters. Replicate edge pixels consistently. Mean averages uniformly. Median sorts each channel separately. Gaussian uses spatial standard deviation k/3 pixels. Bilateral combines those spatial weights with a Gaussian over RGB Euclidean distance with standard deviation 55.
5. Compute mean squared error over all channel values. PSNR is 10 log10(255² / MSE), with positive infinity for identical images. SSIM uses valid 7 × 7 windows, sample covariance with denominator 48, C1 = 6.5025 and C2 = 58.5225. Average across all windows and channels. Rolling column sums use O(width) auxiliary storage.
6. Benchmark seeds are 1, 7, 42, 91 and 123. The table averages each metric independently. Timing is omitted from the deterministic CSV because it depends on the device.

## Interpretation

Sharp edges and thin lines can disappear even when global scores improve. Inspect the original alongside the output. PixelPure treats the reference as ground truth for added noise only. When a reference is unavailable, direct mode leaves quality fields blank. Ignore model level and seed fields for direct mode.

The demonstration uses one generated scene. Performance on camera noise, compression artifacts or other images can differ. The app uses synchronous CPU processing and exports a resized RGB working copy. It does not preserve the original file metadata or alpha channel.
