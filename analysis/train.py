"""Train a residual regressor on synthetic 3x3 patches. No evaluation images used."""
import json
from pathlib import Path

import numpy as np
from sklearn.neural_network import MLPRegressor
from threadpoolctl import threadpool_limits


def dataset(n, seed):
    rng = np.random.default_rng(seed)
    x, y = np.meshgrid([-1, 0, 1], [-1, 0, 1])
    angle = rng.uniform(0, np.pi, (n, 1))
    t = x.ravel()*np.cos(angle) + y.ravel()*np.sin(angle)
    base = rng.uniform(0, 255, (n, 1))
    edge = (t > rng.uniform(-1, 1, (n, 1))) * (rng.random((n, 1)) < .5)
    clean = base + t*rng.normal(0, 8, (n, 1)) + edge*rng.uniform(-170, 170, (n, 1))
    clean += rng.normal(size=(n, 9))*rng.choice([0, 2, 8, 18], (n, 1))
    clean = np.clip(clean, 0, 255)
    impulse = rng.random((n, 1)) < .4
    sigma = rng.uniform(0, 50, (n, 1))*(~impulse)
    noisy = np.clip(clean + rng.normal(size=(n, 9))*sigma, 0, 255)
    mask = rng.random((n, 9)) < impulse*rng.uniform(.01, .4, (n, 1))
    noisy[mask] = rng.choice([0, 255], mask.sum())
    noisy = np.rint(noisy)
    mean = noisy.mean(1)
    features = np.column_stack([noisy[:, 4]-mean, np.median(noisy, 1)-mean,
                                noisy.std(1), sigma[:, 0], impulse[:, 0]*64,
                                mean-128])/64
    return features, (clean[:, 4]-mean)/64


if __name__ == '__main__':
    x, y = dataset(100000, 2027)
    model = MLPRegressor(hidden_layer_sizes=(16, 8), random_state=19,
                         batch_size=256, max_iter=120, early_stopping=True,
                         validation_fraction=.1, tol=1e-5)
    with threadpool_limits(limits=1):
        model.fit(x, y)
    layers = [dict(w=w.T.round(8).tolist(), b=b.round(8).tolist())
              for w, b in zip(model.coefs_, model.intercepts_)]
    dest = Path(__file__).resolve().parents[1]/'weights.js'
    dest.write_text('const Weights = '+json.dumps(layers, separators=(',', ':'))+
                    "\nif (typeof module!=='undefined') module.exports=Weights\n")
    print('epochs', model.n_iter_, 'validation residual R2', model.best_validation_score_)
