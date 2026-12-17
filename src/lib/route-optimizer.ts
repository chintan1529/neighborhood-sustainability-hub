/**
 * Route-optimization helpers shared by the optimize-route API handler and its
 * regression tests.
 *
 * These live outside the app/api route modules because Next.js route modules
 * may only export HTTP handlers and route-segment config. Exporting helpers
 * from a route module makes the generated `.next/types` validator fail.
 */

// A route is a bounded piece of work: the combined number of real reports,
// injected predictions and transfer-station waypoints never exceeds this.
export const MAX_ROUTE_STOPS = 50;

// 2-opt is O(n^3) per pass. Bound the number of full improvement passes even
// for a worst-case matrix so a single request cannot stall the event loop.
export const MAX_TWO_OPT_ITERATIONS = 25;

/**
 * Open-path 2-opt improvement for a nearest-neighbour tour.
 *
 * The first stop is the collector's origin and is never moved. The number of
 * full improvement passes is bounded by `maxIterations`.
 */
export function twoOptImprove(
  tour: number[],
  distMatrix: number[][],
  maxIterations: number = MAX_TWO_OPT_ITERATIONS,
): number[] {
  const n = tour.length;
  let improved = true;
  let bestTour = [...tour];
  let iterations = 0;

  while (improved && iterations < maxIterations) {
    improved = false;
    iterations += 1;
    for (let i = 1; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        // Open-path TSP: no wrap-around to start
        const segEnd = j + 1 < n ? bestTour[j + 1] : -1;

        const currentCost =
          distMatrix[bestTour[i - 1]][bestTour[i]] +
          (segEnd >= 0 ? distMatrix[bestTour[j]][segEnd] : 0);
        const swappedCost =
          distMatrix[bestTour[i - 1]][bestTour[j]] +
          (segEnd >= 0 ? distMatrix[bestTour[i]][segEnd] : 0);

        if (swappedCost < currentCost - 1e-9) {
          // Reverse the segment between i and j
          const reversed = bestTour.slice(i, j + 1).reverse();
          bestTour = [
            ...bestTour.slice(0, i),
            ...reversed,
            ...bestTour.slice(j + 1),
          ];
          improved = true;
        }
      }
    }
  }

  return bestTour;
}
