import { defineConfig } from 'vitest/config'

// Resolution is left to node_modules: every dependency this package needs is a
// published release, so there is no workspace alias to bridge. The
// development-stage aliases that pointed at ../astra-harness sources were
// dropped — on CI that sibling does not exist and vitest answers
// ERR_MODULE_NOT_FOUND for the first import it cannot resolve.
export default defineConfig({
  test: {
    include: ['test/**/*.spec.ts'],
    environment: 'node',
    testTimeout: 20_000,
  },
})
