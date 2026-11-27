import { z } from 'zod'

// Use the CSP-compatible validator without probing dynamic code generation.
z.config({ jitless: true })

export { z }
