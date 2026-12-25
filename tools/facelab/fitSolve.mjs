// Face harness, the fit's least squares (fit.mjs): Levenberg-Marquardt, each value's slope taken by moving it a step.

/** how much the steps are damped at first, and at the least; a step that helps damps the next less, one that doesn't is
 *  tried again damped more, so many times */
const FIRST_DAMPING = 1e-2;
const LEAST_DAMPING = 1e-6;
const EASED = 3;
const STIFFENED = 4;
const TRIES = 8;

const sumOfSquares = (values) => values.reduce((sum, value) => sum + value * value, 0);

/** `matrix` (`size` by `size`, symmetric and positive) solved for `right`, by its Cholesky factor. */
function solve(matrix, right, size) {
  const factor = new Float64Array(size * size);
  for (let i = 0; i < size; i++) {
    for (let j = 0; j <= i; j++) {
      let left = matrix[i * size + j];
      for (let k = 0; k < j; k++) left -= factor[i * size + k] * factor[j * size + k];
      factor[i * size + j] = i === j ? Math.sqrt(Math.max(left, 1e-12)) : left / factor[j * size + j];
    }
  }
  const half = new Float64Array(size);
  for (let i = 0; i < size; i++) {
    let left = right[i];
    for (let k = 0; k < i; k++) left -= factor[i * size + k] * half[k];
    half[i] = left / factor[i * size + i];
  }
  const solved = new Float64Array(size);
  for (let i = size - 1; i >= 0; i--) {
    let left = half[i];
    for (let k = i + 1; k < size; k++) left -= factor[k * size + i] * solved[k];
    solved[i] = left / factor[i * size + i];
  }
  return solved;
}

/** Each value's slopes: how every residual changes as it moves by its step, from `residuals` where it stands. */
function slopesOf(problem, residuals) {
  const moved = new Float64Array(problem.size);
  return problem.values.map((value) => {
    const from = value.get();
    value.set(from + value.step);
    problem.residuals(moved);
    value.set(from);
    return moved.map((residual, i) => (residual - residuals[i]) / value.step);
  });
}

/** Two lists multiplied item by item and summed. */
function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

/** The normal equations of `slopes` and `residuals`: the matrix, and the way down. */
function normalEquations(slopes, residuals) {
  const size = slopes.length;
  const matrix = new Float64Array(size * size);
  const down = new Float64Array(size);
  for (let i = 0; i < size; i++) {
    down[i] = -dot(slopes[i], residuals);
    for (let j = i; j < size; j++) {
      const product = dot(slopes[i], slopes[j]);
      matrix[i * size + j] = product;
      matrix[j * size + i] = product;
    }
  }
  return { matrix, down };
}

/** `matrix` with its diagonal raised by `damping`. */
function damped(matrix, size, damping) {
  const raised = Float64Array.from(matrix);
  for (let i = 0; i < size; i++) raised[i * size + i] += damping * (matrix[i * size + i] + 1e-9);
  return raised;
}

/**
 * Moves `problem`'s values to take its residuals' squares down, for `iterations` steps or until none helps.
 * @param {import('./fitProblem.mjs').FaceFit} problem
 * @param {number} iterations
 */
export function fitLeastSquares(problem, iterations) {
  const { values } = problem;
  const residuals = new Float64Array(problem.size);
  const tried = new Float64Array(problem.size);
  let damping = FIRST_DAMPING;

  /** one step down, damped more till it helps; whether one did */
  const stepDown = () => {
    problem.reweigh();
    problem.residuals(residuals);
    const cost = sumOfSquares(residuals);
    const { matrix, down } = normalEquations(slopesOf(problem, residuals), residuals);
    for (let attempt = 0; attempt < TRIES; attempt++) {
      const step = solve(damped(matrix, values.length, damping), down, values.length);
      const from = values.map((value) => value.get());
      values.forEach((value, i) => value.set(Math.min(value.high, Math.max(value.low, from[i] + step[i]))));
      problem.settle();
      problem.residuals(tried);
      if (sumOfSquares(tried) < cost) {
        damping = Math.max(LEAST_DAMPING, damping / EASED);
        return true;
      }
      values.forEach((value, i) => value.set(from[i]));
      damping *= STIFFENED;
    }
    return false;
  };

  for (let iteration = 0; iteration < iterations; iteration++) {
    if (!stepDown()) return;
  }
}
