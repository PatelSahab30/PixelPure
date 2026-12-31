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

The interactive demonstration uses one generated scene. Performance on camera noise, compression artifacts or other images can differ. The app uses a Web Worker with a synchronous fallback and exports a resized RGB working copy. It does not preserve the original file metadata or alpha channel.

## Blind estimator and adaptive decisions

Detection uses only the input pixels. For each interior pixel, count a spike if it is exactly black or white in RGB and at least five of its eight green-channel neighbors differ from the center by more than 24. The displayed percentage measures isolated extremes, not the true count of injected impulses.

Estimate Gaussian sigma as the median absolute diagonal Haar coefficient divided by 0.67449. The green-channel 2 × 2 pattern has weights [1, -1, -1, 1] / 2. This robust scale estimate can be biased by texture, clipping or correlated noise.

| First matching condition | Decision |
|---|---|
| Spike percentage at least 0.5% | Replace fully black and white pixels with the chosen median filter output |
| Estimated sigma at least 2 | Apply the neural residual regressor |
| Otherwise | Keep the original pixels |

The detector classified all 72 impulse trials and all 72 Gaussian trials by their injected class. This result applies only to the two tested synthetic settings. Mixed noise may activate just one branch. Real black lettering and white highlights may be modified. Inspect the manual alternatives. Timings exclude detection, metrics and FFT. Adaptive time includes the selected base filter.

## Neural model

The model predicts a correction to the 3 × 3 mean for one channel at a time. Features are center minus mean, median minus mean, population standard deviation, estimated Gaussian sigma capped at 50 (zero for impulses), 64 times the impulse flag and mean minus 128. Divide each by 64. Hidden layers have 16 and 8 ReLU units. A linear output predicts the residual divided by 64. Round and clip the final intensity to 0–255. The neural receptive field stays fixed regardless of the classical kernel control.

Training generated 100,000 patches with gradients, steps and texture. The optimizer held out 10% for early stopping. The training generator supplies the corruption type and scale. Inference estimates them from the image, creating a possible mismatch. No Kodak pixels enter training. Training used Adam with squared error, batch size 256, seed 19 and stopped after 117 epochs. The public weights contain 257 parameters rounded to eight decimals.

Retraining overwrites weights.js. Use a separate checkout or save the current model first. Numeric results can vary by software environment. Rerun the Kodak evaluation after changing weights.

~~~sh
python -m pip install numpy==2.5.3 scikit-learn==1.9.1 threadpoolctl
python analysis/train.py
~~~

## Frequency and edge diagnostics

The spectrum uses the largest centered power-of-two square up to 256 pixels per side. Convert to luminance using RGB weights 0.299, 0.587 and 0.114, subtract the crop mean and apply a separable Hann window. Alternating sample signs center DC. Apply unnormalized FFTs to rows and columns. The two maps share a display scale based on log(1 + magnitude). The percentage is the fraction of **linear power** at radius at least 0.25 cycles per pixel. The maps always compare filter input with the selected output, independently of the split-view baseline.

Edge similarity uses the full working image. Compute 3 × 3 Sobel gradient magnitudes on interior luminance pixels. For reference and output maps A and B the score is twice their dot product divided by the sum of their squared norms. Two flat maps score one. This measure ignores edge polarity and penalizes changes in gradient magnitude. It complements PSNR and SSIM.

## Evaluation protocol

[The Kodak image collection](https://github.com/lemire/kodakimagecollection) is used for local evaluation only. The download script uses the [Kodak suite mirror](https://r0k.us/graphics/kodak/). Each native 192 × 192 center crop receives either Gaussian noise with sigma 25 or 10% salt-and-pepper noise using seeds 7, 42 and 91. One input and six outputs yield 1,008 CSV rows. Average metrics per condition and method, including PSNR directly in dB. This is a custom crop protocol, so comparisons with full-image benchmarks require rerunning under matching conditions. The older generated-scene baseline uses different seeds and noise levels.
